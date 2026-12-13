import type { Flashcard } from '@/types/lyricsleap';
import { eqIgnoreCase } from '@/lib/utils';
import { splitWords } from '@/lib/song-tokenize';

export interface FlashcardInput {
  term: string;
  translation?: string;
  /** A note to show on the back (cultural notes, slang). */
  explanation?: string;
  usageExamples?: string[];
  /** Dictionary form; shown as "From x" when it differs from the term. */
  rootWord?: string;
  /** The lyric line the term came from, and its translation, used as the example. */
  line?: string;
  lineTranslation?: string | null;
}

/**
 * Every add path (word popover, cultural note, Build my deck) makes cards the
 * same way: translation, a short note, and the lyric line as the example.
 */
export function makeFlashcard(input: FlashcardInput): Flashcard {
  const { term, translation, rootWord, line, lineTranslation } = input;
  const explanation =
    input.explanation?.trim() ||
    (rootWord && !eqIgnoreCase(rootWord, term) ? `From ${rootWord}` : '');
  const lineExample = line?.trim()
    ? [lineTranslation?.trim() ? `${line.trim()} (${lineTranslation.trim()})` : line.trim()]
    : [];
  const usageExamples = input.usageExamples?.length ? input.usageExamples : lineExample;
  return {
    id: crypto.randomUUID(),
    term,
    translation: translation || undefined,
    explanation,
    usageExamples,
    isEnriched: false,
  };
}

/** Index of the first line that contains the term as a whole word (or phrase), or -1. */
export function findLineIndexForTerm(lines: string[], term: string): number {
  const termWords = splitWords(term);
  if (!termWords.length) return -1;
  return lines.findIndex(line => {
    const words = splitWords(line);
    return words.some((_, i) => termWords.every((tw, j) => eqIgnoreCase(words[i + j], tw)));
  });
}
