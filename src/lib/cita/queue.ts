import type { Sentence, UserCard } from './types';
import { createInitialState, isDue } from './fsrs';
import { lemmaKey } from './word-stats';

export const NEW_PER_DAY = 12;
export const BONUS_INCREMENT = 5;

/** Local-day key, e.g. "2026-12-31", so the day rolls over at the learner's midnight. */
export function localDayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayKeyOfIso(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : localDayKey(d);
}

/** Which song a cita belongs to: its lyrics key, or its title for older citas. */
export function songOf(s: Sentence): string | null {
  return s.source.kind === 'song' ? s.source.songKey ?? s.source.title : null;
}

/** Song citas sharing a line are siblings too: one blank per line per day. */
function lineKey(s: Sentence): string | null {
  return s.source.kind === 'song' ? `${songOf(s)}\u0000${s.source.lineIndex}` : null;
}

export interface QueueOptions {
  /** New cards allowed today, before cards already introduced today. Default NEW_PER_DAY. */
  newPerDay?: number;
  now?: Date;
}

/**
 * Today's queue: due reviews first (most overdue first), then new sentences up
 * to the daily budget, song citas before starter sentences, starter sentences
 * most common word first.
 *
 * Siblings stay apart: a word (or a song line) reviewed today, or already in
 * the queue, doesn't appear again until tomorrow. A word's later sentences
 * wait until its first one has been seen.
 */
export function buildQueue(cards: UserCard[], sentences: Sentence[], opts: QueueOptions = {}): UserCard[] {
  const now = opts.now ?? new Date();
  const today = localDayKey(now);
  const newPerDay = opts.newPerDay ?? NEW_PER_DAY;
  const sentenceById = new Map(sentences.map(s => [s.id, s]));
  const cardBySentence = new Map(cards.map(c => [c.sentenceId, c]));

  const usedLemmas = new Set<string>();
  const usedLines = new Set<string>();
  const seenLemmas = new Set<string>();
  for (const c of cards) {
    const s = sentenceById.get(c.sentenceId);
    if (!s || !c.firstSeen) continue;
    seenLemmas.add(lemmaKey(s.lemma));
    if (dayKeyOfIso(c.lastAttempt?.ratedAt) === today) {
      usedLemmas.add(lemmaKey(s.lemma));
      const line = lineKey(s);
      if (line) usedLines.add(line);
    }
  }

  const take = (s: Sentence): boolean => {
    const line = lineKey(s);
    const lemma = lemmaKey(s.lemma);
    if (usedLemmas.has(lemma) || (line && usedLines.has(line))) return false;
    usedLemmas.add(lemma);
    if (line) usedLines.add(line);
    return true;
  };

  const reviews: UserCard[] = [];
  const dueCards = cards
    .filter(c => c.firstSeen && sentenceById.has(c.sentenceId) && isDue(c.reviewState, now))
    .sort((a, b) => new Date(a.reviewState.due).getTime() - new Date(b.reviewState.due).getTime());
  for (const c of dueCards) {
    if (take(sentenceById.get(c.sentenceId)!)) reviews.push(c);
  }

  const introducedToday = cards.filter(c => dayKeyOfIso(c.firstSeen) === today).length;
  const budget = Math.max(0, newPerDay - introducedToday);

  const candidates = sentences
    .filter(s => !cardBySentence.get(s.id)?.firstSeen && !seenLemmas.has(lemmaKey(s.lemma)))
    .sort(newOrder);

  const fresh: UserCard[] = [];
  for (const s of candidates) {
    if (fresh.length >= budget) break;
    if (!take(s)) continue;
    fresh.push(
      cardBySentence.get(s.id) ?? {
        sentenceId: s.id,
        reviewState: createInitialState(now),
        lastAttempt: null,
        firstSeen: null,
      },
    );
  }

  return [...reviews, ...fresh];
}

/** Song citas first, oldest saved first; then starter sentences by frequency. */
function newOrder(a: Sentence, b: Sentence): number {
  const aSong = a.source.kind === 'song' ? 0 : 1;
  const bSong = b.source.kind === 'song' ? 0 : 1;
  if (aSong !== bSong) return aSong - bSong;
  if (aSong === 0) return (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id);
  return (a.frequencyRank ?? Infinity) - (b.frequencyRank ?? Infinity) || a.id.localeCompare(b.id);
}

/**
 * "una cita más" on an empty queue: up to `count` seen cards, returning words
 * first, then learning, never learned. These reviews must not change scheduling.
 */
export function buildExtraPracticeQueue(cards: UserCard[], sentences: Sentence[], count = 5): UserCard[] {
  const known = new Set(sentences.map(s => s.id));
  return cards
    .filter(c => c.firstSeen && known.has(c.sentenceId))
    .map(c => {
      const { lapses, reps, stability } = c.reviewState;
      const score = lapses >= 3 && reps >= 6 ? 0 : stability >= 21 ? 2 : 1;
      return { c, score };
    })
    .filter(x => x.score < 2)
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map(x => x.c);
}

/** Cards from one song, for "Review these now" in the song's deck panel. Ignores the daily budget. */
export function buildSongQueue(cards: UserCard[], sentences: Sentence[], song: string, now = new Date()): UserCard[] {
  const cardBySentence = new Map(cards.map(c => [c.sentenceId, c]));
  return sentences
    .filter(s => songOf(s) === song)
    .sort(newOrder)
    .map(
      s =>
        cardBySentence.get(s.id) ?? {
          sentenceId: s.id,
          reviewState: createInitialState(now),
          lastAttempt: null,
          firstSeen: null,
        },
    );
}
