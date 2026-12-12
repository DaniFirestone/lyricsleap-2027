"use client";

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import type { ProficiencyLevel } from '@/types/lyricsleap';
import { clearPersistedSession } from '@/lib/session-storage';

const PREFS_KEY = 'lyricsleap:preferences:v1';
const PREFS_SCHEMA_VERSION = 1 as const;

interface PreferencesBlob {
  schemaVersion: typeof PREFS_SCHEMA_VERSION;
  preferredLanguage: string;
  preferredProficiencyLevel?: ProficiencyLevel;
  rememberSession: boolean;
}

interface PreferencesContextValue {
  preferredLanguage: string;
  setPreferredLanguage: (v: string) => void;
  preferredProficiencyLevel?: ProficiencyLevel;
  setPreferredProficiencyLevel: (v: ProficiencyLevel | undefined) => void;
  rememberSession: boolean;
  setRememberSession: (v: boolean) => void;
  forgetLocalData: () => void;
  isHydrated: boolean;
}

const DEFAULTS = {
  preferredLanguage: 'Spanish',
  preferredProficiencyLevel: undefined as ProficiencyLevel | undefined,
  rememberSession: false,
};

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferredLanguage, setPreferredLanguageState] = useState<string>(DEFAULTS.preferredLanguage);
  const [preferredProficiencyLevel, setPreferredProficiencyLevelState] = useState<ProficiencyLevel | undefined>(DEFAULTS.preferredProficiencyLevel);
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
          if (parsed.preferredProficiencyLevel === 'beginner' || parsed.preferredProficiencyLevel === 'intermediate' || parsed.preferredProficiencyLevel === 'advanced') {
            setPreferredProficiencyLevelState(parsed.preferredProficiencyLevel);
          }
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
        preferredProficiencyLevel,
        rememberSession,
      };
      localStorage.setItem(PREFS_KEY, JSON.stringify(blob));
    } catch (err) {
      console.debug('[preferences] write failed', err);
    }
  }, [preferredLanguage, preferredProficiencyLevel, rememberSession]);

  const forgetLocalData = () => {
    clearPersistedSession();
  };

  return (
    <PreferencesContext.Provider
      value={{
        preferredLanguage,
        setPreferredLanguage: setPreferredLanguageState,
        preferredProficiencyLevel,
        setPreferredProficiencyLevel: setPreferredProficiencyLevelState,
        rememberSession,
        setRememberSession: setRememberSessionState,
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
