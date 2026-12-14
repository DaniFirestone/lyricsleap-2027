'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { Dots } from '@/components/cita/Dots';
import { PageMark } from '@/components/cita/PageMark';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useCitas } from '@/hooks/use-citas';
import { agoLabel, dueLabel, filledSentence } from '@/lib/cita/format';
import { strengthDots } from '@/lib/cita/fsrs';
import { aggregatesFromCards, lemmaKey, recallRate } from '@/lib/cita/word-stats';
import { cn } from '@/lib/utils';

/** A word's biography: what it means, how it's going, and every sentence it lives in. */
export default function CitaWordPage() {
  const params = useParams<{ lemma: string }>();
  const raw = params?.lemma ? decodeURIComponent(params.lemma) : '';
  const key = lemmaKey(raw);
  const { data, sentences, isReady } = useCitas();
  const detailed = usePreferences().viewMode === 'detailed';

  const agg = useMemo(
    () => aggregatesFromCards(data.cards, sentences).find(a => lemmaKey(a.lemma) === key),
    [data.cards, sentences, key],
  );
  const rows = useMemo(() => {
    const cards = new Map(data.cards.map(c => [c.sentenceId, c]));
    return sentences
      .filter(s => lemmaKey(s.lemma) === key)
      .map(s => ({ s, c: cards.get(s.id) }))
      .sort((a, b) => {
        const seen = Number(!!b.c?.firstSeen) - Number(!!a.c?.firstSeen);
        return seen || (b.c?.lastAttempt?.ratedAt ?? '').localeCompare(a.c?.lastAttempt?.ratedAt ?? '') || a.s.id.localeCompare(b.s.id);
      });
  }, [data.cards, sentences, key]);

  const head = rows[0]?.s;

  return (
    <main className="flex min-h-[80vh] flex-col">
      <header className="flex items-center justify-between border-b border-cita-rule pb-3.5 text-[12px] tracking-[0.06em] text-cita-ink-3">
        <Link href="/cita" aria-label="palabra cita home">
          <PageMark size="sm" />
        </Link>
        <span>
          <Link href="/cita/library" className="hover:text-cita-ink">
            library
          </Link>{' '}
          / <span className="text-cita-ink-2">{raw}</span>
        </span>
        <span className="w-6" />
      </header>

      {isReady && !head ? (
        <p className="mx-auto mt-12 max-w-[540px] font-cita-serif text-[13px] italic text-cita-ink-3">
          No sentences for &ldquo;{raw}&rdquo; yet.
        </p>
      ) : (
        head && (
          <div className="mx-auto w-full max-w-[640px] pt-6">
            <div className="border-b border-cita-rule pb-5">
              <div className="font-cita-serif text-[42px] leading-none" lang="es">
                {head.lemma}
              </div>
              <div className="mt-2 font-cita-serif text-[16px] italic text-cita-ink-2">{head.gloss}</div>
              {detailed && head.pos && <div className="mt-1.5 text-[11px] tracking-[0.08em] text-cita-ink-3">{head.pos}</div>}
              <div className="mt-4 flex items-center gap-3 text-[11px] tracking-[0.06em] text-cita-ink-3">
                {detailed && <Dots filled={agg ? strengthDots(agg.stability) : 0} size={8} />}
                <span>{agg ? `${agg.state} · ${dueLabel(agg.nextDue)}` : 'not met yet'}</span>
              </div>
            </div>

            {detailed && (
              <div className="flex flex-wrap gap-7 border-b border-cita-rule py-4">
                <Stat n={agg ? agoLabel(agg.firstSeen) : '—'} label="first seen" />
                <Stat n={String(agg?.reviewsTotal ?? 0)} label="reviews" />
                <Stat n={agg ? `${recallRate(agg)}%` : '—'} label="recalled" />
                <Stat n={String(rows.length)} label="sentences" />
              </div>
            )}

            <div className="mt-5 text-[11px] tracking-[0.08em] text-cita-ink-3">sentences</div>
            <div className="mt-2">
              {rows.map(({ s, c }) => (
                <div key={s.id} className={cn('border-b border-cita-rule py-3', !c?.firstSeen && 'opacity-40')}>
                  <div className="font-cita-serif text-[15px] leading-snug" lang="es">
                    {c?.firstSeen ? filledSentence(s) : s.text.replace('[____]', '·····')}
                  </div>
                  <div className="mt-1.5 text-[11px] tracking-[0.04em] text-cita-ink-3">
                    {s.source.kind === 'song' ? `from ${s.source.title} · ` : ''}
                    {c?.lastAttempt
                      ? `${c.lastAttempt.rating === 'again' ? 'forgot' : c.lastAttempt.rating} · ${agoLabel(c.lastAttempt.ratedAt)} · ${dueLabel(c.reviewState.due)}`
                      : 'not met yet'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      )}
    </main>
  );
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <div>
      <div className="font-cita-serif text-[22px] leading-tight">{n}</div>
      <div className="mt-0.5 text-[11px] tracking-[0.06em] text-cita-ink-3">{label}</div>
    </div>
  );
}
