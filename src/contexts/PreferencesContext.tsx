"use client";

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { clearPersistedSession } from '@/lib/session-storage';

const PREFS_KEY = 'lyricsleap:preferences:v1';
const PREFS_SCHEMA_VERSION = 1 as const;

/** How much the reading view shows: Simple trims extras, Detailed shows everything. */
export type ViewMode = 'simple' | 'detailed';

interface PreferencesBlob {
  schemaVersion: typeof PREFS_SCHEMA_VERSION;
  preferredLanguage: string;
  viewMode?: ViewMode;
  rememberSession: boolean;
}

interface PreferencesContextValue {
  preferredLanguage: string;
  setPreferredLanguage: (v: string) => void;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  rememberSession: boolean;
  setRememberSession: (v: boolean) => void;
  forgetLocalData: () => void;
  isHydrated: boolean;
}

const DEFAULTS = {
  preferredLanguage: 'Spanish',
  viewMode: 'simple' as ViewMode,
  rememberSession: false,
};

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferredLanguage, setPreferredLanguageState] = useState<string>(DEFAULTS.preferredLanguage);
  const [viewMode, setViewModeState] = useState<ViewMode>(DEFAULTS.viewMode);
  const [rememberSession, setRememberSessionState] = useState<boolean>(DEFAULTS.rememberSession);
  const [isHydrated, setIsHydrated] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PreferencesBlob>;
        if (parsed?.schemaVersion === PREFS_SCHEMA_VERSION) {
          if (typeof parsed.preferredLanguage === 'string') setPreferredLanguageState(parsed.preferredLanguage);
          if (parsed.viewMode === 'simple' || parsed.viewMode === 'detailed') setViewModeState(parsed.viewMode);
          if (typeof parsed.rememberSession === 'boolean') setRememberSessionState(parsed.rememberSession);
        }
      }
    } catch (err) {
      console.debug('[preferences] read failed', err);
    }
    hydratedRef.current = true;
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      const blob: PreferencesBlob = {
        schemaVersion: PREFS_SCHEMA_VERSION,
        preferredLanguage,
        viewMode,
        rememberSession,
      };
      localStorage.setItem(PREFS_KEY, JSON.stringify(blob));
    } catch (err) {
      console.debug('[preferences] write failed', err);
    }
  }, [preferredLanguage, viewMode, rememberSession]);

  const setRememberSession = (v: boolean) => {
    setRememberSessionState(v);
    // Cleared here as well as on the song page, since the switch is in every page's header.
    if (!v) clearPersistedSession();
  };

  /** Also turns "Remember my song" off, or the open song would be saved again right away. */
  const forgetLocalData = () => {
    setRememberSession(false);
    setViewModeState(DEFAULTS.viewMode);
  };

  return (
    <PreferencesContext.Provider
      value={{
        preferredLanguage,
        setPreferredLanguage: setPreferredLanguageState,
        viewMode,
        setViewMode: setViewModeState,
        rememberSession,
        setRememberSession,
        forgetLocalData,
        isHydrated,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within a PreferencesProvider');
  return ctx;
}
