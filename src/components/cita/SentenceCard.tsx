'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { answerInSentence, splitAtBlank } from '@/lib/cita/format';
import type { EvaluationCategory, Sentence } from '@/lib/cita/types';
import { AccentRow } from './AccentRow';

export interface RevealInfo {
  isCorrect: boolean;
  category: EvaluationCategory;
  userAnswer: string;
}

export interface SentenceCardHandle {
  focus: () => void;
}

interface Props {
  sentence: Sentence;
  phase: 'input' | 'reveal';
  reveal?: RevealInfo;
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  onPlayAudio: () => void;
}

/**
 * The sentence in serif with the blank filled as you type. The real input is
 * visually hidden so the phone keyboard opens; the accent row sits below.
 */
export const SentenceCard = forwardRef<SentenceCardHandle, Props>(function SentenceCard(
  { sentence, phase, reveal, value, onChange, onSubmit, onPlayAudio },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));
  useEffect(() => {
    if (phase === 'input') inputRef.current?.focus();
  }, [phase, sentence.id]);

  const [pre, post] = splitAtBlank(sentence.text);

  return (
    <div className="flex flex-col">
      <div
        className="font-cita-serif text-[19px] leading-[1.6] text-cita-ink md:text-[22px]"
        lang="es"
        onClick={() => phase === 'input' && inputRef.current?.focus()}
      >
        <span>{pre}</span>
        {phase === 'input' ? (
          <span className="cita-blank">
            {value}
            <span className="cita-cursor" />
          </span>
        ) : (
          <BlankReveal answer={answerInSentence(sentence)} reveal={reveal} />
        )}
        <span>{post}</span>
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            onPlayAudio();
          }}
          className="ml-1.5 inline-flex align-[-2px] text-cita-ink opacity-40 hover:opacity-80"
          aria-label="Play audio"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          </svg>
        </button>
      </div>

      {phase === 'input' && (
        <>
          <input
            ref={inputRef}
            type="text"
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (value.trim()) onSubmit();
              }
            }}
            className="absolute h-px w-px overflow-hidden opacity-0"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            lang="es"
            aria-label="Type the missing word"
          />
          <div className="mt-6 md:hidden">
            <AccentRow
              onInsert={ch => {
                onChange(value + ch);
                inputRef.current?.focus();
              }}
            />
          </div>
        </>
      )}
    </div>
  );
});

function BlankReveal({ answer, reveal }: { answer: string; reveal?: RevealInfo }) {
  const right = <span className="border-b border-cita-success-border bg-cita-success-bg px-1 text-cita-success">{answer}</span>;
  if (reveal && !reveal.isCorrect && reveal.userAnswer.trim()) {
    return (
      <>
        <span className="pr-1 text-cita-error line-through opacity-70">{reveal.userAnswer.trim()}</span>
        {right}
      </>
    );
  }
  return right;
}
