import type { CitaSettings, Sentence, UserCard } from './types';
import { DEFAULT_CITA_SETTINGS } from './types';
import { CITA_DATA_VERSION, emptyCitaData, type CitaData } from './collection';

/** Device storage for palabra cita. Kept apart from the reading session so "new song" never touches it. */
export const CITA_STORAGE_KEY = 'lyricsleap:citas:v1';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isSentence(v: unknown): v is Sentence {
  if (!isObj(v) || !isObj(v.source)) return false;
  return (
    isStr(v.id) &&
    isStr(v.text) &&
    isStr(v.answer) &&
    isStr(v.lemma) &&
    Array.isArray(v.accepted) &&
    Array.isArray(v.distractors) &&
    (v.source.kind === 'starter' || (v.source.kind === 'song' && isStr(v.source.title) && isNum(v.source.lineIndex)))
  );
}

function isCard(v: unknown): v is UserCard {
  if (!isObj(v) || !isObj(v.reviewState)) return false;
  const st = v.reviewState;
  return (
    isStr(v.sentenceId) &&
    isStr(st.due) &&
    !Number.isNaN(Date.parse(st.due)) &&
    isNum(st.stability) &&
    isNum(st.difficulty) &&
    isNum(st.reps) &&
    isNum(st.lapses) &&
    isNum(st.state)
  );
}

function normalizeCard(c: UserCard): UserCard {
  const st = c.reviewState;
  return {
    sentenceId: c.sentenceId,
    reviewState: {
      ...st,
      elapsedDays: st.elapsedDays ?? 0,
      scheduledDays: st.scheduledDays ?? 0,
      learningSteps: st.learningSteps ?? 0,
      lastReview: st.lastReview ?? null,
    },
    lastAttempt: c.lastAttempt ?? null,
    firstSeen: c.firstSeen ?? null,
  };
}

/**
 * Reads stored citas leniently: a malformed card or cita is dropped rather
 * than losing the whole collection. Unreadable or unknown versions start empty.
 */
export function parseCitaData(raw: string | null): CitaData {
  if (!raw) return emptyCitaData();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyCitaData();
  }
  if (!isObj(parsed) || parsed.version !== CITA_DATA_VERSION) return emptyCitaData();
  const settings: CitaSettings = { ...DEFAULT_CITA_SETTINGS, ...(isObj(parsed.settings) ? parsed.settings : {}) };
  const bonus =
    isObj(parsed.bonus) && isStr(parsed.bonus.day) && isNum(parsed.bonus.amount)
      ? { day: parsed.bonus.day, amount: parsed.bonus.amount }
      : null;
  return {
    version: CITA_DATA_VERSION,
    songCitas: Array.isArray(parsed.songCitas) ? parsed.songCitas.filter(isSentence) : [],
    cards: Array.isArray(parsed.cards) ? parsed.cards.filter(isCard).map(normalizeCard) : [],
    settings,
    bonus,
  };
}

export interface CitaStore {
  load(): CitaData;
  save(data: CitaData): void;
  clear(): void;
}

/** localStorage-backed store; any storage with the same three methods works (tests pass a Map). */
export function createLocalCitaStore(storage?: KeyValueStorage): CitaStore {
  const get = (): KeyValueStorage | null => {
    if (storage) return storage;
    return typeof window === 'undefined' ? null : window.localStorage;
  };
  return {
    load() {
      try {
        return parseCitaData(get()?.getItem(CITA_STORAGE_KEY) ?? null);
      } catch {
        return emptyCitaData();
      }
    },
    save(data) {
      try {
        get()?.setItem(CITA_STORAGE_KEY, JSON.stringify(data));
      } catch (err) {
        console.debug('[cita-storage] save failed', err);
      }
    },
    clear() {
      try {
        get()?.removeItem(CITA_STORAGE_KEY);
      } catch (err) {
        console.debug('[cita-storage] clear failed', err);
      }
    },
  };
}
