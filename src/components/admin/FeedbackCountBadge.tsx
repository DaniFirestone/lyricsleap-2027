import { badgeLabel } from '@/lib/admin-feedback-label';

/** Small count pill for new feedback; renders nothing at zero. */
export function FeedbackCountBadge({ count }: { count: number }) {
  const label = badgeLabel(count);
  if (!label) return null;
  return (
    <span
      className="rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold leading-none text-primary-foreground"
      aria-label={`${label} new feedback`}
    >
      {label}
    </span>
  );
}
