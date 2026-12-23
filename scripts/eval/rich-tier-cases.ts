/**
 * Words and lines used by scripts/compare-rich-models.ts. Every line is copied
 * from the song analysis gold set, so it is known to be in a sample song.
 */
import { GOLD } from './song-analysis-gold';

const LANGUAGE = 'Spanish';

/** One word per line, spread over the whole gold set. */
function spread<T>(items: T[], count: number): T[] {
  const step = Math.max(1, items.length / count);
  return Array.from({ length: Math.min(count, items.length) }, (_, i) => items[Math.floor(i * step)]);
}

const onePerLine = GOLD.filter((g, i) => GOLD.findIndex((other) => other.line === g.line) === i);

export const WORD_CASES = spread(onePerLine, 12).map((g) => ({ term: g.word, language: LANGUAGE, context: g.line }));
export const LINE_CASES = spread(onePerLine, 12).map((g) => ({ text: g.line, language: LANGUAGE }));
