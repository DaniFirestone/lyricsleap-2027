'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Dots } from '@/components/cita/Dots';
import { PageMark } from '@/components/cita/PageMark';
import { CitaAccountStatus } from '@/components/cita/CitaAccountStatus';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useCitas } from '@/hooks/use-citas';
import { agoLabel, dueLabel } from '@/lib/cita/format';
import { strengthDots } from '@/lib/cita/fsrs';
import { aggregatesFromCards } from '@/lib/cita/word-stats';

export default function CitaLibraryPage() {
  const { data, sentences, isReady } = useCitas();
  const detailed = usePreferences().viewMode === 'detailed';
  const words = useMemo(() => aggregatesFromCards(data.cards, sentences), [data.cards, sentences]);

  const counts = useMemo(() => {
    const c = { learned: 0, learning: 0, returning: 0 };
    for (const w of words) c[w.state]++;
    return c;
  }, [words]);

  const recent = useMemo(
    () =>
      [...words]
        .sort((a, b) => (b.lastReviewedAt ?? '').localeCompare(a.lastReviewedAt ?? ''))
        .slice(0, 30),
    [words],
  );

  return (
    <main className="flex min-h-[80vh] flex-col">
      <header className="flex items-center justify-between border-b border-cita-rule pb-3.5 text-[12px] tracking-[0.06em] text-cita-ink-3">
        <Link href="/cita" aria-label="palabra cita home">
          <PageMark size="sm" />
        </Link>
        <span>library</span>
        <CitaAccountStatus />
      </header>

      <div className="mx-auto w-full max-w-[640px] pt-6">
        <div className="flex items-baseline gap-4 pb-6">
          <div className="font-cita-serif text-[52px] leading-none">{words.length.toLocaleString()}</div>
          <div className="text-[13px] tracking-[0.04em] text-cita-ink-2">
            <span className="font-cita-serif text-[16px] italic text-cita-ink" lang="es">
              palabras
            </span>{' '}
            encountered
          </div>
        </div>

        {detailed && (
          <div className="grid grid-cols-3 gap-4 border-y border-cita-rule py-4">
            <Count n={counts.learned} label="learned" />
            <Count n={counts.learning} label="learning" />
            <Count n={counts.returning} label="returning" />
          </div>
        )}

        <div className="mt-6 text-[11px] tracking-[0.08em] text-cita-ink-3">{isReady ? 'recently reviewed' : 'loading'}</div>
        <div className="mt-2.5">
          {isReady && recent.length === 0 && (
            <p className="py-6 font-cita-serif text-[13px] italic text-cita-ink-3">
              No reviews yet. Begin a cita and your words will gather here.
            </p>
          )}
          {recent.map(w => (
            <Link
              key={w.lemma}
              href={`/cita/library/${encodeURIComponent(w.lemma)}`}
              className={
                detailed
                  ? 'grid grid-cols-[1.6fr_1fr_1fr_1fr] items-center gap-2 border-b border-cita-rule py-2.5 text-[14px] hover:bg-cita-paper-2'
                  : 'grid grid-cols-[2fr_1fr] items-center gap-2 border-b border-cita-rule py-2.5 text-[14px] hover:bg-cita-paper-2'
              }
            >
              <span>
                <span className="font-cita-serif" lang="es">
                  {w.lemma}
                </span>{' '}
                <span className="font-cita-serif text-[12px] italic text-cita-ink-3">{w.gloss}</span>
              </span>
              {detailed && <Dots filled={strengthDots(w.stability)} />}
              <span className="font-cita-serif text-[12px] italic text-cita-ink-3">{dueLabel(w.nextDue)}</span>
              {detailed && <span className="text-right text-[12px] text-cita-ink-3">{agoLabel(w.lastReviewedAt)}</span>}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

function Count({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <div className="font-cita-serif text-[26px]">{n}</div>
      <div className="mt-1 text-[12px] tracking-[0.04em] text-cita-ink-2">{label}</div>
    </div>
  );
}
