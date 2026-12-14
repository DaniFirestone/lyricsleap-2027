import {
  createEmptyCard,
  fsrs,
  Rating as FsrsRating,
  type Card,
  type Grade,
  type State,
} from 'ts-fsrs';
import type { Rating, ReviewState, WordState } from './types';

/**
 * 90% target retention (the FSRS default). Fuzz spreads cards saved together
 * over nearby days so a whole song doesn't come due on the same morning.
 */
const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: true });

const ratingMap: Record<Rating, Grade> = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
};

function toReviewState(card: Card): ReviewState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: card.last_review?.toISOString() ?? null,
  };
}

function toFsrsCard(state: ReviewState): Card {
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    elapsed_days: state.elapsedDays,
    scheduled_days: state.scheduledDays,
    learning_steps: state.learningSteps ?? 0,
    reps: state.reps,
    lapses: state.lapses,
    state: state.state as State,
    last_review: state.lastReview ? new Date(state.lastReview) : undefined,
  };
}

export function createInitialState(now = new Date()): ReviewState {
  return toReviewState(createEmptyCard(now));
}

export function computeNextReview(state: ReviewState, rating: Rating, now = new Date()): ReviewState {
  return toReviewState(scheduler.next(toFsrsCard(state), now, ratingMap[rating]).card);
}

export function isDue(state: ReviewState, now = new Date()): boolean {
  return new Date(state.due).getTime() <= now.getTime();
}

/**
 * The ratings offered after an answer. Forgot only when the answer was wrong,
 * Easy only when right with no hint; Translate caps at Good, Show options at Hard.
 */
export function allowedRatings(isCorrect: boolean, hintsUsed: number): Rating[] {
  const out: Rating[] = [];
  if (!isCorrect) out.push('again');
  out.push('hard');
  if (hintsUsed < 2) out.push('good');
  if (isCorrect && hintsUsed < 1) out.push('easy');
  return out;
}

const STABILITY_LEARNED_DAYS = 21;
const DUE_LEARNED_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Learned = settled in long-term memory; returning = keeps being forgotten (a leech, named kindly). */
export function classifyWord(
  input: { state: ReviewState; lapses?: number; reviewsTotal?: number },
  now = new Date(),
): WordState {
  const daysAhead = (new Date(input.state.due).getTime() - now.getTime()) / DAY_MS;
  const lapses = input.lapses ?? input.state.lapses;
  const reviewsTotal = input.reviewsTotal ?? input.state.reps;
  if (lapses >= 3 && reviewsTotal >= 6) return 'returning';
  if (input.state.stability >= STABILITY_LEARNED_DAYS && daysAhead > DUE_LEARNED_DAYS) return 'learned';
  return 'learning';
}

/** 0–5 dots for the library, growing with the log of stability. */
export function strengthDots(stability: number, total = 5): number {
  if (stability <= 0) return 0;
  return Math.max(0, Math.min(total, Math.round(Math.log2(stability + 1))));
}
