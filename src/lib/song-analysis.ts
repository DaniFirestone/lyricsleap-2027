/**
 * Code side of song analysis: decide what to ask Claude for, and turn its
 * answers back into the per-line shape the reading view already uses
 * (translation, cultural explanation, word details).
 *
 * Pure functions only, so they are unit tested without the AI.
 */

import type { AIExplanation, WordDetails } from '@/types/lyricsleap';
import type { AnalyzeSongChunkInput, AnalyzedLine } from '@/ai/flows/analyze-song-chunk-flow';
import { splitWords, uniqueLines, wordKey } from '@/lib/song-tokenize';
import { lookupFunctionWord } from '@/lib/spanish-function-words';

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

/** Word key that ignores accents and apostrophe style, for matching Claude's echo. */
function looseKey(word: string): string {
  return wordKey(word.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’ʼ‘]/g, "'"));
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

/** The request for one chunk. */
export function chunkRequest(
  chunk: PlannedChunk,
  context: { language: string; artist?: string; proficiencyLevel?: string; songText?: string },
): AnalyzeSongChunkInput {
  return {
    language: context.language,
    artist: context.artist,
    proficiencyLevel: context.proficiencyLevel,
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
export function buildLineAnalysis(line: PlannedLine, answer: AnalyzedLine | undefined, language: string): LineAnalysis | null {
  if (!answer || !answer.translation?.trim()) return null;

  // Match each answer to its term by the word Claude echoed back; the term
  // number is only a fallback. Models sometimes count every word in the line
  // instead of the numbered terms, which would shift details onto the wrong
  // words (seen live: venío got vo'a's details).
  const termKeys = new Map(line.terms.map((t) => [looseKey(t), t]));
  const byTerm = new Map<string, WordDetails>();
  for (const w of answer.words) {
    const { termNumber, ...details } = w;
    const echoed = termKeys.get(looseKey(w.word ?? ''));
    const term = echoed ?? line.terms[termNumber - 1];
    if (!term || byTerm.has(wordKey(term))) continue;
    if (!echoed && w.word && termKeys.size > 0) continue; // echoed a word that isn't a term
    byTerm.set(wordKey(term), { ...details, word: term });
  }
  // Every requested term must be answered; otherwise retry the line.
  if (line.terms.some((t) => !byTerm.has(wordKey(t)))) return null;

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
