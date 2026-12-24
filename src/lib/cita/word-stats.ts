import type { Sentence, UserCard, WordAggregate } from './types';
import { classifyWord } from './fsrs';

/** Lemmas are grouped lower-case and NFC-normalized, so "Querer" and "querer" are one word. */
export function lemmaKey(lemma: string): string {
  return lemma.toLowerCase().normalize('NFC').trim();
}

/** One word in one language, so a French "de" and a Spanish "de" keep separate schedules. */
export function wordId(s: Sentence): string {
  const language = (s.source.kind === 'song' && s.source.language) || 'Spanish';
  return `${language}\u0000${lemmaKey(s.lemma)}`;
}

function reviewedAt(c: UserCard): number {
  return Date.parse(c.lastAttempt?.ratedAt ?? c.reviewState.lastReview ?? c.firstSeen ?? '') || 0;
}

/**
 * Each met word's current card, by wordId: the sentence reviewed last. A word
 * has one schedule that moves with it from sentence to sentence (see
 * buildQueue), so the due dates on its other cards are history.
 */
export function activeCards(cards: UserCard[], sentences: Sentence[]): Map<string, UserCard> {
  const sentenceById = new Map(sentences.map(s => [s.id, s]));
  const out = new Map<string, UserCard>();
  for (const c of cards) {
    const s = sentenceById.get(c.sentenceId);
    if (!s || !c.firstSeen) continue;
    const id = wordId(s);
    const best = out.get(id);
    if (!best || reviewedAt(c) > reviewedAt(best)) out.set(id, c);
  }
  return out;
}

/**
 * One entry per word the learner has met, combining every sentence of that
 * word (starter and song alike) into the library's view of it.
 */
export function aggregatesFromCards(cards: UserCard[], sentences: Sentence[], now = new Date()): WordAggregate[] {
  const sentenceById = new Map(sentences.map(s => [s.id, s]));
  const sentencesByLemma = new Map<string, Sentence[]>();
  for (const s of sentences) {
    const key = lemmaKey(s.lemma);
    sentencesByLemma.set(key, [...(sentencesByLemma.get(key) ?? []), s]);
  }

  const cardsByLemma = new Map<string, UserCard[]>();
  for (const c of cards) {
    const s = sentenceById.get(c.sentenceId);
    if (!s || !c.firstSeen) continue;
    const key = lemmaKey(s.lemma);
    cardsByLemma.set(key, [...(cardsByLemma.get(key) ?? []), c]);
  }

  const out: WordAggregate[] = [];
  for (const [key, lemmaCards] of cardsByLemma) {
    const info = sentencesByLemma.get(key)![0];
    let reviewsTotal = 0;
    let reviewsCorrect = 0;
    let lapses = 0;
    let firstSeen = Infinity;
    let lastReviewed = -Infinity;

    // Oldest first. A card that took over the word's schedule already counts the
    // reviews before it; one with fewer reviews was learned on its own, so it adds.
    const byTime = [...lemmaCards].sort((a, b) => reviewedAt(a) - reviewedAt(b));
    const current = byTime[byTime.length - 1].reviewState;
    let chain = { reps: 0, lapses: 0 };
    const addChain = () => {
      reviewsTotal += chain.reps;
      reviewsCorrect += Math.max(0, chain.reps - chain.lapses);
      lapses += chain.lapses;
    };
    for (const c of byTime) {
      const st = c.reviewState;
      if (st.reps <= chain.reps) addChain();
      chain = st;
      firstSeen = Math.min(firstSeen, Date.parse(c.firstSeen!));
      const last = c.lastAttempt?.ratedAt ?? st.lastReview;
      if (last) lastReviewed = Math.max(lastReviewed, Date.parse(last));
    }
    addChain();

    out.push({
      lemma: info.lemma,
      gloss: info.gloss,
      pos: info.pos,
      firstSeen: new Date(firstSeen).toISOString(),
      reviewsTotal,
      reviewsCorrect,
      state: classifyWord({ state: current, lapses, reviewsTotal }, now),
      stability: current.stability,
      nextDue: new Date(current.due).toISOString(),
      lastReviewedAt: Number.isFinite(lastReviewed) ? new Date(lastReviewed).toISOString() : null,
      sentenceCount: sentencesByLemma.get(key)!.length,
    });
  }
  return out;
}

/** Percent of reviews recalled, 0–100. */
export function recallRate(agg: WordAggregate): number {
  return agg.reviewsTotal ? Math.round((agg.reviewsCorrect / agg.reviewsTotal) * 100) : 0;
}
