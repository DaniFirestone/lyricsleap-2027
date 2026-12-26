'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Volume2, X } from 'lucide-react';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageMark } from '@/components/cita/PageMark';
import { RatingRow, ratingFromKey } from '@/components/cita/RatingRow';
import { StepMark } from '@/components/cita/StepMark';
import { SentenceCard, type SentenceCardHandle } from '@/components/cita/SentenceCard';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useCitas } from '@/hooks/use-citas';
import { dropCard, putCard, recordReview, todayBonus } from '@/lib/cita/collection';
import { evaluate, type EvaluateResult } from '@/lib/cita/evaluate';
import { filledSentence, intervalLabel, meaningCue } from '@/lib/cita/format';
import { computeNextReview, suggestedRating, wordStep, type WordStep } from '@/lib/cita/fsrs';
import { buildExtraPracticeQueue, buildQueue, buildSongQueue } from '@/lib/cita/queue';
import { distractorsFor } from '@/lib/cita/song-cita';
import type { CitaSettings, LastAttempt, Rating, ReviewState, Sentence, UserCard } from '@/lib/cita/types';
import { cn } from '@/lib/utils';

type Mode = 'review' | 'extra' | 'song';

export default function CitaReviewPage() {
  return (
    <Suspense fallback={<Chrome />}>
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
      const reviewState = computeNextReview(card.reviewState, rating, new Date(attempt.ratedAt));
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

  if (!queue) return <Chrome />;

  if (!sentence || !card) {
    return <Done count={reviewed} newCount={newSeen} mode={mode} onUndo={undo ? onUndo : undefined} />;
  }

  return (
    <Chrome left={queue.length} done={reviewed}>
      <Turn
        key={`${sentence.id}-${reviewed}`}
        sentence={sentence}
        distractors={distractorsFor(sentence, sentences)}
        step={wordStep(card.reviewState)}
        reviewState={mode === 'extra' ? null : card.reviewState}
        settings={data.settings}
        detailed={viewMode === 'detailed'}
        onRated={onRated}
        onUndo={undo ? onUndo : undefined}
      />
    </Chrome>
  );
}

/** Close, how far along, and how many are left; the card starts near the top so the phone keyboard never covers it. */
function Chrome({ left, done = 0, children }: { left?: number; done?: number; children?: React.ReactNode }) {
  const total = (left ?? 0) + done;
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <main className="flex flex-1 flex-col">
      <header className="flex items-center gap-3 text-sm text-cita-ink-2">
        <Link
          href="/cita"
          aria-label="Close"
          className="-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-cita-paper-2 hover:text-cita-ink"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-cita-rule"
          role="progressbar"
          aria-label="Review progress"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-cita-link transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
        <span className="min-w-12 text-right tabular-nums">{left !== undefined ? `${left} left` : ''}</span>
      </header>
      <div className="mx-auto w-full max-w-[600px] flex-1 pb-6 pt-6 md:pt-14">{children}</div>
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

const MAIN_BUTTON =
  'inline-flex min-h-12 items-center justify-center rounded-xl bg-cita-accent text-base font-semibold text-cita-on-accent transition-opacity hover:opacity-90 disabled:opacity-40';

function Turn({
  sentence,
  distractors,
  step,
  reviewState,
  settings,
  detailed,
  onRated,
  onUndo,
}: {
  sentence: Sentence;
  distractors: string[];
  /** How hard to ask: new shows choices, strong hides the meaning. */
  step: WordStep;
  /** The card's schedule, to show when it comes back; null in practice, which saves nothing. */
  reviewState: ReviewState | null;
  settings: CitaSettings;
  detailed: boolean;
  onRated: (rating: Rating, attempt: LastAttempt) => void;
  onUndo?: () => void;
}) {
  const cardRef = useRef<SentenceCardHandle>(null);
  const [value, setValue] = useState('');
  const [phase, setPhase] = useState<'input' | 'reveal'>('input');
  const [result, setResult] = useState<EvaluateResult | null>(null);
  /** When the answer was checked. Ratings count from here, so the times on the buttons are the ones saved. */
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showTranslation, setShowTranslation] = useState(false);
  const choicesFirst = step === 'new' && distractors.length > 0;
  const [showOptions, setShowOptions] = useState(choicesFirst);
  const cue = meaningCue(sentence);
  const [showCue, setShowCue] = useState(step !== 'strong');

  const playAudio = useCallback(() => speak(filledSentence(sentence), speechLangFor(sentence)), [sentence]);

  const check = useCallback(
    (answer: string, picked = false) => {
      setValue(answer);
      setResult(evaluate(answer, sentence, { strictness: settings.inputStrictness, picked }));
      setCheckedAt(new Date());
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
  const meaning = useCallback(() => {
    setShowCue(true);
    setHintsUsed(n => Math.max(n, 1));
    cardRef.current?.focus();
  }, []);
  // Picking a choice on a new word counts as recognizing it, like one hint.
  const pick = (answer: string) => {
    if (choicesFirst) setHintsUsed(n => Math.max(n, 1));
    check(answer, true);
  };
  const options = useCallback(() => {
    setShowCue(true);
    setShowTranslation(true);
    setShowOptions(true);
    setHintsUsed(2);
    cardRef.current?.focus();
  }, []);

  const rate = useCallback(
    (rating: Rating) => {
      if (!result || !checkedAt) return;
      onRated(rating, {
        rating,
        // "I was right" turns a miss into a pass.
        isCorrect: rating !== 'again',
        userAnswer: value,
        category: result.category,
        ratedAt: checkedAt.toISOString(),
      });
    },
    [onRated, result, checkedAt, value],
  );

  const whenBack = (rating: Rating): string | null => {
    if (!reviewState || !checkedAt || rating === 'again') return null;
    return intervalLabel(computeNextReview(reviewState, rating, checkedAt).due, checkedAt.getTime());
  };

  // Keyboard: Enter checks (in the card), then takes the main button; 1–3 rate
  // after the reveal. No letter shortcuts while typing, since any letter can
  // start an answer (hay, oír).
  useEffect(() => {
    if (phase !== 'reveal' || !result) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || !result) return;
      // Enter on a focused button or link presses that one.
      if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('button, a')) return;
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

  const answered = value.trim().length > 0;

  return (
    <div>
      {/* One line of the same height in both phases, so the sentence doesn't jump. */}
      <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
        <p className="text-base font-semibold" aria-live="polite">
          {phase === 'reveal' && result ? (
            <span className={result.isCorrect ? 'text-cita-success' : answered ? 'text-cita-error' : 'text-cita-ink-2'}>
              {result.isCorrect ? 'Correct' : answered ? 'Not quite' : 'Here it is'}
              <span className="sr-only">. The answer is {sentence.answer}.</span>
            </span>
          ) : (
            <span className="text-cita-ink-2">{choicesFirst ? 'Pick the missing word' : 'Type the missing word'}</span>
          )}
        </p>
        <StepMark step={step} />
      </div>

      <SentenceCard
        ref={cardRef}
        sentence={sentence}
        phase={phase}
        reveal={result ? { isCorrect: result.isCorrect, category: result.category, userAnswer: value } : undefined}
        value={value}
        onChange={setValue}
        onSubmit={() => check(value)}
        choicesFirst={choicesFirst}
      >
        {cue && showCue && (
          <p className="mt-3 text-lg leading-snug text-cita-ink-2">
            Means: <span className="text-cita-ink">{cue}</span>
          </p>
        )}
        {showTranslation && sentence.translation && (
          <p className="mt-2 text-base leading-relaxed text-cita-ink-2">{sentence.translation}</p>
        )}
      </SentenceCard>

      {phase === 'input' && showOptions && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          {choices.map(opt => (
            <button
              key={opt}
              type="button"
              lang="es"
              className="min-h-12 rounded-xl border border-cita-rule-2 px-3 font-cita-serif text-[19px] text-cita-ink transition-colors hover:bg-cita-paper-2"
              onClick={() => pick(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
      )}

      {phase === 'input' && (
        <>
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => check('')}
              className="min-h-12 flex-1 rounded-xl border border-cita-rule-2 text-base text-cita-ink transition-colors hover:bg-cita-paper-2"
            >
              I don&apos;t know
            </button>
            {(!choicesFirst || answered) && (
              <button type="button" onClick={() => check(value)} disabled={!answered} className={cn(MAIN_BUTTON, 'flex-1')}>
                Check
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-6">
            {cue && !showCue && <TextButton onClick={meaning}>Show the meaning</TextButton>}
            {!showTranslation && (showCue || !cue) && sentence.translation && <TextButton onClick={translate}>Translate the line</TextButton>}
            {!showOptions && distractors.length > 0 && <TextButton onClick={options}>Show choices</TextButton>}
            {onUndo && (
              <span className="ml-auto">
                <TextButton onClick={onUndo}>Undo last</TextButton>
              </span>
            )}
          </div>
        </>
      )}

      {phase === 'reveal' && result && (
        <>
          {result.shortNote && <p className="mt-3 text-base text-cita-info">{result.shortNote}</p>}
          <div className="mt-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              {sentence.gloss && (
                <p className="text-lg leading-snug text-cita-ink">
                  <span className="font-cita-serif text-xl" lang="es">
                    {sentence.lemma}
                  </span>{' '}
                  · {sentence.gloss}
                  {detailed && sentence.pos && <span className="text-sm text-cita-ink-3"> · {sentence.pos}</span>}
                </p>
              )}
              {sentence.translation && (
                <p className="mt-2 text-base leading-relaxed text-cita-ink-2">{sentence.translation}</p>
              )}
            </div>
            <button
              type="button"
              onClick={playAudio}
              aria-label="Listen to the line"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cita-rule-2 text-cita-ink transition-colors hover:bg-cita-paper-2"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {sentence.source.kind === 'song' && (
            <p className="mt-2 text-sm text-cita-ink-3">
              From {sentence.source.title}
              {sentence.source.artist ? ` by ${sentence.source.artist}` : ''}
              {sentence.source.slug && (
                <>
                  {' · '}
                  <Link
                    href={`/?song=${encodeURIComponent(sentence.source.slug)}&line=${sentence.source.lineIndex}`}
                    className="underline underline-offset-4 hover:text-cita-ink"
                  >
                    See it in the song
                  </Link>
                </>
              )}
            </p>
          )}
          <RatingRow className="mt-7" isCorrect={result.isCorrect} hintsUsed={hintsUsed} whenBack={whenBack} onRate={rate} />
          {!result.isCorrect && answered && (
            <div className="mt-1 text-center">
              <TextButton onClick={() => rate(suggestedRating(true, hintsUsed))}>My answer was right</TextButton>
            </div>
          )}
          {detailed && (
            <p className="mt-3 hidden text-center text-[13px] text-cita-ink-3 md:block">
              <kbd>Enter</kbd> next{result.isCorrect && hintsUsed < 2 && <> · <kbd>1</kbd>–<kbd>{hintsUsed ? 2 : 3}</kbd> rate</>}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function TextButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 text-[15px] text-cita-ink-2 underline decoration-cita-rule-2 underline-offset-4 hover:text-cita-ink"
    >
      {children}
    </button>
  );
}

function Done({ count, newCount, mode, onUndo }: { count: number; newCount: number; mode: Mode; onUndo?: () => void }) {
  const sub =
    mode === 'extra'
      ? "Practice doesn't change when words come back."
      : count === 0
        ? 'Nothing to review right now.'
        : newCount > 0
          ? `${count} reviewed, ${newCount} new. See you tomorrow.`
          : `${count} reviewed. See you tomorrow.`;
  return (
    <main className="flex flex-1 flex-col">
      <header className="pb-3.5">
        <PageMark size="sm" />
      </header>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="font-cita-serif text-[28px] italic leading-tight" lang="es">
          {mode === 'extra' ? 'cita extra cumplida' : count === 0 ? 'hasta tu próxima cita' : 'cita cumplida'}
        </div>
        <div className="mt-4 text-base text-cita-ink-2">{sub}</div>
        <div className="mt-8 flex flex-col items-center gap-2">
          {onUndo && (
            <button type="button" onClick={onUndo} className="order-last min-h-11 px-3 text-sm text-cita-ink-2 underline-offset-4 hover:text-cita-ink hover:underline">
              Undo last answer
            </button>
          )}
          <Link href="/cita" className={cn(MAIN_BUTTON, 'px-8')}>
            Done
          </Link>
        </div>
      </div>
    </main>
  );
}
