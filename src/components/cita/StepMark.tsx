import { WORD_STEPS, type WordStep } from '@/lib/cita/fsrs';
import { cn } from '@/lib/utils';

const LABEL: Record<WordStep, string> = { new: 'New', learning: 'Learning', familiar: 'Familiar', strong: 'Strong' };

/** Which of the four steps a word is on: one bar per step, and its name. */
export function StepMark({ step }: { step: WordStep }) {
  const at = WORD_STEPS.indexOf(step);
  return (
    <span className="inline-flex items-center gap-2 text-sm font-normal text-cita-ink-2">
      <span className="flex gap-1" aria-hidden="true">
        {WORD_STEPS.map((s, i) => (
          <span key={s} className={cn('h-1.5 w-3 rounded-full', i <= at ? 'bg-cita-link' : 'bg-cita-rule')} />
        ))}
      </span>
      {LABEL[step]}
      <span className="sr-only">
        , step {at + 1} of {WORD_STEPS.length}
      </span>
    </span>
  );
}
