import { describe, expect, it } from 'vitest';
import rows from '@/data/cita-starter.json';
import { starterFromRow, type StarterRow } from '../starter';
import { BLANK } from '../types';

const sentences = (rows as StarterRow[]).map(starterFromRow);

describe('starter sentences', () => {
  it('has 900 sentences for 300 words with unique ids', () => {
    expect(sentences).toHaveLength(900);
    expect(new Set(sentences.map(s => s.id)).size).toBe(900);
    expect(new Set(sentences.map(s => s.lemma)).size).toBe(300);
  });

  it('has exactly one blank, an answer, a translation and three distractors per sentence', () => {
    for (const s of sentences) {
      expect(s.text.split(BLANK).length - 1, s.id).toBe(1);
      expect(s.answer.trim(), s.id).not.toBe('');
      expect(s.translation.trim(), s.id).not.toBe('');
      expect(s.distractors, s.id).toHaveLength(3);
      expect(s.source.kind).toBe('starter');
    }
  });

  it('never offers the answer as a distractor', () => {
    const clashes = sentences.filter(s => s.distractors.some(d => d.toLowerCase() === s.answer.toLowerCase()));
    expect(clashes.map(s => s.id)).toEqual([]);
  });
});
