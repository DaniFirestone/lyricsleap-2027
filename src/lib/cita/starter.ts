import type { Sentence } from './types';

/** One row of src/data/cita-starter.json (short keys keep the file small). */
export interface StarterRow {
  id: string;
  /** Frequency rank, 1 = most common. */
  r: number;
  /** Lemma. */
  l: string;
  /** Gloss. */
  g: string;
  /** Part of speech. */
  p?: string;
  /** Sentence with the blank. */
  t: string;
  /** English translation. */
  e: string;
  /** Answer. */
  a: string;
  /** Distractors. */
  d: string[];
  /** Accepted alternates. */
  x?: string[];
}

export function starterFromRow(row: StarterRow): Sentence {
  return {
    id: row.id,
    text: row.t,
    translation: row.e,
    answer: row.a,
    accepted: row.x ?? [],
    lemma: row.l,
    gloss: row.g,
    pos: row.p,
    distractors: row.d,
    frequencyRank: row.r,
    source: { kind: 'starter' },
  };
}

let cached: Promise<Sentence[]> | null = null;

/**
 * The 1,800 starter sentences: 600 common words × 3, most common first. The
 * first 300 words come from palabra cita, the next 300 were written for LyricsLeap.
 * Loaded on demand so LyricsLeap's reading view never pays for them up front.
 */
export function loadStarterSentences(): Promise<Sentence[]> {
  cached ??= import('@/data/cita-starter.json')
    .then(m => (m.default as StarterRow[]).map(starterFromRow))
    .catch(err => {
      cached = null;
      throw err;
    });
  return cached;
}
