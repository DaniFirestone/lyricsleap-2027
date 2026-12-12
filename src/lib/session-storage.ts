import type { Flashcard, ProficiencyLevel } from '@/types/lyricsleap';

const SESSION_KEY = 'lyricsleap:session:v1';
const SCHEMA_VERSION = 1 as const;

export interface SessionSnapshot {
  schemaVersion: typeof SCHEMA_VERSION;
  originalText: string;
  lines: string[];
  contentTitle: string;
  contentArtist?: string;
  contentLanguages?: string;
  currentLanguage: string;
  proficiencyLevel?: ProficiencyLevel;
  flashcards: Flashcard[];
  selectedLineIndex: number | null;
  selectedWord: { word: string; lineIndex: number; wordIndex: number } | null;
  fullTranslationLines: string[] | null;
  lineLanguages: string[] | null;
  showInlineTranslations: boolean;
  useMultilingualMode: boolean;
}

export type SessionPayload = Omit<SessionSnapshot, 'schemaVersion'>;

export interface SessionWriteOptions {
  persistAcrossTabs?: boolean;
}

function parseSnapshot(raw: string | null): SessionSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SessionSnapshot>;
    if (parsed?.schemaVersion !== SCHEMA_VERSION) return null;
    if (typeof parsed.originalText !== 'string' || parsed.originalText.length === 0) return null;
    return parsed as SessionSnapshot;
  } catch {
    return null;
  }
}

export function readSession(): SessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const fromSession = parseSnapshot(window.sessionStorage.getItem(SESSION_KEY));
    if (fromSession) return fromSession;
    return parseSnapshot(window.localStorage.getItem(SESSION_KEY));
  } catch (err) {
    console.debug('[session-storage] read failed', err);
    return null;
  }
}

export function writeSession(payload: SessionPayload, options: SessionWriteOptions = {}): void {
  if (typeof window === 'undefined') return;
  const { persistAcrossTabs = false } = options;
  try {
    if (!payload.originalText) {
      window.sessionStorage.removeItem(SESSION_KEY);
      window.localStorage.removeItem(SESSION_KEY);
      return;
    }
    const full: SessionSnapshot = { schemaVersion: SCHEMA_VERSION, ...payload };
    const serialized = JSON.stringify(full);
    window.sessionStorage.setItem(SESSION_KEY, serialized);
    if (persistAcrossTabs) {
      window.localStorage.setItem(SESSION_KEY, serialized);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch (err) {
    console.debug('[session-storage] write failed', err);
  }
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch (err) {
    console.debug('[session-storage] clear failed', err);
  }
}

export function clearPersistedSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch (err) {
    console.debug('[session-storage] clear persisted failed', err);
  }
}
