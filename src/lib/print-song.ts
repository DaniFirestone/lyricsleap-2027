/**
 * The printed song sheet: what the reading view hands to /print-song, and how
 * the sheet lays it out. Pure functions only.
 */
import type { ExplanationItem, Flashcard } from '@/types/lyricsleap';
import { eqIgnoreCase } from '@/lib/utils';
import { splitWords } from '@/lib/song-tokenize';
import { locateInLine } from '@/lib/cita/song-cita';

export interface SongPrintData {
  originalLines: string[];
  translatedLines: string[] | null;
  sourceLanguage: string;
  title: string;
  artist?: string;
  /** Slang, idioms and references, with the line number printed beside the lyrics. */
  notes?: { term: string; explanation: string; line: number }[];
  /** Words the reader saved from this song. */
  words?: { term: string; translation: string }[];
  /** Every saved word, noted or not: the words left blank on the practice sheet. */
  practiceWords?: { term: string; translation: string }[];
}

export interface PrintLine {
  /** 1-based, blank lines not counted. */
  number: number;
  original: string;
  translation: string;
}

/** Hash the print tab opens with while the translation is still being fetched. */
export const PRINT_PREPARING_HASH = '#preparing';

/** Slang and reference notes across the song, one per term, with the line each first appears on. */
export function collectNotes(
  lines: string[],
  notesFor: (line: string) => ExplanationItem[],
): (ExplanationItem & { lineIndex: number })[] {
  const seenLines = new Set<string>();
  const seenTerms = new Set<string>();
  const notes: (ExplanationItem & { lineIndex: number })[] = [];
  lines.forEach((line, lineIndex) => {
    if (!line.trim() || seenLines.has(line)) return;
    seenLines.add(line);
    for (const note of notesFor(line)) {
      const key = note.term.toLowerCase();
      if (seenTerms.has(key)) continue;
      seenTerms.add(key);
      notes.push({ ...note, lineIndex });
    }
  });
  return notes;
}

/** Verses (split at blank lines) of numbered lines; blank lines never print. */
export function toVerses(lines: string[], translations: string[] | null): PrintLine[][] {
  const verses: PrintLine[][] = [];
  let verse: PrintLine[] = [];
  let number = 0;
  lines.forEach((line, i) => {
    if (!line.trim()) {
      if (verse.length) verses.push(verse);
      verse = [];
      return;
    }
    verse.push({ number: ++number, original: line.trim(), translation: translations?.[i]?.trim() ?? '' });
  });
  if (verse.length) verses.push(verse);
  return verses;
}

export function buildSongPrint(input: {
  lines: string[];
  translatedLines: string[] | null;
  language: string;
  title: string;
  artist?: string;
  notesFor: (line: string) => ExplanationItem[];
  cards: Flashcard[];
}): SongPrintData {
  const { lines } = input;
  const lineNumber = (index: number) => lines.slice(0, index + 1).filter((l) => l.trim()).length;
  const notes = collectNotes(lines, input.notesFor).map(({ term, explanation, lineIndex }) => ({
    term,
    explanation,
    line: lineNumber(lineIndex),
  }));
  const saved = input.cards.map((c) => ({ term: c.term, translation: c.translation || c.explanation }));
  const words = saved.filter((w) => w.translation && !notes.some((n) => eqIgnoreCase(n.term, w.term)));
  return {
    originalLines: lines,
    translatedLines: input.translatedLines,
    sourceLanguage: input.language,
    title: input.title,
    artist: input.artist,
    notes,
    words,
    practiceWords: saved,
  };
}

/** Part of a practice line: printed text, or a numbered blank `wordCount` words long. */
export type PracticePart = string | { blank: number; wordCount: number };

export interface PracticeSheet {
  verses: { line: PrintLine; parts: PracticePart[] }[][];
  /** Blank number = position + 1. */
  answers: { answer: string; translation: string }[];
}

/**
 * The song with every saved word left blank, wherever it repeats, so an
 * earlier or later chorus never gives it away. The same word keeps the same
 * number. Null when no saved word is in the lyrics.
 */
export function toPractice(
  verses: PrintLine[][],
  words: { term: string; translation: string }[],
): PracticeSheet | null {
  // Longest first, so a saved phrase wins over a saved word inside it.
  const terms = [...words].sort((a, b) => splitWords(b.term).length - splitWords(a.term).length);
  const numbers = new Map<string, number>();
  const answers: PracticeSheet['answers'] = [];

  const blankOut = (text: string): PracticePart[] => {
    if (!text) return [];
    for (const { term, translation } of terms) {
      const found = locateInLine(text, term);
      if (!found) continue;
      const before = blankOut(found.before);
      const key = term.toLowerCase();
      let blank = numbers.get(key);
      if (!blank) {
        answers.push({ answer: found.match, translation });
        blank = answers.length;
        numbers.set(key, blank);
      }
      return [...before, { blank, wordCount: splitWords(term).length }, ...blankOut(found.after)];
    }
    return [text];
  };

  const practice = verses.map((verse) => verse.map((line) => ({ line, parts: blankOut(line.original) })));
  return answers.length ? { verses: practice, answers } : null;
}

/** Tab title, which browsers also suggest as the PDF's file name. */
export function printDocumentTitle(data: Pick<SongPrintData, 'title' | 'artist' | 'sourceLanguage' | 'translatedLines'>): string {
  const song = [data.title || 'Song lyrics', data.artist].filter(Boolean).join(' - ');
  return data.translatedLines ? `${song} (${data.sourceLanguage} and English)` : song;
}
