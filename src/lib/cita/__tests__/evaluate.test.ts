import { describe, expect, it } from 'vitest';
import { evaluate } from '../evaluate';
import { starter } from './helpers';

const manana = { ...starter('s1', 'mañana', 1), answer: 'mañana' };
const pasaba = { ...starter('s2', 'pasar', 2), answer: 'pasaba', accepted: ['ocurría'] };
const el = { ...starter('s3', 'el', 3), answer: 'el' };

describe('evaluate', () => {
  it('accepts the answer in any case', () => {
    expect(evaluate('Mañana', manana)).toMatchObject({ isCorrect: true, category: 'exact' });
  });
  it('accepts an alternate and says which', () => {
    expect(evaluate('ocurría', pasaba)).toMatchObject({ isCorrect: true, category: 'exact', matchedAccepted: 'ocurría' });
  });
  it('forgives a missing tilde with a note', () => {
    const r = evaluate('manana', manana);
    expect(r).toMatchObject({ isCorrect: true, category: 'accent' });
    expect(r.shortNote).toBe('tilde missed — you typed manana');
  });
  it('forgives a missing accent on an alternate', () => {
    expect(evaluate('ocurria', pasaba)).toMatchObject({ isCorrect: true, category: 'accent' });
  });
  it('forgives a close typo on a longer word', () => {
    expect(evaluate('pasava', pasaba)).toMatchObject({ isCorrect: true, category: 'typo' });
  });
  it('allows no typo on short words, where one letter is another word', () => {
    expect(evaluate('en', el)).toMatchObject({ isCorrect: false, category: 'wrong' });
  });
  it('marks other words wrong', () => {
    expect(evaluate('tenía', pasaba)).toMatchObject({ isCorrect: false, category: 'wrong' });
    expect(evaluate('   ', pasaba)).toMatchObject({ isCorrect: false, category: 'wrong' });
  });
  it('forgives nothing in a tapped choice, which can be a letter or an accent away', () => {
    expect(evaluate('pasaban', pasaba, { picked: true })).toMatchObject({ isCorrect: false, category: 'wrong', shortNote: '' });
    expect(evaluate('manana', manana, { picked: true })).toMatchObject({ isCorrect: false, category: 'wrong' });
    expect(evaluate('mañana', manana, { picked: true })).toMatchObject({ isCorrect: true, category: 'exact' });
  });
  it('in strict mode, keeps the note but counts accents and typos wrong', () => {
    expect(evaluate('manana', manana, { strictness: 'strict' })).toMatchObject({ isCorrect: false, category: 'accent' });
    expect(evaluate('pasava', pasaba, { strictness: 'strict' })).toMatchObject({ isCorrect: false, category: 'typo' });
    expect(evaluate('pasaba', pasaba, { strictness: 'strict' })).toMatchObject({ isCorrect: true });
  });
});
