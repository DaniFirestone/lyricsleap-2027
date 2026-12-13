// Model eval for the song analysis: runs Dákiti and Tití Me Preguntó through
// analyzeSongChunk on each candidate model and grades it against the
// hand-checked answers in scripts/eval/song-analysis-gold.ts.
//
// Check the gold set only (free, no API calls):
//   npx vite-node --config vitest.config.ts scripts/eval-song-analysis.ts -- --check
// Run the eval (about $0.50 total, mostly Sonnet 5.5; needs ANTHROPIC_API_KEY):
//   npx vite-node --config vitest.config.ts scripts/eval-song-analysis.ts
//   ... -- --models claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-4-6
//
// Calls the flow directly (no Firestore cache), so every run is fresh.
import { writeFileSync, mkdirSync } from 'fs';
import { analyzeSongChunk, type AnalyzedLine } from '@/ai/flows/analyze-song-chunk-flow';
import { estimateCostUsd } from '@/ai/usage';
import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';
import { normalizeText, splitLines, splitWords, wordKey } from '@/lib/song-tokenize';
import { planSongAnalysis, chunkRequest, buildLineAnalysis, type PlannedLine } from '@/lib/song-analysis';
import type { WordDetails } from '@/types/lyricsleap';
import { GOLD, type GoldWord } from './eval/song-analysis-gold';

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const modelsIdx = args.indexOf('--models');
const MODELS_TO_TEST = modelsIdx >= 0 && args[modelsIdx + 1]
  ? args[modelsIdx + 1].split(',')
  : ['claude-haiku-5-5', 'claude-sonnet-5-5'];
const CONCURRENCY = 3;

const loose = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’ʼ‘]/g, '').trim();

function songLines(slug: string): string[] {
  const song = SAMPLE_SONGS_BY_SLUG[slug];
  if (!song) throw new Error(`Unknown sample song: ${slug}`);
  return splitLines(normalizeText(song.lyrics));
}

/** Gold entries whose line or word isn't in the song as the app splits it. */
function checkGold(): string[] {
  const problems: string[] = [];
  for (const g of GOLD) {
    const lines = songLines(g.song).map((l) => l.trim());
    const line = normalizeText(g.line).trim();
    if (!lines.includes(line)) problems.push(`[${g.song}] line not found: ${g.line}`);
    else if (!splitWords(line).some((w) => wordKey(w) === wordKey(g.word))) {
      problems.push(`[${g.song}] word "${g.word}" not in line: ${g.line}`);
    }
  }
  return problems;
}

interface FieldScore { pass: number; total: number }
type Fields = 'partOfSpeech' | 'conjugation' | 'person' | 'rootWord' | 'standardForm' | 'translation';

function grade(g: GoldWord, d: WordDetails | undefined, scores: Record<Fields, FieldScore>, misses: string[]) {
  const check = (field: Fields, ok: boolean, got: unknown) => {
    scores[field].total++;
    if (ok) scores[field].pass++;
    else misses.push(`${g.word} (${g.song}) ${field}: got ${JSON.stringify(got)}`);
  };
  if (g.partOfSpeech) check('partOfSpeech', d?.partOfSpeech === g.partOfSpeech, d?.partOfSpeech);
  if (g.conjugation) check('conjugation', d?.conjugation === g.conjugation, d?.conjugation);
  if (g.person) check('person', d?.person === g.person, d?.person);
  if (g.rootWord) {
    // A missing rootWord is fine when the word already is its own lemma.
    const root = d?.rootWord ?? d?.word ?? '';
    check('rootWord', g.rootWord.some((r) => loose(r) === loose(root)), d?.rootWord);
  }
  if (g.standardForm) {
    check('standardForm', g.standardForm.some((s) => loose(s) === loose(d?.standardForm ?? '')), d?.standardForm);
  }
  if (g.translationAny) {
    const t = loose(d?.translation ?? '');
    check('translation', g.translationAny.some((k) => t.includes(loose(k))), d?.translation);
  }
}

async function runModel(model: string) {
  const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const latencies: number[] = [];
  const detailsByLine = new Map<string, WordDetails[]>();
  let linesTotal = 0;
  let linesOk = 0;
  let callErrors = 0;

  for (const slug of [...new Set(GOLD.map((g) => g.song))]) {
    const lines = songLines(slug);
    const songText = lines.join('\n');
    const song = SAMPLE_SONGS_BY_SLUG[slug];
    const chunks = planSongAnalysis(lines, 'Spanish');
    let cursor = 0;
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
      while (cursor < chunks.length) {
        const chunk = chunks[cursor++];
        let answers: AnalyzedLine[] = [];
        try {
          const res = await analyzeSongChunk(
            chunkRequest(chunk, { language: 'Spanish', artist: song.artist, songText }),
            {
              model,
              onUsage: (u) => {
                usage.input += u.inputTokens;
                usage.output += u.outputTokens;
                usage.cacheRead += u.cacheReadTokens;
                usage.cacheWrite += u.cacheWriteTokens;
                latencies.push(u.latencyMs);
              },
            },
          );
          answers = res.lines;
        } catch (err) {
          callErrors++;
          console.warn(`  ${model} ${slug} chunk ${chunk.id} failed:`, err instanceof Error ? err.message : err);
        }
        const byNum = new Map(answers.map((a) => [a.lineNumber, a]));
        chunk.lines.forEach((pl: PlannedLine) => {
          linesTotal++;
          // Complete = every word answered on the first try. Grading uses what
          // the app would keep after its retry (partial lines are kept).
          if (buildLineAnalysis(pl, byNum.get(pl.lineNumber), 'Spanish')) linesOk++;
          const analysis = buildLineAnalysis(pl, byNum.get(pl.lineNumber), 'Spanish', { allowPartial: true });
          if (analysis) detailsByLine.set(`${slug}|${pl.text}`, analysis.wordDetails);
        });
      }
    }));
  }

  const fields: Fields[] = ['partOfSpeech', 'conjugation', 'person', 'rootWord', 'standardForm', 'translation'];
  const scores = Object.fromEntries(fields.map((f) => [f, { pass: 0, total: 0 }])) as Record<Fields, FieldScore>;
  const misses: string[] = [];
  for (const g of GOLD) {
    const details = detailsByLine.get(`${g.song}|${normalizeText(g.line).trim()}`);
    grade(g, details?.find((d) => wordKey(d.word) === wordKey(g.word)), scores, misses);
  }
  const passed = fields.reduce((n, f) => n + scores[f].pass, 0);
  const total = fields.reduce((n, f) => n + scores[f].total, 0);
  latencies.sort((a, b) => a - b);
  return {
    model,
    accuracy: total ? passed / total : 0,
    scores,
    linesComplete: `${linesOk}/${linesTotal}`,
    callErrors,
    medianChunkSeconds: latencies.length ? latencies[Math.floor(latencies.length / 2)] / 1000 : null,
    costUsd: estimateCostUsd(model, {
      inputTokens: usage.input,
      outputTokens: usage.output,
      cacheReadTokens: usage.cacheRead,
      cacheWriteTokens: usage.cacheWrite,
    }),
    misses,
  };
}

const problems = checkGold();
if (problems.length) {
  console.error('Gold set problems:\n' + problems.join('\n'));
  process.exit(1);
}
console.log(`Gold set OK: ${GOLD.length} words.`);
if (checkOnly) process.exit(0);

const results = [];
for (const model of MODELS_TO_TEST) {
  console.log(`Running ${model}...`);
  results.push(await runModel(model));
}

console.log('\nmodel                 accuracy  lines   median chunk  cost');
for (const r of results) {
  const median = r.medianChunkSeconds === null ? '-' : `${r.medianChunkSeconds.toFixed(1)} s`;
  console.log(
    `${r.model.padEnd(22)}${(r.accuracy * 100).toFixed(0).padStart(6)}%  ${r.linesComplete.padEnd(7)} ` +
      `${median.padEnd(14)}$${r.costUsd.toFixed(3)}`,
  );
}
mkdirSync('eval-results', { recursive: true });
const file = `eval-results/song-analysis-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
writeFileSync(file, JSON.stringify(results, null, 2));
console.log(`\nFull results (per-field scores and every miss): ${file}`);
