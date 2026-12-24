import { describe, expect, it } from 'vitest';
import { buildExtraPracticeQueue, buildQueue, buildSongQueue, localDayKey } from '../queue';
import { computeNextReview } from '../fsrs';
import type { UserCard } from '../types';
import { seen, song, starter } from './helpers';

const now = new Date('2026-12-14T10:00:00');
const yesterday = '2026-12-13T09:00:00';
const earlier = '2026-12-14T08:00:00';
const ids = (q: { sentenceId: string }[]) => q.map(c => c.sentenceId);

describe('buildQueue', () => {
  const starters = [starter('w1-s1', 'el', 1), starter('w1-s2', 'el', 1, 'los'), starter('w2-s1', 'de', 2), starter('w3-s1', 'que', 3)];

  it('fills the new budget in frequency order, one sentence per word', () => {
    expect(ids(buildQueue([], starters, { now, newPerDay: 2 }))).toEqual(['w1-s1', 'w2-s1']);
  });

  it('puts due reviews first, most overdue first', () => {
    const cards = [seen('w2-s1', '2026-12-14T09:00:00', yesterday), seen('w1-s1', '2026-12-13T12:00:00', yesterday)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 1 }))).toEqual(['w1-s1', 'w2-s1', 'w3-s1']);
  });

  it('leaves out reviews not yet due', () => {
    const cards = [seen('w1-s1', '2026-12-20T09:00:00', yesterday)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 0 }))).toEqual([]);
  });

  it('counts cards introduced today against the budget', () => {
    const cards = [seen('w1-s1', '2026-12-20T09:00:00', earlier)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 2 }))).toEqual(['w2-s1']);
  });

  it('puts song citas before starter sentences, oldest saved first', () => {
    const all = [...starters, song('song-b', 'amor', 4, '2026-12-12T00:00:00'), song('song-a', 'cielo', 2, '2026-12-11T00:00:00')];
    expect(ids(buildQueue([], all, { now, newPerDay: 3 }))).toEqual(['song-a', 'song-b', 'w1-s1']);
  });

  it('keeps a word apart from its sibling reviewed today', () => {
    const cards = [seen('w1-s1', '2026-12-20T00:00:00', earlier), seen('w1-s2', '2026-12-14T09:00:00', yesterday)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 0 }))).toEqual([]);
  });

  it('shows only one due sentence per word per day', () => {
    const cards = [seen('w1-s1', '2026-12-13T00:00:00', yesterday), seen('w1-s2', '2026-12-14T09:00:00', yesterday)];
    expect(buildQueue(cards, starters, { now, newPerDay: 0 })).toHaveLength(1);
  });

  it('follows the card reviewed last; older cards of the word are history', () => {
    const cards = [seen('w1-s1', '2026-12-10T00:00:00', '2026-12-09T00:00:00'), seen('w1-s2', '2026-12-20T00:00:00', yesterday)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 0 }))).toEqual([]);
  });

  it('keeps a learning word in its sentence, and moves a familiar one to another with the same schedule', () => {
    const due = '2026-12-14T09:00:00';
    expect(ids(buildQueue([seen('w1-s1', due, yesterday, { stability: 3 })], starters, { now, newPerDay: 0 }))).toEqual(['w1-s1']);
    const familiar = seen('w1-s1', due, yesterday, { stability: 10, reps: 3 });
    const [next] = buildQueue([familiar], starters, { now, newPerDay: 0 });
    expect(next).toEqual({ ...familiar, sentenceId: 'w1-s2' });
    // Once both are seen, it goes back to the one reviewed longest ago.
    const both = [seen('w1-s1', due, '2026-12-01T00:00:00', { stability: 10 }), seen('w1-s2', due, yesterday, { stability: 10 })];
    expect(ids(buildQueue(both, starters, { now, newPerDay: 0 }))).toEqual(['w1-s1']);
  });

  it('brings a word saved from a song into the daily review even if the word was already met', () => {
    const all = [...starters, song('song-el', 'el', 4, '2026-12-13T00:00:00')];
    const notDue = seen('w1-s1', '2026-12-30T00:00:00', yesterday, { reps: 4 });
    const [first] = buildQueue([notDue], all, { now, newPerDay: 1 });
    expect(first).toMatchObject({ sentenceId: 'song-el', firstSeen: null, reviewState: { reps: 4 } });
    const due = seen('w1-s1', '2026-12-14T09:00:00', yesterday);
    expect(ids(buildQueue([due], all, { now, newPerDay: 0 }))).toEqual(['song-el']);
  });

  it('keeps the same spelling in two languages apart', () => {
    const french = song('fr', 'de', 1, '2026-12-13T00:00:00');
    if (french.source.kind === 'song') french.source.language = 'French';
    const cards = [seen('w2-s1', '2026-12-30T00:00:00', yesterday, { reps: 9 })];
    const [first] = buildQueue(cards, [...starters, french], { now, newPerDay: 1 });
    expect(first).toMatchObject({ sentenceId: 'fr', reviewState: { reps: 0 } });
  });

  it('uses every sentence of the starter words over time, never two of a word in a day', () => {
    const all = [1, 2, 3, 4].flatMap(r => [1, 2, 3].map(n => starter(`w${r}-s${n}`, `lemma${r}`, r)));
    let cards: UserCard[] = [];
    const shown = new Set<string>();
    for (let day = 0; day < 200; day++) {
      const at = new Date(2026, 0, 1 + day, 10);
      const words = new Set<string>();
      for (const c of buildQueue(cards, all, { now: at, newPerDay: 2 })) {
        const word = c.sentenceId.split('-')[0];
        expect(words.has(word)).toBe(false);
        words.add(word);
        shown.add(c.sentenceId);
        const ratedAt = at.toISOString();
        cards = [
          ...cards.filter(x => x.sentenceId !== c.sentenceId),
          {
            sentenceId: c.sentenceId,
            reviewState: computeNextReview(c.reviewState, 'good', at),
            lastAttempt: { rating: 'good', isCorrect: true, userAnswer: '', category: 'exact', ratedAt },
            firstSeen: c.firstSeen ?? ratedAt,
          },
        ];
      }
    }
    expect(shown.size).toBe(12);
  });

  it('blanks only one word per song line per day', () => {
    const all = [song('a', 'cielo', 2, '2026-12-11T00:00:00'), song('b', 'azul', 2, '2026-12-11T00:00:01'), song('c', 'mar', 3, '2026-12-11T00:00:02')];
    expect(ids(buildQueue([], all, { now, newPerDay: 5 }))).toEqual(['a', 'c']);
  });

  it("never introduces a second sentence for a word already met", () => {
    const cards = [seen('w1-s1', '2026-12-20T00:00:00', yesterday)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 5 }))).toEqual(['w2-s1', 'w3-s1']);
  });

  it('ignores cards whose sentence is gone', () => {
    const cards = [seen('deleted', '2026-12-13T00:00:00', yesterday)];
    expect(ids(buildQueue(cards, starters, { now, newPerDay: 0 }))).toEqual([]);
  });
});

describe('buildExtraPracticeQueue', () => {
  it('picks returning words first, never learned or unseen', () => {
    const s = [starter('a', 'a', 1), starter('b', 'b', 2), starter('c', 'c', 3), starter('d', 'd', 4)];
    const cards = [
      seen('a', '2026-12-20T00:00:00', yesterday),
      seen('b', '2026-12-20T00:00:00', yesterday, { lapses: 3, reps: 7 }),
      seen('c', '2027-03-01T00:00:00', yesterday, { stability: 40 }),
    ];
    expect(ids(buildExtraPracticeQueue(cards, s, 5))).toEqual(['b', 'a']);
  });
});

describe('buildSongQueue', () => {
  it("returns one song's citas, new or seen, ignoring the budget", () => {
    const all = [song('a', 'cielo', 1, '2026-12-11T00:00:00'), song('b', 'mar', 2, '2026-12-11T00:00:01'), song('x', 'sol', 1, '2026-12-11T00:00:00', 'Other')];
    const q = buildSongQueue([seen('b', '2026-12-30T00:00:00', yesterday)], all, 'Song', now); // older citas group by title
    expect(ids(q)).toEqual(['a', 'b']);
    expect(q[0].firstSeen).toBeNull();
  });
});

describe('localDayKey', () => {
  it('formats the local date', () => {
    expect(localDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
