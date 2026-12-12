import { config } from 'dotenv';
config();

import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';
import { splitLines, splitWords } from '@/lib/song-tokenize';
import {
  getFullTranslation,
  getCulturalContext,
  getLineWordDetails,
  getWordDeepDive,
} from '@/app/actions';
import type { ProficiencyLevel } from '@/types/lyricsleap';

// The default cache backend in @/lib/ai-cache uses the Firebase Admin SDK,
// so this script automatically bypasses Firestore Security Rules as long as
// Application Default Credentials are available
// (`gcloud auth application-default login` locally; auto-injected in App Hosting prod).

const PROFICIENCY_LEVELS: ProficiencyLevel[] = ['beginner', 'intermediate', 'advanced'];
const DEEP_DIVE_CONCURRENCY = 4;
const HIT_THRESHOLD_MS = 50;

interface RunStats {
  calls: number;
  hits: number;
  misses: number;
  errors: number;
}

const newStats = (): RunStats => ({ calls: 0, hits: 0, misses: 0, errors: 0 });

async function timed<T>(stats: RunStats, label: string, fn: () => Promise<T>): Promise<T | null> {
  stats.calls++;
  const start = Date.now();
  try {
    const result = await fn();
    const elapsed = Date.now() - start;
    if (elapsed < HIT_THRESHOLD_MS) stats.hits++;
    else stats.misses++;
    if (result && typeof result === 'object' && 'error' in result) {
      stats.errors++;
      console.error(`  ✗ ${label}: ${(result as { error: string }).error}`);
      return null;
    }
    return result;
  } catch (err) {
    stats.errors++;
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  ✗ ${label} threw: ${msg}`);
    return null;
  }
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) return;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
}

async function prewarmSong(
  slug: string,
  song: typeof SAMPLE_SONGS_BY_SLUG[string],
  stats: RunStats,
  skipDeepDive = false,
): Promise<void> {
  const songStart = Date.now();
  const allLines = splitLines(song.lyrics);
  const nonEmptyLines = allLines.filter(l => l.trim());

  console.log(`\n[${slug}] "${song.title}" — ${song.artist} (${song.language})`);
  console.log(`  ${nonEmptyLines.length} non-empty lines / ${allLines.length} total`);

  await timed(stats, `${slug} full-translation`, () =>
    getFullTranslation({
      lines: allLines,
      sourceLanguage: song.language,
      targetLanguage: 'English',
    }),
  );

  let totalWords = 0;
  for (const line of nonEmptyLines) {
    const words = splitWords(line);
    totalWords += words.length;

    // Per-line translation: matches the shape used by line clicks in
    // HomePageClient (lines: [singleLine]), distinct from the full-song
    // call above which has its own cache entry.
    await timed(stats, `${slug} per-line-translation`, () =>
      getFullTranslation({
        lines: [line],
        sourceLanguage: song.language,
        targetLanguage: 'English',
      }),
    );

    await timed(stats, `${slug} word-details`, () =>
      getLineWordDetails({
        terms: words,
        language: song.language,
        context: line,
      }),
    );

    // Cultural context — warm the undefined (app default) variant only.
    // Users who set a named proficiency level get one cold call after changing,
    // then it's cached. Warming all 3 levels would quadruple prewarm time for minimal gain.
    await timed(stats, `${slug} cultural-context`, () =>
      getCulturalContext({
        text: line,
        language: song.language,
        artist: song.artist,
        proficiencyLevel: undefined,
      }),
    );

    if (!skipDeepDive) {
      const tasks: { word: string; level: ProficiencyLevel }[] = [];
      for (const word of words) {
        for (const level of PROFICIENCY_LEVELS) {
          tasks.push({ word, level });
        }
      }

      await runWithConcurrency(tasks, DEEP_DIVE_CONCURRENCY, async ({ word, level }) => {
        await timed(stats, `${slug} deep-dive[${word}/${level}]`, () =>
          getWordDeepDive({
            term: word,
            language: song.language,
            context: line,
            proficiencyLevel: level,
          }),
        );
      });
    }
  }

  const elapsed = ((Date.now() - songStart) / 1000).toFixed(1);
  console.log(`  ${totalWords} words × ${PROFICIENCY_LEVELS.length} levels — done in ${elapsed}s`);
}

async function main(): Promise<void> {
  // --no-deep-dive skips the word deep-dive section (gemini-2.5-pro calls).
  // Useful when deep dives are already cached and you only need to warm
  // translation / word-details / cultural-context (all Flash).
  const args = process.argv.slice(2);
  const noDeepDive = args.includes('--no-deep-dive');
  const filter = args.find(a => !a.startsWith('--'));

  // Patch prewarmSong to respect the flag without cluttering its signature.
  if (noDeepDive) {
    console.log('  (--no-deep-dive: skipping word deep-dive calls)');
  }

  const entries = Object.entries(SAMPLE_SONGS_BY_SLUG).filter(
    ([slug]) => !filter || slug === filter,
  );

  if (entries.length === 0) {
    console.error(`No songs match filter "${filter}". Available: ${Object.keys(SAMPLE_SONGS_BY_SLUG).join(', ')}`);
    process.exit(1);
  }

  console.log(`Pre-warming ${entries.length} song(s)…`);
  const stats = newStats();
  const overallStart = Date.now();

  for (const [slug, song] of entries) {
    await prewarmSong(slug, song, stats, noDeepDive);
  }

  const elapsed = ((Date.now() - overallStart) / 1000).toFixed(1);
  console.log(
    `\nDone. ${entries.length} songs | ${stats.calls} calls | ${stats.hits} hits | ${stats.misses} misses | ${stats.errors} errors | ${elapsed}s`,
  );
  process.exit(stats.errors > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
