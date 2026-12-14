'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { emptyCitaData, type CitaData } from '@/lib/cita/collection';
import { CITA_STORAGE_KEY, createLocalCitaStore } from '@/lib/cita/storage';
import { loadStarterSentences } from '@/lib/cita/starter';
import type { Sentence } from '@/lib/cita/types';

/**
 * One in-memory copy of the learner's citas per tab, saved to the device on
 * every change. Other tabs pick changes up through the storage event, so the
 * header count and /cita stay in step.
 */
const store = createLocalCitaStore();
const EMPTY = emptyCitaData();
let current: CitaData | null = null;
const listeners = new Set<() => void>();

function read(): CitaData {
  current ??= store.load();
  return current;
}

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== CITA_STORAGE_KEY) return;
    current = store.load();
    emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The current device copy, for code outside React (the account sync). */
export const readCitas = read;

/** Calls `listener` after every change, from this tab or another. */
export const subscribeCitas = subscribe;

export function updateCitas(fn: (data: CitaData) => CitaData) {
  const next = fn(read());
  if (next === current) return;
  current = next;
  store.save(next);
  emit();
}

export function clearCitas() {
  store.clear();
  current = emptyCitaData();
  emit();
}

export interface UseCitasResult {
  data: CitaData;
  /** Starter sentences plus song citas; empty until the starter set has loaded. */
  sentences: Sentence[];
  sentencesById: Map<string, Sentence>;
  /** True once device data and the starter set are both ready. */
  isReady: boolean;
  update: typeof updateCitas;
}

export function useCitas(): UseCitasResult {
  // The server renders the empty collection; the device copy arrives on hydration.
  const data = useSyncExternalStore(subscribe, read, () => EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const [starter, setStarter] = useState<Sentence[] | null>(null);

  useEffect(() => {
    setHydrated(true);
    let live = true;
    loadStarterSentences()
      .then(s => live && setStarter(s))
      .catch(err => {
        console.debug('[citas] starter sentences failed to load', err);
        if (live) setStarter([]);
      });
    return () => {
      live = false;
    };
  }, []);

  const sentences = useMemo(() => [...(starter ?? []), ...data.songCitas], [starter, data.songCitas]);
  const sentencesById = useMemo(() => new Map(sentences.map(s => [s.id, s])), [sentences]);
  const update = useCallback(updateCitas, []);

  return { data, sentences, sentencesById, isReady: hydrated && starter !== null, update };
}
