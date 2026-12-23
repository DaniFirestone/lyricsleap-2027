'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PageMark } from '@/components/cita/PageMark';
import { CitaAccountStatus } from '@/components/cita/CitaAccountStatus';
import { useCitas } from '@/hooks/use-citas';
import { addTodayBonus, hasStarted, todayBonus } from '@/lib/cita/collection';
import { greetingFor, untilLabel } from '@/lib/cita/format';
import { BONUS_INCREMENT, buildQueue, localDayKey } from '@/lib/cita/queue';
import { lemmaKey } from '@/lib/cita/word-stats';

export default function CitaHomePage() {
  const { data, sentences, sentencesById, isReady, update } = useCitas();
  const [greeting, setGreeting] = useState('');
  useEffect(() => setGreeting(greetingFor(new Date())), []);

  const bonus = todayBonus(data);
  const queue = useMemo(
    () => (isReady ? buildQueue(data.cards, sentences, { newPerDay: data.settings.newPerDay + bonus }) : []),
    [isReady, data.cards, data.settings.newPerDay, sentences, bonus],
  );

  const stats = useMemo(() => {
    const all = new Set(sentences.map(s => lemmaKey(s.lemma)));
    const met = new Set<string>();
    const today = new Set<string>();
    const todayKey = localDayKey();
    for (const c of data.cards) {
      const s = sentencesById.get(c.sentenceId);
      if (!s || !c.firstSeen) continue;
      met.add(lemmaKey(s.lemma));
      if (localDayKey(new Date(c.firstSeen)) === todayKey) today.add(lemmaKey(s.lemma));
    }
    return { total: all.size, met: met.size, today: today.size };
  }, [sentences, sentencesById, data.cards]);

  const nextDue = useMemo(() => {
    const now = Date.now();
    const upcoming = data.cards.map(c => new Date(c.reviewState.due).getTime()).filter(t => t > now);
    return upcoming.length ? untilLabel(Math.min(...upcoming) - now) : null;
  }, [data.cards]);

  const allMet = stats.total > 0 && stats.met >= stats.total;
  const newCount = queue.filter(c => !c.firstSeen).length;
  const addMore = () => update(d => addTodayBonus(d, BONUS_INCREMENT));

  return (
    <main className="flex min-h-[80vh] flex-col">
      <header className="flex items-center justify-between">
        <PageMark />
        <span className="flex items-center gap-5">
          <CitaAccountStatus />
          <Link href="/cita/library" className="text-[12px] tracking-[0.06em] text-cita-ink-2 hover:text-cita-ink">
            library
          </Link>
        </span>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="min-h-[20px] font-cita-serif text-[13px] italic tracking-[0.06em] text-cita-ink-3" lang="es">
          {greeting}
        </p>
        {!isReady ? (
          <p className="mt-12 font-cita-serif text-[28px] text-cita-ink-3">…</p>
        ) : queue.length > 0 ? (
          <>
            <div className="mt-6 font-cita-serif text-[88px] leading-none">{queue.length}</div>
            <div className="mt-2 text-[12px] tracking-[0.04em] text-cita-ink-2">
              citas due{newCount > 0 ? ` · ${newCount} new` : ''}
            </div>
            {!hasStarted(data) && (
              <p className="mt-5 max-w-[340px] text-[13px] leading-relaxed text-cita-ink-2">
                Palabra cita is your Spanish flashcards: a sentence with one word missing, and you type the word. Words
                you save from songs show up here too.
              </p>
            )}
            <Link
              href="/cita/review"
              className="mt-8 inline-block rounded-md bg-cita-ink px-7 py-2.5 text-[13px] text-cita-paper hover:opacity-90"
            >
              Begin
            </Link>
            {!allMet && <BonusButton onClick={addMore} />}
          </>
        ) : (
          <>
            <div className="mt-7 font-cita-serif text-[26px] italic leading-tight" lang="es">
              hasta tu próxima cita
            </div>
            <div className="mt-3 text-[12px] tracking-[0.04em] text-cita-ink-2">
              {nextDue ? `next review ${nextDue}` : 'next review soon'}
            </div>
            {data.cards.some(c => c.firstSeen) && (
              <>
                <Link
                  href="/cita/review?extra=1"
                  className="mt-9 inline-block rounded-md border border-cita-rule px-6 py-2 font-cita-serif text-[13px] italic text-cita-ink-2 hover:border-cita-rule-2 hover:text-cita-ink"
                  lang="es"
                >
                  una cita más
                </Link>
                <div className="mt-3 text-[11px] tracking-[0.04em] text-cita-ink-3">optional · won&apos;t affect scheduling</div>
              </>
            )}
            {!allMet && (
              <>
                <BonusButton onClick={addMore} />
                <div className="mt-1 text-[11px] tracking-[0.04em] text-cita-ink-3">introduce 5 new words today</div>
              </>
            )}
          </>
        )}
      </div>

      <footer className="mt-12 flex items-center justify-between pb-2 text-[11px] tracking-[0.04em] text-cita-ink-3">
        <span>
          {isReady && stats.total > 0
            ? allMet
              ? `all ${stats.total} words encountered`
              : `${stats.met} of ${stats.total} encountered${stats.today ? ` · +${stats.today} today` : ''}`
            : ''}
        </span>
        <span className="flex gap-4">
          <Link href="/" className="hover:text-cita-ink">
            lyricsleap
          </Link>
          <Link href="/cita/settings" className="hover:text-cita-ink">
            settings
          </Link>
        </span>
      </footer>
    </main>
  );
}

function BonusButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-6 font-cita-serif text-[12px] italic text-cita-ink-3 underline-offset-4 hover:text-cita-ink hover:underline"
      lang="es"
    >
      cinco palabras más
    </button>
  );
}
