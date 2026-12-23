import { describe, expect, it } from 'vitest';
import { deckDocumentTitle, splitExample, toPrintCard } from '@/lib/print-deck';

describe('splitExample', () => {
  it('splits off the translation and keeps asides in both halves', () => {
    expect(splitExample('Hola (Hello)')).toEqual({ line: 'Hola', translation: 'Hello' });
    expect(splitExample('Vivir (¿a dónde?) (To live (where?))')).toEqual({ line: 'Vivir (¿a dónde?)', translation: 'To live (where?)' });
  });

  it('leaves a line without a translation alone', () => {
    expect(splitExample('Hola')).toEqual({ line: 'Hola' });
    expect(splitExample('Hola)')).toEqual({ line: 'Hola)' });
  });
});

describe('toPrintCard', () => {
  const base = { id: '1', term: 'vivir', isEnriched: true };

  it("uses the card's own line, so an aside in the lyric isn't taken for a translation", () => {
    const card = { ...base, translation: 'to live', explanation: '', usageExamples: ['Vivir (¿a dónde?)'], example: { line: 'Vivir (¿a dónde?)' } };
    expect(toPrintCard(card)).toEqual({ term: 'vivir', line: 'Vivir (¿a dónde?)', meaning: 'to live', note: undefined, lineTranslation: undefined });
  });

  it('puts the explanation on the back when there is no translation, once', () => {
    expect(toPrintCard({ ...base, explanation: 'Slang for x' })).toMatchObject({ meaning: 'Slang for x', note: undefined });
  });
});

it('names the file after the song', () => {
  expect(deckDocumentTitle({ title: 'Casa', artist: 'Ana' })).toBe('Casa - Ana - flashcards');
  expect(deckDocumentTitle({})).toBe('flashcards');
});
