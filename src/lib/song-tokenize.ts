/**
 * Code-side parsing for song text. Single source of truth for how lines and
 * words are split, so the reading view and the AI calls always agree on word
 * indexes.
 */

/** Apostrophe-like characters used in lyrics (straight, curly, modifier). */
const APOSTROPHES = "'’ʼ‘";
const WORD_CHAR = `\\p{L}\\p{M}${APOSTROPHES}`;
const WORD_RE = new RegExp(`[${WORD_CHAR}]+`, 'gu');
const SPLIT_RE = new RegExp(`([${WORD_CHAR}]+)`, 'gu');

/**
 * Cyrillic letters that look identical to Latin ones. Lyric sites sometimes
 * swap these in to defeat scraping, which breaks dictionary lookups.
 */
const CYRILLIC_LOOKALIKES: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x',
  'і': 'i', 'ј': 'j', 'ѕ': 's',
  'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O',
  'Р': 'P', 'С': 'C', 'Т': 'T', 'Х': 'X', 'І': 'I',
};
const CYRILLIC_RE = /[Ѐ-ӿ]/;
const LATIN_RE = /[A-Za-zÀ-ɏ]/;

function fixLookalikes(word: string): string {
  if (!CYRILLIC_RE.test(word) || !LATIN_RE.test(word)) return word;
  const latin = [...word].filter((c) => LATIN_RE.test(c)).length;
  const cyrillic = [...word].filter((c) => CYRILLIC_RE.test(c)).length;
  // Only repair words that are mostly Latin; real Cyrillic words stay as they are.
  if (latin < cyrillic) return word;
  return [...word].map((c) => CYRILLIC_LOOKALIKES[c] ?? c).join('');
}

/**
 * Normalize pasted or stored lyrics: Unicode NFC, Latin words with Cyrillic
 * look-alike letters repaired, non-breaking spaces turned into spaces, and
 * trailing whitespace trimmed per line. Curly apostrophes are kept.
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[   ]/g, ' ')
    .split(/\r\n|\r|\n/)
    .map((line) => line.replace(/\S+/g, fixLookalikes).replace(/\s+$/, ''))
    .join('\n');
}

export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

/** Words in a line. Apostrophes stay attached (vo'a, tu', 'tá, muevе'). */
export function splitWords(line: string): string[] {
  return (line.match(WORD_RE) || []).filter((w) => /[\p{L}]/u.test(w));
}

export interface LineSegment {
  text: string;
  /** Index among the line's words, or null for spaces and punctuation. */
  wordIndex: number | null;
}

/** Whole line as alternating word / non-word segments, for rendering. */
export function segmentLine(line: string): LineSegment[] {
  let wordIndex = 0;
  return line
    .split(SPLIT_RE)
    .filter((s) => s.length > 0)
    .map((text) => {
      const isWord = /[\p{L}]/u.test(text) && new RegExp(`^[${WORD_CHAR}]+$`, 'u').test(text);
      return { text, wordIndex: isWord ? wordIndex++ : null };
    });
}

/** Lowercase, apostrophes trimmed from the edges: the key for lookups. */
export function wordKey(word: string): string {
  return word.toLocaleLowerCase().replace(new RegExp(`^[${APOSTROPHES}]+|[${APOSTROPHES}]+$`, 'gu'), '');
}

/**
 * Distinct non-blank lines in first-seen order, with the indexes where each
 * appears. Repeated choruses are analyzed once.
 */
export function uniqueLines(lines: string[]): { text: string; indexes: number[] }[] {
  const map = new Map<string, number[]>();
  lines.forEach((line, i) => {
    const key = line.trim();
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(i);
    else map.set(key, [i]);
  });
  return [...map.entries()].map(([text, indexes]) => ({ text, indexes }));
}
