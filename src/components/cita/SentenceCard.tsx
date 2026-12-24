'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react';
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
  /** The meaning and hints: between the sentence and the accent keys. */
  children?: ReactNode;
  /** Choices are on screen: don't open the phone keyboard over them, and leave out the accent keys. */
  choicesFirst?: boolean;
}

/**
 * The sentence in serif with the blank filled as you type. The real input is
 * visually hidden so the phone keyboard opens; the accent row sits below.
 */
export const SentenceCard = forwardRef<SentenceCardHandle, Props>(function SentenceCard(
  { sentence, phase, reveal, value, onChange, onSubmit, children, choicesFirst = false },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));
  useEffect(() => {
    if (phase !== 'input') return;
    if (choicesFirst && window.matchMedia('(pointer: coarse)').matches) return;
    inputRef.current?.focus();
  }, [phase, sentence.id, choicesFirst]);

  const [pre, post] = splitAtBlank(sentence.text);

  return (
    <div className="flex flex-col">
      <div
        className="font-cita-serif text-[26px] leading-[1.5] text-cita-ink md:text-[32px]"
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
                // Kept from the reveal's own Enter shortcut, or one press would check and rate.
                e.stopPropagation();
                if (value.trim() && !e.repeat) onSubmit();
              }
            }}
            className="absolute h-px w-px overflow-hidden text-base opacity-0"
            enterKeyHint="done"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            lang="es"
            aria-label="Type the missing word"
          />
          {children}
          {!choicesFirst && (
            <div className="mt-5 md:hidden">
              <AccentRow
                onInsert={ch => {
                  onChange(value + ch);
                  inputRef.current?.focus();
                }}
              />
            </div>
          )}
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
