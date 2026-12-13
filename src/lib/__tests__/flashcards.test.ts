import { describe, it, expect } from 'vitest';
import { makeFlashcard, findLineIndexForTerm } from '@/lib/flashcards';

describe('makeFlashcard', () => {
  it('uses the root word as the note only when it differs', () => {
    expect(makeFlashcard({ term: 'tengo', rootWord: 'tener' }).explanation).toBe('From tener');
    expect(makeFlashcard({ term: 'boda', rootWord: 'Boda' }).explanation).toBe('');
  });

  it('prefers an explicit explanation and examples', () => {
    const card = makeFlashcard({ term: 'janguear', explanation: 'To hang out.', usageExamples: ['Vamos a janguear'], rootWord: 'x', line: 'ignored' });
    expect(card.explanation).toBe('To hang out.');
    expect(card.usageExamples).toEqual(['Vamos a janguear']);
  });

  it('uses the lyric line, with its translation, as the example', () => {
    expect(makeFlashcard({ term: 'boda', line: 'Pero no hay boda', lineTranslation: "But there's no wedding" }).usageExamples)
      .toEqual(["Pero no hay boda (But there's no wedding)"]);
    expect(makeFlashcard({ term: 'boda', line: 'Pero no hay boda' }).usageExamples).toEqual(['Pero no hay boda']);
    expect(makeFlashcard({ term: 'boda' }).usageExamples).toEqual([]);
  });
});

describe('findLineIndexForTerm', () => {
  const lines = ['Hoy tengo a una', '', 'Pero no hay boda', 'Me las vo\'a llevar'];
  it('matches whole words, case-insensitively', () => {
    expect(findLineIndexForTerm(lines, 'BODA')).toBe(2);
    expect(findLineIndexForTerm(lines, 'bod')).toBe(-1);
  });
  it('matches phrases', () => {
    expect(findLineIndexForTerm(lines, 'no hay')).toBe(2);
    expect(findLineIndexForTerm(lines, "vo'a")).toBe(3);
  });
});
