import type { Sentence, UserCard } from '../types';
import { createInitialState } from '../fsrs';

export function starter(id: string, lemma: string, rank: number, answer = lemma): Sentence {
  return {
    id,
    text: `x [____] y`,
    translation: 'x y',
    answer,
    accepted: [],
    lemma,
    gloss: lemma,
    distractors: ['a', 'b', 'c'],
    frequencyRank: rank,
    source: { kind: 'starter' },
  };
}

export function song(id: string, lemma: string, lineIndex: number, createdAt: string, title = 'Song'): Sentence {
  return {
    id,
    text: `x [____] y`,
    translation: 'x y',
    answer: lemma,
    accepted: [],
    lemma,
    gloss: lemma,
    distractors: [],
    source: { kind: 'song', title, lineIndex },
    createdAt,
  };
}

/** A seen card due at `due`, last rated at `ratedAt`. */
export function seen(sentenceId: string, due: string, ratedAt: string, extra: Partial<UserCard['reviewState']> = {}): UserCard {
  return {
    sentenceId,
    reviewState: { ...createInitialState(new Date(ratedAt)), due, state: 2, reps: 1, stability: 3, ...extra },
    lastAttempt: { rating: 'good', isCorrect: true, userAnswer: 'x', category: 'exact', ratedAt },
    firstSeen: ratedAt,
  };
}
