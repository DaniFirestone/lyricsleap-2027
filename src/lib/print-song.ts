/**
 * The printed song sheet: what the reading view hands to /print-song, and how
 * the sheet lays it out. Pure functions only.
 */
import type { ExplanationItem, Flashcard } from '@/types/lyricsleap';
import { eqIgnoreCase } from '@/lib/utils';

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
  const words = input.cards
    .filter((c) => !notes.some((n) => eqIgnoreCase(n.term, c.term)))
    .map((c) => ({ term: c.term, translation: c.translation || c.explanation }))
    .filter((w) => w.translation);
  return {
    originalLines: lines,
    translatedLines: input.translatedLines,
    sourceLanguage: input.language,
    title: input.title,
    artist: input.artist,
    notes,
    words,
  };
}

/** Tab title, which browsers also suggest as the PDF's file name. */
export function printDocumentTitle(data: Pick<SongPrintData, 'title' | 'artist' | 'sourceLanguage' | 'translatedLines'>): string {
  const song = [data.title || 'Song lyrics', data.artist].filter(Boolean).join(' - ');
  return data.translatedLines ? `${song} (${data.sourceLanguage} and English)` : song;
}
