'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useCitas } from '@/hooks/use-citas';
import { todayBonus } from '@/lib/cita/collection';
import { buildQueue } from '@/lib/cita/queue';

/** LyricsLeap's quiet way into palabra cita: the p·c mark and how many citas are due. */
export function CitaHeaderLink() {
  const { data, sentences, isReady } = useCitas();
  const due = useMemo(
    () => (isReady ? buildQueue(data.cards, sentences, { newPerDay: data.settings.newPerDay + todayBonus(data) }).length : 0),
    [isReady, data, sentences],
  );
  return (
    <Link
      href="/cita"
      className="flex items-baseline gap-1.5 text-muted-foreground transition-colors hover:text-primary"
      aria-label={due ? `palabra cita, ${due} citas due` : 'palabra cita'}
      title="palabra cita: review your words"
    >
      <span className="text-lg italic" style={{ fontFamily: "'Iowan Old Style', Charter, Georgia, serif" }}>
        p&middot;c
      </span>
      {due > 0 && <span className="text-sm font-semibold tabular-nums">{due}</span>}
    </Link>
  );
}
