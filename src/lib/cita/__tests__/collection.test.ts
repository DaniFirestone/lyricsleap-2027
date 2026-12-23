import { describe, expect, it } from 'vitest';
import {
  addSongCita,
  addTodayBonus,
  dropCard,
  emptyCitaData,
  hasStarted,
  putCard,
  recordReview,
  removeSongCita,
  todayBonus,
  updateSettings,
} from '../collection';
import { computeNextReview, createInitialState } from '../fsrs';
import { seen, song } from './helpers';

const now = new Date('2026-12-14T10:00:00');

describe('song citas', () => {
  it('adds a cita once per line and word', () => {
    const a = song('a', 'cielo', 2, now.toISOString());
    let data = addSongCita(emptyCitaData(), a);
    data = addSongCita(data, { ...a, id: 'a2', answer: 'Cielo' });
    expect(data.songCitas.map(s => s.id)).toEqual(['a']);
    data = addSongCita(data, song('b', 'azul', 2, now.toISOString()));
    expect(data.songCitas).toHaveLength(2);
  });

  it('removes a cita with its progress', () => {
    let data = addSongCita(emptyCitaData(), song('a', 'cielo', 2, now.toISOString()));
    data = putCard(data, seen('a', now.toISOString(), now.toISOString()));
    data = removeSongCita(data, 'a');
    expect(data.songCitas).toHaveLength(0);
    expect(data.cards).toHaveLength(0);
  });
});

describe('hasStarted', () => {
  it('is false for a new visitor, true after saving a cita or reviewing a card', () => {
    const at = now.toISOString();
    expect(hasStarted(emptyCitaData())).toBe(false);
    expect(hasStarted(addSongCita(emptyCitaData(), song('a', 'cielo', 2, at)))).toBe(true);
    expect(hasStarted(putCard(emptyCitaData(), seen('starter', at, at)))).toBe(true);
  });
});

describe('recordReview and undo', () => {
  it('records first-seen on the first review and keeps it after', () => {
    const fresh = { sentenceId: 'a', reviewState: createInitialState(now), lastAttempt: null, firstSeen: null };
    const attempt = { rating: 'good' as const, isCorrect: true, userAnswer: 'cielo', category: 'exact' as const, ratedAt: now.toISOString() };
    let data = recordReview(emptyCitaData(), fresh, computeNextReview(fresh.reviewState, 'good', now), attempt);
    expect(data.cards[0].firstSeen).toBe(now.toISOString());

    const later = { ...attempt, ratedAt: '2026-12-15T10:00:00.000Z' };
    data = recordReview(data, data.cards[0], data.cards[0].reviewState, later);
    expect(data.cards).toHaveLength(1);
    expect(data.cards[0].firstSeen).toBe(now.toISOString());
    expect(data.cards[0].lastAttempt?.ratedAt).toBe(later.ratedAt);
  });

  it('undoes by putting the old card back, or dropping a card that was new', () => {
    const before = seen('a', now.toISOString(), '2026-12-10T10:00:00');
    let data = putCard(emptyCitaData(), before);
    data = putCard(data, { ...before, firstSeen: 'changed' });
    data = putCard(data, before);
    expect(data.cards).toEqual([before]);
    expect(dropCard(data, 'a').cards).toEqual([]);
  });
});

describe('bonus and settings', () => {
  it("adds to today's bonus and forgets it tomorrow", () => {
    let data = addTodayBonus(emptyCitaData(), 5, now);
    data = addTodayBonus(data, 5, now);
    expect(todayBonus(data, now)).toBe(10);
    expect(todayBonus(data, new Date('2026-12-15T10:00:00'))).toBe(0);
  });

  it('patches settings', () => {
    const data = updateSettings(emptyCitaData(), { inputStrictness: 'strict' });
    expect(data.settings).toMatchObject({ inputStrictness: 'strict', audioMode: 'on-demand', newPerDay: 12 });
  });
});
