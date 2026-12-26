import { describe, expect, it } from 'vitest';
import rows from '@/data/cita-starter.json';
import { evaluate } from '../evaluate';
import { starterFromRow, type StarterRow } from '../starter';
import { BLANK } from '../types';

const sentences = (rows as StarterRow[]).map(starterFromRow);

describe('starter sentences', () => {
  it('has 1,800 sentences for 600 words with unique ids', () => {
    expect(sentences).toHaveLength(1800);
    expect(new Set(sentences.map(s => s.id)).size).toBe(1800);
    expect(new Set(sentences.map(s => s.lemma)).size).toBe(600);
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

  it('gives every word its own rank and three sentences', () => {
    const byRank = new Map<number, string[]>();
    for (const s of sentences) byRank.set(s.frequencyRank!, [...(byRank.get(s.frequencyRank!) ?? []), s.lemma]);
    expect([...byRank.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: 600 }, (_, i) => i + 1));
    for (const lemmas of byRank.values()) {
      expect(lemmas).toHaveLength(3);
      expect(new Set(lemmas).size, lemmas.join()).toBe(1);
    }
  });

  it('never accepts a tapped wrong choice', () => {
    const accepted = sentences.flatMap(s =>
      s.distractors.filter(d => evaluate(d, s, { picked: true }).isCorrect).map(d => `${s.id}: ${d} for ${s.answer}`),
    );
    expect(accepted).toEqual([]);
  });
});
