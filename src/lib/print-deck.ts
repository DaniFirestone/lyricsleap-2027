/** The printed flashcards: what the deck hands to /print-flashcards. Pure functions only. */
import type { Flashcard } from '@/types/lyricsleap';

export interface PrintCard {
  /** Front: the word, and the line it comes from. */
  term: string;
  line?: string;
  /** Back: the meaning, a note, and the line in English. */
  meaning: string;
  note?: string;
  lineTranslation?: string;
}

export interface DeckPrintData {
  cards: PrintCard[];
  title?: string;
  artist?: string;
}

/**
 * Splits "Sentence (translation)" at the last balanced parentheses, so
 * asides inside either half stay whole.
 */
export function splitExample(example: string): { line: string; translation?: string } {
  const text = example.trim();
  if (!text.endsWith(')')) return { line: text };
  let depth = 0;
  for (let i = text.length - 1; i > 0; i--) {
    if (text[i] === ')') depth++;
    else if (text[i] === '(' && --depth === 0) {
      return { line: text.slice(0, i).trim(), translation: text.slice(i + 1, -1).trim() };
    }
  }
  return { line: text };
}

export function toPrintCard(card: Flashcard): PrintCard {
  const { line, translation } = card.example ?? splitExample(card.usageExamples?.[0] ?? '');
  return {
    term: card.term,
    line: line || undefined,
    meaning: card.translation || card.explanation,
    note: card.translation ? card.explanation || undefined : undefined,
    lineTranslation: translation || undefined,
  };
}

/** Tab title, which browsers also suggest as the PDF's file name. */
export function deckDocumentTitle({ title, artist }: Pick<DeckPrintData, 'title' | 'artist'>): string {
  return [title, artist, 'flashcards'].filter(Boolean).join(' - ');
}
