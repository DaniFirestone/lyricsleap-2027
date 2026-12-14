import type { UserCard } from './types';
import { CITA_DATA_VERSION, type CitaData } from './collection';
import { parseCitaData } from './storage';

export interface CitaImport {
  data: CitaData;
  /** Cards and song citas found in the file. */
  cardCount: number;
  citaCount: number;
}

/**
 * Reads a file to import: this app's own export ("Export your data"), or
 * cards from the standalone palabra cita app (a list of cards, or an object
 * with `cards`). Starter sentence ids are the same in both apps, so old
 * progress lines up with the same sentences. Returns null if nothing usable
 * is in the file.
 */
export function parseCitaImport(text: string): CitaImport | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const obj = Array.isArray(raw) ? { cards: raw } : raw;
  if (typeof obj !== 'object' || obj === null) return null;
  const o = obj as Record<string, unknown>;
  const data = parseCitaData(
    JSON.stringify({
      version: CITA_DATA_VERSION,
      songCitas: o.songCitas ?? [],
      cards: Array.isArray(o.cards) ? o.cards.map(withLearningSteps) : [],
      settings: o.settings ?? {},
      bonus: null,
    }),
  );
  if (data.cards.length === 0 && data.songCitas.length === 0) return null;
  return { data, cardCount: data.cards.length, citaCount: data.songCitas.length };
}

/** The old app's cards have no learning step (and an extra nextReview, which is dropped). */
function withLearningSteps(c: unknown): unknown {
  if (typeof c !== 'object' || c === null) return c;
  const card = c as Record<string, unknown>;
  const st = card.reviewState as Record<string, unknown> | undefined;
  if (!st || typeof st !== 'object') return c;
  const { nextReview: _nextReview, ...rest } = st;
  return { ...card, reviewState: { learningSteps: 0, ...rest } };
}

const reviewTime = (c: UserCard) => {
  const t = Date.parse(c.lastAttempt?.ratedAt ?? c.reviewState.lastReview ?? c.firstSeen ?? '');
  return Number.isFinite(t) ? t : 0;
};

/**
 * Adds imported cards and song citas to the collection. Where both have a
 * card for the same sentence, the more recently reviewed one is kept; the
 * earliest first-seen date is kept either way. Settings stay as they are.
 */
export function mergeCitaImport(data: CitaData, imported: CitaData): { data: CitaData; added: number; updated: number } {
  const cards = new Map(data.cards.map(c => [c.sentenceId, c]));
  let added = 0;
  let updated = 0;
  for (const c of imported.cards) {
    const mine = cards.get(c.sentenceId);
    if (!mine) {
      cards.set(c.sentenceId, c);
      added++;
      continue;
    }
    const firstSeen = earliest(mine.firstSeen, c.firstSeen);
    if (reviewTime(c) > reviewTime(mine)) {
      cards.set(c.sentenceId, { ...c, firstSeen });
      updated++;
    } else if (firstSeen !== mine.firstSeen) {
      cards.set(c.sentenceId, { ...mine, firstSeen });
    }
  }
  const citaIds = new Set(data.songCitas.map(s => s.id));
  const newCitas = imported.songCitas.filter(s => !citaIds.has(s.id));
  return {
    data: { ...data, cards: [...cards.values()], songCitas: [...data.songCitas, ...newCitas] },
    added: added + newCitas.length,
    updated,
  };
}

function earliest(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(a) <= Date.parse(b) ? a : b;
}
