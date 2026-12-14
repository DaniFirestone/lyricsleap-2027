import { cn } from '@/lib/utils';

/** Strength dots for the library: filled out of total. */
export function Dots({ filled, total = 5, size = 6 }: { filled: number; total?: number; size?: number }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`strength ${filled} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          style={{ width: size, height: size }}
          className={cn('rounded-full', i < filled ? 'bg-cita-ink-2' : 'bg-cita-rule')}
        />
      ))}
    </span>
  );
}
