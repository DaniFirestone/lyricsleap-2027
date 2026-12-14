import type { Sentence, UserCard, WordAggregate } from './types';
import { classifyWord } from './fsrs';

/** Lemmas are grouped lower-case and NFC-normalized, so "Querer" and "querer" are one word. */
export function lemmaKey(lemma: string): string {
  return lemma.toLowerCase().normalize('NFC').trim();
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
    let strongest = lemmaCards[0];
    let firstSeen = Infinity;
    let lastReviewed = -Infinity;
    let nextDue = Infinity;

    for (const c of lemmaCards) {
      const st = c.reviewState;
      reviewsTotal += st.reps;
      reviewsCorrect += Math.max(0, st.reps - st.lapses);
      lapses += st.lapses;
      if (st.stability > strongest.reviewState.stability) strongest = c;
      firstSeen = Math.min(firstSeen, Date.parse(c.firstSeen!));
      const last = c.lastAttempt?.ratedAt ?? st.lastReview;
      if (last) lastReviewed = Math.max(lastReviewed, Date.parse(last));
      nextDue = Math.min(nextDue, Date.parse(st.due));
    }

    out.push({
      lemma: info.lemma,
      gloss: info.gloss,
      pos: info.pos,
      firstSeen: new Date(firstSeen).toISOString(),
      reviewsTotal,
      reviewsCorrect,
      state: classifyWord({ state: strongest.reviewState, lapses, reviewsTotal }, now),
      stability: strongest.reviewState.stability,
      nextDue: new Date(nextDue).toISOString(),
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
