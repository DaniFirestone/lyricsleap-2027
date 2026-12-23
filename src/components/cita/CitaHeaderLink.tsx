'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useCitas } from '@/hooks/use-citas';
import { hasStarted, todayBonus } from '@/lib/cita/collection';
import { buildQueue } from '@/lib/cita/queue';
import { cn } from '@/lib/utils';

/**
 * The header's way into palabra cita, under the plain name visitors know:
 * Flashcards. The count waits until the learner has saved or reviewed
 * something, since a number means nothing before that.
 */
export function CitaHeaderLink({ active, className }: { active?: boolean; className?: string }) {
  const { data, sentences, isReady } = useCitas();
  const due = useMemo(
    () =>
      isReady && hasStarted(data)
        ? buildQueue(data.cards, sentences, { newPerDay: data.settings.newPerDay + todayBonus(data) }).length
        : 0,
    [isReady, data, sentences],
  );
  return (
    <Link href="/cita" className={cn(className, 'no-underline')}>
      <span className={cn(active && 'underline decoration-2')}>Flashcards</span>
      {due > 0 && (
        <span className="ml-1.5 rounded-full bg-primary/10 px-2 py-0.5 text-xs tabular-nums text-primary">{due} due</span>
      )}
    </Link>
  );
}
