import type { Sentence, UserCard } from './types';
import { createInitialState, isDue, wordStep } from './fsrs';
import { activeCards, wordId } from './word-stats';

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
 * A word has one schedule, held by the card reviewed last. From the familiar
 * step on, each review asks it in another of its sentences (one not seen yet
 * first), and that sentence takes the schedule over. A word saved from a song
 * joins the same way, without waiting for a step, since the learner asked for it.
 *
 * Siblings stay apart: a word (or a song line) reviewed today, or already in
 * the queue, doesn't appear again until tomorrow.
 */
export function buildQueue(cards: UserCard[], sentences: Sentence[], opts: QueueOptions = {}): UserCard[] {
  const now = opts.now ?? new Date();
  const today = localDayKey(now);
  const newPerDay = opts.newPerDay ?? NEW_PER_DAY;
  const sentenceById = new Map(sentences.map(s => [s.id, s]));
  const cardBySentence = new Map(cards.map(c => [c.sentenceId, c]));

  const usedWords = new Set<string>();
  const usedLines = new Set<string>();
  const active = activeCards(cards, sentences);
  for (const c of cards) {
    const s = sentenceById.get(c.sentenceId);
    if (!s || !c.firstSeen) continue;
    if (dayKeyOfIso(c.lastAttempt?.ratedAt) === today) {
      usedWords.add(wordId(s));
      const line = lineKey(s);
      if (line) usedLines.add(line);
    }
  }

  const isFree = (s: Sentence): boolean => {
    const line = lineKey(s);
    return !usedWords.has(wordId(s)) && !(line && usedLines.has(line));
  };
  const take = (s: Sentence) => {
    usedWords.add(wordId(s));
    const line = lineKey(s);
    if (line) usedLines.add(line);
  };

  const sentencesByWord = new Map<string, Sentence[]>();
  for (const s of sentences) {
    const list = sentencesByWord.get(wordId(s));
    if (list) list.push(s);
    else sentencesByWord.set(wordId(s), [s]);
  }

  const reviews: UserCard[] = [];
  const dueCards = [...active.entries()]
    .filter(([, c]) => isDue(c.reviewState, now))
    .sort(([, a], [, b]) => new Date(a.reviewState.due).getTime() - new Date(b.reviewState.due).getTime());
  for (const [word, card] of dueCards) {
    const current = sentenceById.get(card.sentenceId)!;
    const s = [...nextSentences(card, sentencesByWord.get(word)!, cardBySentence), current].find(isFree);
    if (!s) continue;
    take(s);
    reviews.push(s === current ? card : { ...card, sentenceId: s.id });
  }

  const introducedToday = cards.filter(c => dayKeyOfIso(c.firstSeen) === today).length;
  const budget = Math.max(0, newPerDay - introducedToday);

  const candidates = sentences
    .filter(s => !cardBySentence.get(s.id)?.firstSeen && (s.source.kind === 'song' || !active.has(wordId(s))))
    .sort(newOrder);

  const fresh: UserCard[] = [];
  for (const s of candidates) {
    if (fresh.length >= budget) break;
    if (!isFree(s)) continue;
    take(s);
    fresh.push(unseenCard(s, active, now));
  }

  return [...reviews, ...fresh];
}

/** A first card for a sentence. A word already met keeps its schedule, so it isn't asked as if it were new. */
function unseenCard(s: Sentence, active: Map<string, UserCard>, now: Date): UserCard {
  return {
    sentenceId: s.id,
    reviewState: active.get(wordId(s))?.reviewState ?? createInitialState(now),
    lastAttempt: null,
    firstSeen: null,
  };
}

/**
 * The other sentences a due word could be asked in, best first: song lines not
 * seen yet, then from the familiar step on any unseen sentence, then the one
 * reviewed longest ago.
 */
function nextSentences(card: UserCard, siblings: Sentence[], cardBySentence: Map<string, UserCard>): Sentence[] {
  const lastSeen = (s: Sentence) => {
    const c = cardBySentence.get(s.id);
    return c?.firstSeen ? (c.lastAttempt?.ratedAt ?? c.firstSeen) : '';
  };
  const step = wordStep(card.reviewState);
  const moves = step === 'familiar' || step === 'strong';
  return siblings
    .filter(s => s.id !== card.sentenceId && (moves || (s.source.kind === 'song' && !lastSeen(s))))
    .sort((a, b) => lastSeen(a).localeCompare(lastSeen(b)) || newOrder(a, b));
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
  return [...activeCards(cards, sentences).values()]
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
  const active = activeCards(cards, sentences);
  return sentences
    .filter(s => songOf(s) === song)
    .sort(newOrder)
    .map(s => {
      const own = cardBySentence.get(s.id);
      if (!own?.firstSeen) return unseenCard(s, active, now);
      // The word may have moved on in another sentence since this one was reviewed.
      return { ...own, reviewState: active.get(wordId(s))?.reviewState ?? own.reviewState };
    });
}
