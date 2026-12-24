import { describe, expect, it } from 'vitest';
import { aggregatesFromCards, lemmaKey, recallRate } from '../word-stats';
import { seen, song, starter } from './helpers';

const now = new Date('2026-12-14T10:00:00');

describe('aggregatesFromCards', () => {
  it('combines starter and song sentences of one word', () => {
    const sentences = [starter('w1', 'querer', 50, 'quiero'), { ...song('s1', 'Querer', 3, '2026-12-01T00:00:00'), answer: 'quieres' }];
    const cards = [
      seen('w1', '2026-12-20T00:00:00.000Z', '2026-12-10T00:00:00.000Z', { reps: 4, lapses: 1, stability: 5 }),
      seen('s1', '2026-12-16T00:00:00.000Z', '2026-12-12T00:00:00.000Z', { reps: 2, lapses: 0, stability: 2 }),
    ];
    const [agg] = aggregatesFromCards(cards, sentences, now);
    expect(agg).toMatchObject({
      lemma: 'querer',
      reviewsTotal: 6,
      reviewsCorrect: 5,
      stability: 2,
      sentenceCount: 2,
      firstSeen: '2026-12-10T00:00:00.000Z',
      lastReviewedAt: '2026-12-12T00:00:00.000Z',
      nextDue: '2026-12-16T00:00:00.000Z',
      state: 'learning',
    });
    expect(recallRate(agg)).toBe(83);
  });

  it('does not count reviews twice when a sentence took over the schedule', () => {
    const sentences = [starter('w1', 'querer', 50), starter('w2', 'querer', 50)];
    const cards = [
      seen('w1', '2026-12-10T00:00:00.000Z', '2026-12-05T00:00:00.000Z', { reps: 4, lapses: 1 }),
      seen('w2', '2026-12-20T00:00:00.000Z', '2026-12-12T00:00:00.000Z', { reps: 5, lapses: 1 }),
    ];
    expect(aggregatesFromCards(cards, sentences, now)[0]).toMatchObject({ reviewsTotal: 5, reviewsCorrect: 4, nextDue: '2026-12-20T00:00:00.000Z' });
  });

  it('skips unseen cards and unknown sentences', () => {
    const sentences = [starter('w1', 'el', 1)];
    const unseen = { ...seen('w1', now.toISOString(), now.toISOString()), firstSeen: null };
    expect(aggregatesFromCards([unseen, seen('gone', now.toISOString(), now.toISOString())], sentences, now)).toEqual([]);
  });
});

describe('lemmaKey', () => {
  it('lower-cases and normalizes', () => {
    expect(lemmaKey(' Mañana ')).toBe(lemmaKey('mañana'));
  });
});
