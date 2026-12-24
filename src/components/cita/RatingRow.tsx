'use client';

import { allowedRatings, suggestedRating } from '@/lib/cita/fsrs';
import type { Rating } from '@/lib/cita/types';
import { cn } from '@/lib/utils';

const LABEL: Record<Rating, string> = { again: 'Got it, ask me again', hard: 'Hard', good: 'Good', easy: 'Easy' };

/**
 * One main button, already set to the rating the answer earned, so most cards
 * take a single tap (or Enter). After a right answer Hard and Easy sit beside
 * it; after a miss there is nothing to grade.
 */
export function RatingRow({
  isCorrect,
  hintsUsed,
  whenBack,
  onRate,
  className,
}: {
  isCorrect: boolean;
  hintsUsed: number;
  /** When the card comes back for each rating, e.g. "3 days"; null in practice, which saves nothing. */
  whenBack: (rating: Rating) => string | null;
  onRate: (rating: Rating) => void;
  className?: string;
}) {
  const ratings = allowedRatings(isCorrect, hintsUsed);
  const suggested = suggestedRating(isCorrect, hintsUsed);
  return (
    <div className={cn('flex gap-2', className)} role="group" aria-label="How well did you know it?">
      {ratings.map(r => {
        const back = whenBack(r);
        return (
          <button
            key={r}
            type="button"
            onClick={() => onRate(r)}
            className={cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center rounded-xl border px-2 py-2 leading-tight transition-colors',
              r === suggested
                ? 'border-transparent bg-cita-accent text-cita-on-accent hover:opacity-90'
                : 'border-cita-rule-2 text-cita-ink hover:bg-cita-paper-2',
            )}
          >
            <span className="text-base font-semibold">{ratings.length === 1 && r !== 'again' ? 'Next' : LABEL[r]}</span>
            {back && <span className="mt-0.5 text-[13px]">{back}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Enter takes the main button; keys 1–3 pick the ratings in the order shown. */
export function ratingFromKey(key: string, isCorrect: boolean, hintsUsed: number): Rating | null {
  if (key === 'Enter') return suggestedRating(isCorrect, hintsUsed);
  const options = allowedRatings(isCorrect, hintsUsed);
  const i = Number.parseInt(key, 10) - 1;
  return Number.isInteger(i) && i >= 0 && i < options.length ? options[i] : null;
}
