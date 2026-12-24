import { describe, expect, it } from 'vitest';
import { allowedRatings, classifyWord, computeNextReview, createInitialState, isDue, strengthDots, suggestedRating, wordStep } from '../fsrs';

const now = new Date('2026-12-14T10:00:00');
const DAY = 86_400_000;

describe('computeNextReview', () => {
  it('schedules a new card into the future and counts the rep', () => {
    const next = computeNextReview(createInitialState(now), 'good', now);
    expect(new Date(next.due).getTime()).toBeGreaterThan(now.getTime());
    expect(next.reps).toBe(1);
    expect(next.lastReview).toBe(now.toISOString());
  });

  it('keeps the short-term learning step between reviews', () => {
    const first = computeNextReview(createInitialState(now), 'good', now);
    expect(first.learningSteps).toBeGreaterThanOrEqual(0);
    const later = new Date(first.due);
    const second = computeNextReview(first, 'good', later);
    expect(new Date(second.due).getTime()).toBeGreaterThan(later.getTime());
  });

  it('pushes Easy further out than Hard', () => {
    let st = createInitialState(now);
    st = computeNextReview(st, 'good', now);
    st = computeNextReview(st, 'good', new Date(now.getTime() + DAY));
    const at = new Date(st.due);
    const hard = computeNextReview(st, 'hard', at);
    const easy = computeNextReview(st, 'easy', at);
    expect(new Date(easy.due).getTime()).toBeGreaterThan(new Date(hard.due).getTime());
  });

  it('counts a lapse when a review card is forgotten', () => {
    let st = createInitialState(now);
    st = computeNextReview(st, 'easy', now);
    const at = new Date(st.due);
    const forgot = computeNextReview(st, 'again', at);
    expect(forgot.lapses).toBe(1);
  });
});

describe('isDue', () => {
  it('compares due against now', () => {
    const st = createInitialState(now);
    expect(isDue(st, now)).toBe(true);
    expect(isDue({ ...st, due: new Date(now.getTime() + 1000).toISOString() }, now)).toBe(false);
  });
});

describe('allowedRatings', () => {
  it('offers Hard, Good, Easy after a clean correct answer', () => {
    expect(allowedRatings(true, 0)).toEqual(['hard', 'good', 'easy']);
  });
  it('has nothing to grade after a wrong answer', () => {
    expect(allowedRatings(false, 0)).toEqual(['again']);
    expect(allowedRatings(false, 2)).toEqual(['again']);
  });
  it('caps at Good after Translate and at Hard after Show choices', () => {
    expect(allowedRatings(true, 1)).toEqual(['hard', 'good']);
    expect(allowedRatings(true, 2)).toEqual(['hard']);
  });
  it('always suggests a rating that is on offer', () => {
    for (const isCorrect of [true, false]) {
      for (const hints of [0, 1, 2]) expect(allowedRatings(isCorrect, hints)).toContain(suggestedRating(isCorrect, hints));
    }
    expect(suggestedRating(true, 0)).toBe('good');
    expect(suggestedRating(true, 2)).toBe('hard');
    expect(suggestedRating(false, 0)).toBe('again');
  });
  it('gives the same due date for the same moment, so the button shows what is saved', () => {
    const st = { ...createInitialState(now), state: 2, stability: 20, difficulty: 5, reps: 4, lastReview: new Date(now.getTime() - 20 * DAY).toISOString() };
    expect(computeNextReview(st, 'good', now).due).toBe(computeNextReview(st, 'good', now).due);
  });
});

describe('wordStep', () => {
  it('climbs from new to strong with right answers, and a miss sends it back to learning', () => {
    let st = createInitialState(now);
    const steps = [wordStep(st)];
    for (let i = 0; i < 8; i++) {
      st = computeNextReview(st, 'good', new Date(st.due));
      if (wordStep(st) !== steps[steps.length - 1]) steps.push(wordStep(st));
    }
    expect(steps).toEqual(['new', 'learning', 'familiar', 'strong']);
    expect(wordStep(computeNextReview(st, 'again', new Date(st.due)))).toBe('learning');
  });
});

describe('classifyWord', () => {
  const base = createInitialState(now);
  it('calls a much-forgotten word returning', () => {
    expect(classifyWord({ state: { ...base, lapses: 3, reps: 6 } }, now)).toBe('returning');
  });
  it('calls a stable, far-off word learned', () => {
    const due = new Date(now.getTime() + 40 * DAY).toISOString();
    expect(classifyWord({ state: { ...base, stability: 30, due } }, now)).toBe('learned');
  });
  it('defaults to learning', () => {
    expect(classifyWord({ state: base }, now)).toBe('learning');
  });
});

describe('strengthDots', () => {
  it('grows with stability and caps at 5', () => {
    expect(strengthDots(0)).toBe(0);
    expect(strengthDots(1)).toBe(1);
    expect(strengthDots(1000)).toBe(5);
  });
});
