import { describe, it, expect } from 'vitest';
import { guessStandardForm } from '@/lib/spanish-slang';

describe('guessStandardForm', () => {
  it.each([
    ['llegao', 'verb', 'llegado'],
    ['juqueao', 'adjective', 'juqueado'],
    ['venío', 'verb', 'venido'],
    ["mueve'", 'verb', 'mueves'],
    ['tira’', 'verb', 'tiras'],
    ["novia'", 'noun', 'novias'],
    ["vo'a", undefined, 'voy a'],
    ['Pa', 'preposition', 'para'],
    ["toa'", undefined, 'todas'],
    ['vamo', 'verb', 'vamos'],
    ['tirarno', 'verb', 'tirarnos'],
  ])('%s -> %s', (word, pos, expected) => {
    expect(guessStandardForm(word, pos)).toBe(expected);
  });

  it.each(['río', 'frío', 'tío', 'bacalao', 'sabes', 'llevaré', 'bebé', 'Callao'])('leaves %s alone', (word) => {
    expect(guessStandardForm(word, 'noun')).toBeUndefined();
    expect(guessStandardForm(word)).toBeUndefined();
  });

  it('only applies participle rules to verbs and adjectives', () => {
    expect(guessStandardForm('cacao', 'noun')).toBeUndefined();
    expect(guessStandardForm('mareao', 'noun')).toBeUndefined();
  });
});
