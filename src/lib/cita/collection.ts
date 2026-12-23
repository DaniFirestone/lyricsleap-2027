import type { CitaSettings, LastAttempt, ReviewState, Sentence, UserCard } from './types';
import { DEFAULT_CITA_SETTINGS } from './types';
import { localDayKey, songOf } from './queue';

export const CITA_DATA_VERSION = 1 as const;

/**
 * Everything palabra cita keeps for one learner: the citas saved from songs
 * (starter sentences ship with the app), progress on every card, settings,
 * and today's "cinco palabras más" bonus. Updated only through the pure
 * functions below, so device storage and a later sync can share them.
 */
export interface CitaData {
  version: typeof CITA_DATA_VERSION;
  songCitas: Sentence[];
  cards: UserCard[];
  settings: CitaSettings;
  bonus: { day: string; amount: number } | null;
}

export function emptyCitaData(): CitaData {
  return { version: CITA_DATA_VERSION, songCitas: [], cards: [], settings: { ...DEFAULT_CITA_SETTINGS }, bonus: null };
}

/** True once the learner has saved a cita from a song or reviewed any card. */
export function hasStarted(data: CitaData): boolean {
  return data.songCitas.length > 0 || data.cards.some(c => c.firstSeen);
}

/** Same song line and same answer = the same cita. */
function sameSongCita(a: Sentence, b: Sentence): boolean {
  return (
    a.source.kind === 'song' &&
    b.source.kind === 'song' &&
    songOf(a) === songOf(b) &&
    a.source.lineIndex === b.source.lineIndex &&
    a.answer.toLowerCase() === b.answer.toLowerCase()
  );
}

export function findSongCita(data: CitaData, cita: Sentence): Sentence | undefined {
  return data.songCitas.find(s => sameSongCita(s, cita));
}

/** Adds a song cita unless that line already has one for the same word. */
export function addSongCita(data: CitaData, cita: Sentence): CitaData {
  if (findSongCita(data, cita)) return data;
  return { ...data, songCitas: [...data.songCitas, cita] };
}

/** Replaces a song cita in place (same id), e.g. once its word details arrive. Progress is kept. */
export function replaceSongCita(data: CitaData, cita: Sentence): CitaData {
  if (!data.songCitas.some(s => s.id === cita.id)) return data;
  return { ...data, songCitas: data.songCitas.map(s => (s.id === cita.id ? cita : s)) };
}

/** Removes a song cita and its progress. */
export function removeSongCita(data: CitaData, sentenceId: string): CitaData {
  return {
    ...data,
    songCitas: data.songCitas.filter(s => s.id !== sentenceId),
    cards: data.cards.filter(c => c.sentenceId !== sentenceId),
  };
}

/** Saves a rating: the new schedule, the attempt, and first-seen on a card's first review. */
export function recordReview(
  data: CitaData,
  card: UserCard,
  reviewState: ReviewState,
  attempt: LastAttempt,
): CitaData {
  const updated: UserCard = {
    sentenceId: card.sentenceId,
    reviewState,
    lastAttempt: attempt,
    firstSeen: card.firstSeen ?? attempt.ratedAt,
  };
  return putCard(data, updated);
}

/** Puts a card back exactly as it was (undo of the last rating). */
export function putCard(data: CitaData, card: UserCard): CitaData {
  const exists = data.cards.some(c => c.sentenceId === card.sentenceId);
  return {
    ...data,
    cards: exists
      ? data.cards.map(c => (c.sentenceId === card.sentenceId ? card : c))
      : [...data.cards, card],
  };
}

/** Undo for a card that was new before the rating: drop its row so it is new again. */
export function dropCard(data: CitaData, sentenceId: string): CitaData {
  return { ...data, cards: data.cards.filter(c => c.sentenceId !== sentenceId) };
}

export function todayBonus(data: CitaData, now = new Date()): number {
  return data.bonus?.day === localDayKey(now) ? data.bonus.amount : 0;
}

export function addTodayBonus(data: CitaData, amount: number, now = new Date()): CitaData {
  return { ...data, bonus: { day: localDayKey(now), amount: todayBonus(data, now) + amount } };
}

export function updateSettings(data: CitaData, patch: Partial<CitaSettings>): CitaData {
  return { ...data, settings: { ...data.settings, ...patch } };
}
