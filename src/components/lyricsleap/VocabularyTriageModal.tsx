"use client";

import { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from '@/components/ui/skeleton';
import { getLineWordDetails } from '@/app/actions';
import type { WordDetails, ExplanationItem } from '@/types/lyricsleap';
import { getWordDetailChain } from '@/lib/grammar-labels';
import { cn, eqIgnoreCase } from '@/lib/utils';

/** The lyric line a word comes from, split around it, with the line's translation when it's ready. */
export interface TriageContext {
  before: string;
  match: string;
  after: string;
  translation: string | null;
}

interface VocabularyTriageModalProps {
  isOpen: boolean;
  onClose: () => void;
  vocabulary: string[] | null;
  vocabularyDetails: WordDetails[] | null;
  /** Slang/idiom notes from the song analysis, by lowercase term; shown instead of a translation. */
  notes?: Map<string, ExplanationItem>;
  /** The line a word comes from, or null when it isn't in one. */
  contextFor: (word: string) => TriageContext | null;
  onCreateFlashcards: (unknownWords: string[]) => void;
  isLoading: boolean;
  language: string;
  originalText: string;
}

const BUTTON = 'inline-flex min-h-12 flex-1 items-center justify-center whitespace-nowrap rounded-xl px-2 text-base transition-colors';
const OUTLINE_BUTTON = cn(BUTTON, 'border border-cita-rule-2 text-cita-ink hover:bg-cita-paper-2');
const MAIN_BUTTON = cn(BUTTON, 'bg-cita-accent font-semibold text-cita-on-accent transition-opacity hover:opacity-90');
const TEXT_BUTTON =
  'min-h-11 text-[15px] text-cita-ink-2 underline decoration-cita-rule-2 underline-offset-4 hover:text-cita-ink';

/**
 * "Build my deck": one word at a time, know it or not, on the same cream sheet
 * and with the same buttons as a palabra cita review. The words not known
 * become flashcards, after a last look at the list.
 */
export function VocabularyTriageModal({
  isOpen,
  onClose,
  vocabulary,
  vocabularyDetails,
  notes,
  contextFor,
  onCreateFlashcards,
  isLoading,
  language,
  originalText,
}: VocabularyTriageModalProps) {
  /** One answer per word sorted so far, in order; undo drops the last. */
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  /** Words looked up one by one, when the vocabulary list came without them. Null means the lookup failed. */
  const [fetched, setFetched] = useState<Record<string, WordDetails | null>>({});
  const [confirmLeave, setConfirmLeave] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAnswers([]);
    setFinished(false);
    setShowMeaning(false);
    setFetched({});
    setConfirmLeave(false);
  }, [isOpen]);

  const words = vocabulary ?? [];
  const index = answers.length;
  const done = finished || (words.length > 0 && index >= words.length);
  const unknown = words.filter((_, i) => answers[i] === false);
  const word = words[index];

  // The buttons that had focus are gone on the last screen, so Enter carries on from its main one.
  useEffect(() => {
    if (done) addRef.current?.focus();
  }, [done]);

  const noteFor = (w: string) => notes?.get(w.toLowerCase());
  const detailsFor = (w: string) => vocabularyDetails?.find(d => eqIgnoreCase(d.word, w)) ?? fetched[w];

  const answer = (known: boolean) => {
    setAnswers(prev => [...prev, known]);
    setShowMeaning(false);
  };

  const undo = () => {
    setAnswers(prev => prev.slice(0, -1));
    setShowMeaning(false);
  };

  const revealMeaning = async () => {
    setShowMeaning(true);
    if (noteFor(word) || detailsFor(word)) return;
    const result = await getLineWordDetails({ terms: [word], language, context: originalText });
    setFetched(prev => ({ ...prev, [word]: 'error' in result ? null : result.details?.[0] ?? null }));
  };

  const attemptClose = () => {
    if (unknown.length > 0) setConfirmLeave(true);
    else onClose();
  };

  const percent = done ? 100 : words.length ? Math.round((index / words.length) * 100) : 0;

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && attemptClose()}>
      <DialogContent
        className="cita-theme flex h-[min(600px,92dvh)] w-[calc(100%-1.5rem)] flex-col gap-0 rounded-xl border-0 p-5 shadow-none sm:max-w-lg sm:rounded-xl sm:p-7 [&>button:last-child]:right-2 [&>button:last-child]:top-2 [&>button:last-child]:flex [&>button:last-child]:h-11 [&>button:last-child]:w-11 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:bg-transparent"
        onInteractOutside={e => e.preventDefault()}
      >
        <DialogHeader className="space-y-1 pr-10 text-left">
          <DialogTitle className="text-lg leading-snug">Build my deck</DialogTitle>
          <DialogDescription>Words you don&apos;t know become flashcards.</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <LoadingWords />
        ) : words.length === 0 ? (
          <>
            <div className="flex flex-1 flex-col justify-center text-center">
              <p className="text-lg">No new words to sort</p>
              <p className="mt-1 text-base text-cita-ink-2">
                This song&apos;s main words may already be in your flashcards, or the text is very short.
              </p>
            </div>
            <div className="flex">
              <button type="button" onClick={onClose} className={OUTLINE_BUTTON}>Close</button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-4 flex items-center gap-3 text-sm text-cita-ink-2">
              <div
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-cita-rule"
                role="progressbar"
                aria-label="Words sorted"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-cita-link transition-[width] duration-300" style={{ width: `${percent}%` }} />
              </div>
              {!done && <span className="min-w-12 text-right tabular-nums">{words.length - index} left</span>}
            </div>

            {done ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto py-5">
                  <p className="flex items-center gap-2 text-lg font-semibold" aria-live="polite">
                    <Check className="h-5 w-5 shrink-0 text-cita-success" aria-hidden="true" />
                    {unknown.length === 0
                      ? 'Nothing to learn here'
                      : unknown.length === 1
                        ? '1 word to learn'
                        : `${unknown.length} words to learn`}
                  </p>
                  {unknown.length === 0 ? (
                    <p className="mt-1 text-base text-cita-ink-2">You knew every word you sorted.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-cita-rule">
                      {unknown.map(w => {
                        const meaning = noteFor(w) ? 'slang or idiom' : detailsFor(w)?.translation;
                        return (
                          <li key={w} className="py-2.5 text-base text-cita-ink-2">
                            <span className="font-cita-serif text-xl leading-snug text-cita-ink">{w}</span>
                            {meaning && <span> · {meaning}</span>}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                <div className="flex gap-2 pt-3">
                  {unknown.length > 0 ? (
                    <button
                      ref={addRef}
                      type="button"
                      onClick={() => {
                        onCreateFlashcards(unknown);
                        onClose();
                      }}
                      className={MAIN_BUTTON}
                    >
                      {unknown.length === 1 ? 'Add 1 flashcard' : `Add ${unknown.length} flashcards`}
                    </button>
                  ) : (
                    <button ref={addRef} type="button" onClick={onClose} className={MAIN_BUTTON}>Close</button>
                  )}
                </div>
                <div className="mt-1 flex min-h-11 items-center justify-end">
                  {index < words.length ? (
                    <button type="button" onClick={() => setFinished(false)} className={TEXT_BUTTON}>Keep sorting</button>
                  ) : (
                    <button type="button" onClick={undo} className={TEXT_BUTTON}>Undo last</button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto py-5">
                  <div className="my-auto" aria-live="polite">
                    <WordCard
                      word={word}
                      context={contextFor(word)}
                      note={noteFor(word)}
                      details={detailsFor(word)}
                      showMeaning={showMeaning}
                    />
                  </div>
                </div>
                <div className="flex gap-2 pt-3">
                  <button type="button" onClick={() => answer(false)} className={OUTLINE_BUTTON}>I don&apos;t know</button>
                  <button type="button" onClick={() => answer(true)} className={MAIN_BUTTON}>I know it</button>
                </div>
                <div className="mt-1 flex min-h-11 flex-wrap items-center gap-x-4 sm:gap-x-6">
                  {!showMeaning && <button type="button" onClick={revealMeaning} className={TEXT_BUTTON}>Show the meaning</button>}
                  {index > 0 && (
                    <span className="ml-auto flex gap-x-4 sm:gap-x-6">
                      <button type="button" onClick={undo} className={TEXT_BUTTON}>Undo last</button>
                      <button type="button" onClick={() => setFinished(true)} className={TEXT_BUTTON}>Finish</button>
                    </span>
                  )}
                </div>
              </>
            )}
          </>
        )}

        <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
          <AlertDialogContent className="cita-theme w-[calc(100%-1.5rem)] rounded-xl border-0 shadow-none">
            <AlertDialogHeader>
              <AlertDialogTitle>Leave without adding {unknown.length === 1 ? 'your word' : `your ${unknown.length} words`}?</AlertDialogTitle>
              <AlertDialogDescription>The words you&apos;ve sorted won&apos;t be saved.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="min-h-12 rounded-xl border-0 bg-cita-accent font-semibold text-cita-on-accent shadow-none hover:bg-cita-accent hover:text-cita-on-accent hover:opacity-90">Keep sorting</AlertDialogCancel>
              <AlertDialogAction className="min-h-12 rounded-xl border border-cita-rule-2 bg-transparent font-normal text-cita-ink shadow-none hover:bg-cita-paper-2" onClick={onClose}>Leave</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

/** The word, its lyric line with the word marked, and its meaning once asked for. */
function WordCard({
  word,
  context,
  note,
  details,
  showMeaning,
}: {
  word: string;
  context: TriageContext | null;
  note?: ExplanationItem;
  /** Undefined while loading, null when the lookup failed. */
  details?: WordDetails | null;
  showMeaning: boolean;
}) {
  const chain = details ? getWordDetailChain(details, word) : null;
  return (
    <>
      {note && <p className="mb-1 text-sm font-semibold text-cita-link">Slang or idiom from this song</p>}
      <h3 className="break-words font-cita-serif text-[36px] leading-tight text-cita-ink">{word}</h3>
      {context && (
        <p className="mt-3 font-cita-serif text-[21px] leading-snug text-cita-ink">
          {context.before}
          <span className="border-b-2 border-cita-link">{context.match}</span>
          {context.after}
        </p>
      )}
      {showMeaning && (
        <div className="mt-4">
          {note ? (
            <p className="text-base leading-relaxed text-cita-ink">{note.explanation}</p>
          ) : details ? (
            <p className="text-lg leading-snug text-cita-ink-2">
              Means: <span className="text-cita-ink">{details.translation}</span>
              {chain?.showStandard && <span className="block text-base">Standard spelling: {details.standardForm}</span>}
              {chain?.showRoot && <span className="block text-base">From {details.rootWord}</span>}
            </p>
          ) : details === null ? (
            <p className="text-base text-cita-ink-2">Couldn&apos;t load the meaning. You can still sort this word.</p>
          ) : (
            <p className="flex items-center gap-2 text-base text-cita-ink-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Looking it up
            </p>
          )}
          {context?.translation && <p className="mt-2 text-base leading-relaxed text-cita-ink-2">{context.translation}</p>}
        </div>
      )}
    </>
  );
}

/** Shaped like the first word, so the sheet doesn't jump when it arrives. */
function LoadingWords() {
  return (
    <div className="flex flex-1 flex-col" role="status">
      <div className="my-auto">
        <p className="text-base text-cita-ink-2">Finding the words worth learning in this song</p>
        <Skeleton className="mt-4 h-10 w-40 bg-cita-paper-2" />
        <Skeleton className="mt-4 h-6 w-64 max-w-full bg-cita-paper-2" />
      </div>
      <div className="flex gap-2 pb-12">
        <Skeleton className="h-12 flex-1 rounded-xl bg-cita-paper-2" />
        <Skeleton className="h-12 flex-1 rounded-xl bg-cita-paper-2" />
      </div>
    </div>
  );
}
