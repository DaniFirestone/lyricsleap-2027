import { describe, expect, it } from 'vitest';
import { conjugationPhrase, posLabel } from '@/lib/grammar-labels';

describe('posLabel', () => {
  it('returns the key unchanged for single-word parts of speech', () => {
    expect(posLabel('noun')).toBe('noun');
    expect(posLabel('verb')).toBe('verb');
  });

  it('converts underscores to spaces', () => {
    expect(posLabel('past_participle')).toBe('past participle');
    expect(posLabel('present_subjunctive')).toBe('present subjunctive');
  });

  it('returns undefined when passed undefined', () => {
    expect(posLabel(undefined)).toBeUndefined();
  });
});

describe('conjugationPhrase', () => {
  it('returns the full phrase with person when both are provided', () => {
    expect(conjugationPhrase('present', '1s')).toBe('present — happening now · I');
    expect(conjugationPhrase('preterite', '3s')).toBe('preterite — a finished past action · he / she / it');
  });

  it('returns the phrase without person suffix when person is undefined', () => {
    expect(conjugationPhrase('gerund', undefined)).toBe("gerund — the '-ing' form");
    expect(conjugationPhrase('preterite', undefined)).toBe('preterite — a finished past action');
  });

  it('returns undefined when conjugation is undefined', () => {
    expect(conjugationPhrase(undefined, '1s')).toBeUndefined();
    expect(conjugationPhrase(undefined, undefined)).toBeUndefined();
  });

  it('falls back to prettify() for unknown conjugation values', () => {
    expect(conjugationPhrase('something_new', undefined)).toBe('something new');
  });

  it('falls back to prettify() for unknown person values', () => {
    expect(conjugationPhrase('present', 'unknown_person')).toBe('present — happening now · unknown person');
  });
});
