import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPersistedSession, readSession, writeSession, type SessionPayload } from '../session-storage';

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const song: SessionPayload = {
  originalText: 'Hola\nAdiós',
  contentTitle: 'Prueba',
  currentLanguage: 'Spanish',
  sessionCards: [],
  fullTranslationLines: null,
  lineLanguages: null,
  showInlineTranslations: false,
  useMultilingualMode: false,
};

/** A new browser session: tab storage is empty, device storage stays. */
const reopenBrowser = () => {
  (window as unknown as { sessionStorage: unknown }).sessionStorage = fakeStorage();
};

describe('session storage', () => {
  beforeEach(() => vi.stubGlobal('window', { sessionStorage: fakeStorage(), localStorage: fakeStorage() }));
  afterEach(() => vi.unstubAllGlobals());

  it('restores the song in the same tab', () => {
    writeSession(song);
    expect(readSession()).toMatchObject(song);
  });

  it('forgets the song when the browser closes, unless it should be remembered', () => {
    writeSession(song);
    reopenBrowser();
    expect(readSession()).toBeNull();

    writeSession(song, { persistAcrossTabs: true });
    reopenBrowser();
    expect(readSession()).toMatchObject(song);
  });

  it('removes the remembered copy when remembering is turned off or cleared', () => {
    writeSession(song, { persistAcrossTabs: true });
    writeSession(song);
    reopenBrowser();
    expect(readSession()).toBeNull();

    writeSession(song, { persistAcrossTabs: true });
    clearPersistedSession();
    reopenBrowser();
    expect(readSession()).toBeNull();
  });

  it('starting over removes both copies', () => {
    writeSession(song, { persistAcrossTabs: true });
    writeSession({ ...song, originalText: '' }, { persistAcrossTabs: true });
    expect(readSession()).toBeNull();
  });
});
