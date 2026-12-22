/**
 * Code side of song analysis: decide what to ask Claude for, and turn its
 * answers back into the per-line shape the reading view already uses
 * (translation, cultural explanation, word details).
 *
 * Pure functions only, so they are unit tested without the AI.
 */

import type { AIExplanation, WordDetails } from '@/types/lyricsleap';
import type { AnalyzeSongChunkInput, AnalyzedLine } from '@/ai/flows/analyze-song-chunk-flow';
import { normalizeText, splitLines, splitWords, uniqueLines, wordKey } from '@/lib/song-tokenize';
import { lookupFunctionWord } from '@/lib/spanish-function-words';
import { guessStandardForm } from '@/lib/spanish-slang';

export const CHUNK_SIZE = 8;
/** Lines in the first chunk, so the top of the song shows up fast. */
export const FIRST_CHUNK_SIZE = 3;

export interface PlannedLine {
  /** Number Claude uses to refer to the line (1-based, unique per song). */
  lineNumber: number;
  text: string;
  /** Every place this line appears in the song (choruses repeat). */
  indexes: number[];
  /** All words in the line, in order. */
  words: string[];
  /** Distinct words that need Claude (function words are filled from the table). */
  terms: string[];
}

export interface PlannedChunk {
  id: number;
  lines: PlannedLine[];
}

export interface LineAnalysis {
  lineText: string;
  translation: string | null;
  explanation: AIExplanation;
  wordDetails: WordDetails[];
}

/** Word key with apostrophe style unified (accents kept), for matching Claude's echo. */
function echoKey(word: string): string {
  return wordKey(word.normalize('NFC').replace(/[’ʼ‘]/g, "'"));
}

/** Like echoKey but also ignores accents. */
function looseKey(word: string): string {
  return echoKey(word.normalize('NFD').replace(/\p{M}/gu, ''));
}

/** Fill a missing Spanish slang spelling from the code-side rules. */
function withStandardForm(details: WordDetails, language: string): WordDetails {
  if (language !== 'Spanish' || details.standardForm) return details;
  const guess = guessStandardForm(details.word, typeof details.partOfSpeech === 'string' ? details.partOfSpeech : undefined);
  return guess && guess !== details.word.toLocaleLowerCase('es') ? { ...details, standardForm: guess } : details;
}

/** Built-in gloss for a word, or undefined if Claude must explain it. */
export function tableWordDetails(word: string, language: string): WordDetails | undefined {
  if (language !== 'Spanish') return undefined;
  const hit = lookupFunctionWord(wordKey(word));
  return hit ? { word, translation: hit.translation, partOfSpeech: hit.partOfSpeech } : undefined;
}

/** Split a song into chunks of unique lines, each with the words Claude must explain. */
export function planSongAnalysis(lines: string[], language: string, chunkSize = CHUNK_SIZE): PlannedChunk[] {
  const planned: PlannedLine[] = uniqueLines(lines).map(({ text, indexes }, i) => {
    const words = splitWords(text);
    const seen = new Set<string>();
    const terms: string[] = [];
    for (const w of words) {
      const key = wordKey(w);
      if (seen.has(key) || tableWordDetails(w, language)) continue;
      seen.add(key);
      terms.push(w);
    }
    return { lineNumber: i + 1, text, indexes, words, terms };
  });

  // The first chunk is small so the top of the song is ready within a few
  // seconds; the rest use the full size to keep the number of calls low.
  const chunks: PlannedChunk[] = [];
  const firstSize = Math.min(FIRST_CHUNK_SIZE, chunkSize);
  for (let i = 0; i < planned.length; ) {
    const size = chunks.length === 0 ? firstSize : chunkSize;
    chunks.push({ id: chunks.length, lines: planned.slice(i, i + size) });
    i += size;
  }
  return chunks;
}

/** How a song's text becomes lines and chunks. The reading view and the library's saved translations must agree on this. */
export function planSong(text: string, language: string): { lines: string[]; songText: string; chunks: PlannedChunk[] } {
  const lines = splitLines(normalizeText(text));
  return { lines, songText: lines.join('\n'), chunks: planSongAnalysis(lines, language) };
}

/** The request for one chunk. */
export function chunkRequest(
  chunk: PlannedChunk,
  context: { language: string; artist?: string; songText?: string },
): AnalyzeSongChunkInput {
  return {
    language: context.language,
    artist: context.artist,
    songText: context.songText,
    lines: chunk.lines.map((l) => ({ lineNumber: l.lineNumber, text: l.text, terms: l.terms })),
  };
}

/**
 * Combine Claude's answer for a line with the built-in table into the reading
 * view's shape. Word details follow the line's word order, one per distinct
 * word, so popovers find every word. Returns null when Claude's answer is
 * missing or incomplete, so the caller can re-request that line.
 */
export function buildLineAnalysis(
  line: PlannedLine,
  answer: AnalyzedLine | undefined,
  language: string,
  options: { allowPartial?: boolean } = {},
): LineAnalysis | null {
  if (!answer || !answer.translation?.trim()) return null;

  // Match each answer to its term by the word Claude echoed back; the term
  // number is only a fallback. Models sometimes count every word in the line
  // instead of the numbered terms, which would shift details onto the wrong
  // words (seen live: venío got vo'a's details). Exact spelling (accents kept)
  // is tried first, so qué/que, tú/tu or sí/si in one line never collide;
  // the accent-blind match is used only when it points to a single term.
  const exact = new Map(line.terms.map((t) => [echoKey(t), t]));
  const loose = new Map<string, string[]>();
  for (const t of line.terms) loose.set(looseKey(t), [...(loose.get(looseKey(t)) ?? []), t]);

  const byTerm = new Map<string, WordDetails>();
  for (const w of answer.words) {
    const { termNumber, ...details } = w;
    const echo = w.word ?? '';
    let term = exact.get(echoKey(echo));
    if (!term) {
      const candidates = (loose.get(looseKey(echo)) ?? []).filter((t) => !byTerm.has(wordKey(t)));
      if (candidates.length === 1) term = candidates[0];
    }
    if (!term && !echo) term = line.terms[termNumber - 1];
    if (!term || byTerm.has(wordKey(term))) continue;
    byTerm.set(wordKey(term), withStandardForm({ ...details, word: term }, language));
  }
  // Every requested term must be answered; otherwise retry the line. On the
  // last attempt a line with a translation is kept, minus the missing words.
  if (!options.allowPartial && line.terms.some((t) => !byTerm.has(wordKey(t)))) return null;

  const wordDetails: WordDetails[] = [];
  const added = new Set<string>();
  for (const word of line.words) {
    const key = wordKey(word);
    if (added.has(key)) continue;
    const details = byTerm.get(key) ?? tableWordDetails(word, language);
    if (!details) continue;
    added.add(key);
    wordDetails.push(details.word === word ? details : { ...details, word });
  }

  return {
    lineText: line.text,
    translation: answer.translation.trim(),
    explanation: { explanations: answer.culturalNotes ?? [] },
    wordDetails,
  };
}
