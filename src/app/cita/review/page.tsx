'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageMark } from '@/components/cita/PageMark';
import { RatingRow, ratingFromKey } from '@/components/cita/RatingRow';
import { SentenceCard, type SentenceCardHandle } from '@/components/cita/SentenceCard';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useCitas } from '@/hooks/use-citas';
import { dropCard, putCard, recordReview, todayBonus } from '@/lib/cita/collection';
import { evaluate, type EvaluateResult } from '@/lib/cita/evaluate';
import { filledSentence } from '@/lib/cita/format';
import { computeNextReview } from '@/lib/cita/fsrs';
import { buildExtraPracticeQueue, buildQueue, buildSongQueue } from '@/lib/cita/queue';
import { distractorsFor } from '@/lib/cita/song-cita';
import type { CitaSettings, LastAttempt, Rating, Sentence, UserCard } from '@/lib/cita/types';
import { cn } from '@/lib/utils';

type Mode = 'review' | 'extra' | 'song';

export default function CitaReviewPage() {
  return (
    <Suspense fallback={<Chrome left={0} newLeft={0} />}>
      <ReviewSession />
    </Suspense>
  );
}

interface Undo {
  /** The card as it was before the rating, or null if it was new. */
  before: UserCard | null;
  card: UserCard;
  queue: UserCard[];
  wasNew: boolean;
}

function ReviewSession() {
  const params = useSearchParams();
  const songParam = params.get('song');
  const mode: Mode = params.get('extra') ? 'extra' : songParam ? 'song' : 'review';
  const { data, sentences, sentencesById, isReady, update } = useCitas();
  const { viewMode } = usePreferences();

  const [queue, setQueue] = useState<UserCard[] | null>(null);
  const [reviewed, setReviewed] = useState(0);
  const [newSeen, setNewSeen] = useState(0);
  const [undo, setUndo] = useState<Undo | null>(null);

  // Build the queue once, when device data and the starter set are ready.
  useEffect(() => {
    if (!isReady || queue) return;
    setQueue(
      mode === 'extra'
        ? buildExtraPracticeQueue(data.cards, sentences, 5)
        : mode === 'song'
          ? buildSongQueue(data.cards, sentences, songParam!)
          : buildQueue(data.cards, sentences, { newPerDay: data.settings.newPerDay + todayBonus(data) }),
    );
  }, [isReady, queue, mode, songParam, data, sentences]);

  const card = queue?.[0] ?? null;
  const sentence = card ? sentencesById.get(card.sentenceId) ?? null : null;

  const onRated = useCallback(
    (rating: Rating, attempt: LastAttempt) => {
      if (!card || !queue) return;
      setReviewed(n => n + 1);
      if (mode === 'extra') {
        // Practice doesn't count: nothing is saved.
        setQueue(queue.slice(1));
        return;
      }
      const wasNew = !card.firstSeen;
      if (wasNew) setNewSeen(n => n + 1);
      const reviewState = computeNextReview(card.reviewState, rating);
      const updated: UserCard = { ...card, reviewState, lastAttempt: attempt, firstSeen: card.firstSeen ?? attempt.ratedAt };
      const before = data.cards.find(c => c.sentenceId === card.sentenceId) ?? null;
      update(d => recordReview(d, card, reviewState, attempt));
      setUndo({ before, card, queue, wasNew });

      const rest = queue.slice(1);
      if (rating === 'again') {
        // Forgotten cards come back a few cards later in this session.
        const at = Math.min(3, rest.length);
        setQueue([...rest.slice(0, at), updated, ...rest.slice(at)]);
      } else {
        setQueue(rest);
      }
    },
    [card, queue, mode, data.cards, update],
  );

  const onUndo = useCallback(() => {
    if (!undo) return;
    update(d => (undo.before ? putCard(d, undo.before) : dropCard(d, undo.card.sentenceId)));
    setQueue(undo.queue);
    setReviewed(n => Math.max(0, n - 1));
    if (undo.wasNew) setNewSeen(n => Math.max(0, n - 1));
    setUndo(null);
  }, [undo, update]);

  if (!queue) return <Chrome left={0} newLeft={0} />;

  if (!sentence || !card) {
    return <Done count={reviewed} newCount={newSeen} mode={mode} onUndo={undo ? onUndo : undefined} />;
  }

  return (
    <Chrome left={queue.length} newLeft={mode === 'extra' ? 0 : queue.filter(c => !c.firstSeen).length}>
      <Turn
        key={`${sentence.id}-${reviewed}`}
        sentence={sentence}
        distractors={distractorsFor(sentence, sentences)}
        firstEncounter={!card.firstSeen}
        settings={data.settings}
        detailed={viewMode === 'detailed'}
        onRated={onRated}
        onUndo={undo ? onUndo : undefined}
      />
    </Chrome>
  );
}

function Chrome({ left, newLeft, children }: { left: number; newLeft: number; children?: React.ReactNode }) {
  return (
    <main className="flex min-h-[80vh] flex-col">
      <header className="flex items-center justify-between border-b border-cita-rule pb-3.5 text-[12px] tracking-[0.06em] text-cita-ink-3">
        <PageMark size="sm" />
        <span>
          {left} left{newLeft > 0 ? ` · ${newLeft} new` : ''}
        </span>
        <Link href="/cita" aria-label="Close" className="text-[18px] leading-none opacity-50 hover:opacity-100">
          ×
        </Link>
      </header>
      <div className="flex flex-1 items-center justify-center py-8">
        <div className="w-full max-w-[540px]">{children}</div>
      </div>
    </main>
  );
}

const SPEECH_LANG: Record<string, string> = {
  Spanish: 'es-ES',
  French: 'fr-FR',
  Portuguese: 'pt-BR',
  Italian: 'it-IT',
  German: 'de-DE',
  English: 'en-US',
};

function speechLangFor(s: Sentence): string {
  return (s.source.kind === 'song' && s.source.language && SPEECH_LANG[s.source.language]) || 'es-ES';
}

function speak(text: string, lang: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const prefix = lang.slice(0, 2);
  const voice = window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith(prefix));
  if (voice) u.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function Turn({
  sentence,
  distractors,
  firstEncounter,
  settings,
  detailed,
  onRated,
  onUndo,
}: {
  sentence: Sentence;
  distractors: string[];
  firstEncounter: boolean;
  settings: CitaSettings;
  detailed: boolean;
  onRated: (rating: Rating, attempt: LastAttempt) => void;
  onUndo?: () => void;
}) {
  const cardRef = useRef<SentenceCardHandle>(null);
  const [value, setValue] = useState('');
  const [phase, setPhase] = useState<'input' | 'reveal'>('input');
  const [result, setResult] = useState<EvaluateResult | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showTranslation, setShowTranslation] = useState(false);
  const [showOptions, setShowOptions] = useState(false);

  const playAudio = useCallback(() => speak(filledSentence(sentence), speechLangFor(sentence)), [sentence]);

  const check = useCallback(
    (answer: string) => {
      setValue(answer);
      setResult(evaluate(answer, sentence, { strictness: settings.inputStrictness }));
      setPhase('reveal');
      if (settings.audioMode === 'auto') speak(filledSentence(sentence), speechLangFor(sentence));
    },
    [sentence, settings],
  );

  // Hints keep focus in the hidden input, so typing carries on after a click.
  const translate = useCallback(() => {
    setShowTranslation(true);
    setHintsUsed(n => Math.max(n, 1));
    cardRef.current?.focus();
  }, []);
  const options = useCallback(() => {
    setShowTranslation(true);
    setShowOptions(true);
    setHintsUsed(2);
    cardRef.current?.focus();
  }, []);

  const rate = useCallback(
    (rating: Rating) => {
      if (!result) return;
      onRated(rating, {
        rating,
        isCorrect: result.isCorrect,
        userAnswer: value,
        category: result.category,
        ratedAt: new Date().toISOString(),
      });
    },
    [onRated, result, value],
  );

  // Keyboard: Enter checks (in the card); 1–4 rate after the reveal. No letter
  // shortcuts while typing, since any letter can start an answer (hay, oír).
  useEffect(() => {
    if (phase !== 'reveal' || !result) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || !result) return;
      const r = ratingFromKey(e.key, result.isCorrect, hintsUsed);
      if (r) {
        e.preventDefault();
        rate(r);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, result, hintsUsed, rate]);

  const choices = useMemo(
    () => [sentence.answer, ...distractors].sort((a, b) => a.localeCompare(b, 'es')),
    [sentence.answer, distractors],
  );

  return (
    <div className="flex min-h-[420px] flex-col">
      <SentenceCard
        ref={cardRef}
        sentence={sentence}
        phase={phase}
        reveal={result ? { isCorrect: result.isCorrect, category: result.category, userAnswer: value } : undefined}
        value={value}
        onChange={setValue}
        onSubmit={() => check(value)}
        onPlayAudio={playAudio}
      />

      {phase === 'input' && firstEncounter && (
        <div className="mt-3 flex items-center gap-2">
          <span className="inline-block h-px w-6 bg-cita-rule-2" aria-hidden="true" />
          <span className="rounded-full border border-cita-rule-2 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-cita-ink-2">
            new
          </span>
          <span className="font-cita-serif text-[12px] italic tracking-[0.04em] text-cita-ink-2">first time you&apos;ve seen this word</span>
        </div>
      )}

      {(showTranslation || phase === 'reveal') && (
        <div className="mt-4 font-cita-serif text-[13px] italic leading-relaxed text-cita-ink-3">
          {sentence.translation ? (
            <>
              <span className="mr-1.5 not-italic tracking-[0.08em]">translation</span>
              {sentence.translation}
            </>
          ) : (
            // Song lines analyzed before saving have a translation; others fall back to the word's meaning.
            <>
              <span className="mr-1.5 not-italic tracking-[0.08em]">meaning</span>
              {sentence.gloss}
            </>
          )}
        </div>
      )}

      {showOptions && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] tracking-[0.08em] text-cita-ink-3">options</span>
          {choices.map(opt => {
            const isAnswer = opt === sentence.answer;
            const picked = phase === 'reveal' && opt === value;
            const cls = cn(
              'rounded-md border px-3.5 py-1.5 font-cita-serif text-[15px] transition-colors',
              phase === 'input' && 'border-cita-rule hover:border-cita-rule-2',
              phase === 'reveal' && isAnswer && 'border-cita-success-border bg-cita-success-bg text-cita-success',
              phase === 'reveal' && !isAnswer && picked && 'border-cita-error-border bg-cita-error-bg text-cita-error line-through',
              phase === 'reveal' && !isAnswer && !picked && 'border-cita-rule text-cita-ink-3 opacity-60',
            );
            return phase === 'input' ? (
              <button key={opt} type="button" lang="es" className={cls} onClick={() => check(opt)}>
                {opt}
              </button>
            ) : (
              <span key={opt} lang="es" className={cls}>
                {isAnswer && <span aria-hidden="true" className="mr-1">✓</span>}
                {opt}
              </span>
            );
          })}
        </div>
      )}

      {phase === 'input' && (
        <>
          <div className="mt-4 flex gap-2">
            {!showTranslation && <Hint onClick={translate}>Translate</Hint>}
            {!showOptions && distractors.length > 0 && <Hint onClick={options}>Show options</Hint>}
          </div>
          <div className="mt-auto flex items-center justify-between pt-6 text-[11px] tracking-[0.06em] text-cita-ink-3">
            {onUndo ? (
              <button type="button" onClick={onUndo} className="hover:text-cita-ink">
                undo last rating
              </button>
            ) : (
              <span />
            )}
            <span>type the missing word</span>
            <span className="w-[92px]" />
          </div>
        </>
      )}

      {phase === 'reveal' && result && (
        <>
          {result.shortNote && (
            <div
              className={cn(
                'mt-3 self-start font-cita-serif text-[12px] italic leading-snug',
                result.isCorrect
                  ? 'rounded-md border border-cita-info-border bg-cita-info-bg px-2 py-1 text-cita-info'
                  : 'text-cita-error',
              )}
            >
              {result.shortNote}
            </div>
          )}
          {detailed && sentence.pos && (
            <div className="mt-3 text-[11px] tracking-[0.08em] text-cita-ink-3">
              <span className="font-cita-serif italic" lang="es">
                {sentence.lemma}
              </span>{' '}
              · {sentence.gloss} · {sentence.pos}
            </div>
          )}
          {sentence.source.kind === 'song' && (
            <div className="mt-2 font-cita-serif text-[12px] italic text-cita-ink-3">
              from {sentence.source.title}
              {sentence.source.artist ? ` · ${sentence.source.artist}` : ''}
              {sentence.source.slug && (
                <>
                  {' · '}
                  <Link
                    href={`/?song=${encodeURIComponent(sentence.source.slug)}&line=${sentence.source.lineIndex}`}
                    className="not-italic underline-offset-4 hover:text-cita-ink hover:underline"
                  >
                    see it in the song
                  </Link>
                </>
              )}
            </div>
          )}
          <RatingRow className="mt-8" isCorrect={result.isCorrect} hintsUsed={hintsUsed} onRate={rate} />
          {detailed && (
            <div className="mt-3 hidden text-center text-[11px] tracking-[0.06em] text-cita-ink-3 md:block">
              <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> rate
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Hint({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md border border-cita-rule px-2.5 py-1 text-[11px] tracking-[0.02em] text-cita-ink-2 hover:border-cita-rule-2"
    >
      {children}
    </button>
  );
}

function Done({ count, newCount, mode, onUndo }: { count: number; newCount: number; mode: Mode; onUndo?: () => void }) {
  const sub =
    mode === 'extra'
      ? "practice doesn't count toward scheduling"
      : count === 0
        ? 'nothing due right now'
        : newCount > 0
          ? `${count} reviewed · ${newCount} new word${newCount === 1 ? '' : 's'} today`
          : `${count} today · see you tomorrow`;
  return (
    <main className="flex min-h-[80vh] flex-col">
      <header className="pb-3.5">
        <PageMark size="sm" />
      </header>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="font-cita-serif text-[28px] italic leading-tight" lang="es">
          {mode === 'extra' ? 'cita extra cumplida' : count === 0 ? 'hasta tu próxima cita' : 'cita cumplida'}
        </div>
        <div className="mt-4 text-[13px] tracking-[0.04em] text-cita-ink-3">{sub}</div>
        <div className="mt-10 flex gap-6 text-[12px] tracking-[0.04em] text-cita-ink-3">
          {onUndo && (
            <button type="button" onClick={onUndo} className="underline-offset-4 hover:text-cita-ink hover:underline">
              undo last rating
            </button>
          )}
          <Link href="/cita" className="underline-offset-4 hover:text-cita-ink hover:underline">
            home
          </Link>
        </div>
      </div>
    </main>
  );
}
