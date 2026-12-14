'use client';

import { allowedRatings } from '@/lib/cita/fsrs';
import type { Rating } from '@/lib/cita/types';
import { cn } from '@/lib/utils';

const LABEL: Record<Rating, string> = { again: 'Forgot', hard: 'Hard', good: 'Good', easy: 'Easy' };

/** Forgot · Hard · Good after a wrong answer, Hard · Good · Easy after a right one; hints remove the top. */
export function RatingRow({
  isCorrect,
  hintsUsed,
  onRate,
  className,
}: {
  isCorrect: boolean;
  hintsUsed: number;
  onRate: (rating: Rating) => void;
  className?: string;
}) {
  return (
    <div className={cn('flex border-t border-cita-rule pt-3.5', className)}>
      {allowedRatings(isCorrect, hintsUsed).map(r => (
        <button
          key={r}
          type="button"
          onClick={() => onRate(r)}
          className={cn(
            'flex-1 py-2 text-[12px]',
            r === 'again' ? 'text-cita-error' : r === 'easy' ? 'text-cita-success' : 'text-cita-ink-2 hover:text-cita-ink',
          )}
        >
          {LABEL[r]}
        </button>
      ))}
    </div>
  );
}

/** Keys 1–3 (or 4) pick the ratings in the order shown. */
export function ratingFromKey(key: string, isCorrect: boolean, hintsUsed: number): Rating | null {
  const options = allowedRatings(isCorrect, hintsUsed);
  const i = Number.parseInt(key, 10) - 1;
  return Number.isInteger(i) && i >= 0 && i < options.length ? options[i] : null;
}
