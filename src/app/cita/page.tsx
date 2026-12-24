'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useCitas } from '@/hooks/use-citas';
import { addTodayBonus, hasStarted, todayBonus } from '@/lib/cita/collection';
import { greetingFor, untilLabel } from '@/lib/cita/format';
import { BONUS_INCREMENT, buildQueue, localDayKey } from '@/lib/cita/queue';
import { activeCards, lemmaKey } from '@/lib/cita/word-stats';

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
    const before = new Set<string>();
    const todayKey = localDayKey();
    for (const c of data.cards) {
      const s = sentencesById.get(c.sentenceId);
      if (!s || !c.firstSeen) continue;
      met.add(lemmaKey(s.lemma));
      if (localDayKey(new Date(c.firstSeen)) !== todayKey) before.add(lemmaKey(s.lemma));
    }
    return { total: all.size, met: met.size, today: met.size - before.size };
  }, [sentences, sentencesById, data.cards]);

  const nextDue = useMemo(() => {
    const now = Date.now();
    const upcoming = [...activeCards(data.cards, sentences).values()].map(c => new Date(c.reviewState.due).getTime()).filter(t => t > now);
    return upcoming.length ? untilLabel(Math.min(...upcoming) - now) : null;
  }, [data.cards, sentences]);

  const allMet = stats.total > 0 && stats.met >= stats.total;
  const newCount = queue.filter(c => !c.firstSeen).length;
  const addMore = () => update(d => addTodayBonus(d, BONUS_INCREMENT));

  return (
    <main className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="min-h-[20px] font-cita-serif text-[14px] italic tracking-[0.06em] text-cita-ink-3" lang="es">
          {greeting}
        </p>
        {!isReady ? (
          <p className="mt-12 font-cita-serif text-[28px] text-cita-ink-3">…</p>
        ) : queue.length > 0 ? (
          <>
            <div className="mt-6 font-cita-serif text-[88px] leading-none">{queue.length}</div>
            <div className="mt-3 text-base text-cita-ink-2">
              {queue.length === 1 ? 'card' : 'cards'} to review{newCount > 0 ? `, ${newCount} new` : ''}
            </div>
            {!hasStarted(data) && (
              <p className="mt-5 max-w-[340px] text-base leading-relaxed text-cita-ink-2">
                Palabra cita is your Spanish flashcards: a sentence with one word missing, and you type the word. Words
                you save from songs show up here too.
              </p>
            )}
            <Link
              href="/cita/review"
              className="mt-8 inline-flex min-h-12 items-center rounded-xl bg-cita-accent px-9 text-base font-semibold text-cita-on-accent hover:opacity-90"
            >
              Start review
            </Link>
            {!allMet && <BonusButton onClick={addMore} />}
          </>
        ) : (
          <>
            <div className="mt-7 font-cita-serif text-[26px] italic leading-tight" lang="es">
              hasta tu próxima cita
            </div>
            <div className="mt-3 text-base text-cita-ink-2">
              {nextDue ? `Next review ${nextDue}` : 'Next review soon'}
            </div>
            {data.cards.some(c => c.firstSeen) && (
              <>
                <Link
                  href="/cita/review?extra=1"
                  className="mt-9 inline-flex min-h-11 items-center rounded-xl border border-cita-rule-2 px-6 text-[15px] font-semibold text-cita-ink hover:bg-cita-paper-2"
                >
                  Practice 5 cards
                </Link>
                <div className="mt-2 text-sm text-cita-ink-3">Extra practice, won&apos;t change your schedule</div>
              </>
            )}
            {!allMet && (
              <BonusButton onClick={addMore} />
            )}
          </>
        )}
      </div>

      <footer className="mt-12 text-sm text-cita-ink-3">
        <span>
          {isReady && stats.total > 0
            ? allMet
              ? `You have met all ${stats.total} words`
              : `${stats.met} of ${stats.total} words met${stats.today ? `, ${stats.today} today` : ''}`
            : ''}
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
      className="mt-4 min-h-11 px-3 text-[15px] text-cita-ink-2 underline-offset-4 hover:text-cita-ink hover:underline"
    >
      Add 5 new words today
    </button>
  );
}
