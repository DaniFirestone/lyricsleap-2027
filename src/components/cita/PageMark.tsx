import { cn } from '@/lib/utils';

const SIZE = { sm: 'text-[15px]', md: 'text-[18px]', lg: 'text-[22px]' } as const;

/**
 * The p·c monogram: italic serif p, middle dot, c. Always the text color,
 * never in a box (palabra cita brand book).
 */
export function PageMark({ size = 'md', className }: { size?: keyof typeof SIZE; className?: string }) {
  return (
    <span className={cn('cita-mark text-cita-ink-2', SIZE[size], className)} aria-label="palabra cita">
      p&middot;c
    </span>
  );
}
