/**
 * Palabra cita: the review side of LyricsLeap. A cita is one Spanish sentence
 * with one word blanked; the learner types the word, then rates how it felt.
 * Ported from the standalone palabra cita app; see docs in the plan doc.
 */

/** Marks the blank inside `Sentence.text`. */
export const BLANK = '[____]';

/** Where a sentence came from: the shared starter set, or a song line the learner saved. */
export type CitaSource =
  | { kind: 'starter' }
  | {
      kind: 'song';
      title: string;
      artist?: string;
      /** Sample-song slug, when the song has a share link. */
      slug?: string;
      /** Hash of the lyrics (songKeyFor), so two songs with the same title never mix. */
      songKey?: string;
      /** The song's language, e.g. "Spanish", for audio. */
      language?: string;
      /** Index of the line in the song, for the "see it in the song" link. */
      lineIndex: number;
    };

export interface Sentence {
  id: string;
  /** The full sentence with BLANK marking the target slot. */
  text: string;
  /** English translation of the whole sentence (the Translate hint). */
  translation: string;
  /** The exact form that fills the blank. */
  answer: string;
  /** Other answers that also count as correct in this exact sentence. */
  accepted: string[];
  /** Dictionary headword, for grouping into the library. */
  lemma: string;
  /** Primary English gloss for the lemma. */
  gloss: string;
  /** Part of speech, e.g. "verb · -ar", "noun · m.". */
  pos?: string;
  /** Three plausible wrong options for the Show options hint. */
  distractors: string[];
  /** Starter sentences: 1 = most common word. Song citas leave it out. */
  frequencyRank?: number;
  source: CitaSource;
  /** ISO time a song cita was saved; starter sentences leave it out. */
  createdAt?: string;
}

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export interface ReviewState {
  /** ISO time the card is next due. */
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  /** FSRS short-term (re)learning step the card is on. */
  learningSteps: number;
  reps: number;
  lapses: number;
  /** 0 = New, 1 = Learning, 2 = Review, 3 = Relearning. */
  state: number;
  lastReview: string | null;
}

export type EvaluationCategory = 'exact' | 'typo' | 'accent' | 'different_form' | 'wrong';

export interface LastAttempt {
  rating: Rating;
  isCorrect: boolean;
  userAnswer: string;
  category: EvaluationCategory;
  /** ISO time of the rating. */
  ratedAt: string;
}

/** The learner's progress on one sentence. */
export interface UserCard {
  sentenceId: string;
  reviewState: ReviewState;
  lastAttempt: LastAttempt | null;
  /** ISO time the card was first reviewed; null until then. */
  firstSeen: string | null;
}

export type WordState = 'learned' | 'learning' | 'returning';

export interface WordAggregate {
  lemma: string;
  gloss: string;
  pos?: string;
  firstSeen: string;
  reviewsTotal: number;
  reviewsCorrect: number;
  state: WordState;
  stability: number;
  nextDue: string;
  lastReviewedAt: string | null;
  sentenceCount: number;
}

export type InputStrictness = 'forgiving' | 'strict';
export type AudioMode = 'on-demand' | 'auto';

export interface CitaSettings {
  inputStrictness: InputStrictness;
  audioMode: AudioMode;
  newPerDay: number;
}

export const DEFAULT_CITA_SETTINGS: CitaSettings = {
  inputStrictness: 'forgiving',
  audioMode: 'on-demand',
  newPerDay: 12,
};
