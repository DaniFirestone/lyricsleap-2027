import { badgeLabel } from '@/lib/admin-feedback-label';

/** Small count pill, such as new feedback; renders nothing at zero. */
export function FeedbackCountBadge({ count, what = 'new feedback' }: { count: number; what?: string }) {
  const label = badgeLabel(count);
  if (!label) return null;
  return (
    <span
      className="rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold leading-none text-primary-foreground"
      aria-label={`${label} ${what}`}
    >
      {label}
    </span>
  );
}
