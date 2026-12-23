'use client';

import { useSyncExternalStore } from 'react';
import { citaAccount, pullCitaItems, pushCitaItems, type CitaAccount } from '@/app/cita/sync-actions';
import type { PullPage } from '@/lib/cita/sync-store';
import { readCitas, subscribeCitas, updateCitas } from '@/hooks/use-citas';
import {
  applyRemote,
  changesToPush,
  emptySyncState,
  markSynced,
  MAX_PUSH_ITEMS,
  parseSyncState,
  type SyncItem,
  type SyncState,
} from '@/lib/cita/sync';

/**
 * Keeps the device copy of palabra cita in step with the signed-in account
 * (the admin or a beta tester). Signed out, nothing is sent. Signed in, it
 * syncs on load, a few seconds after each change, and when the tab comes back.
 */

const SYNC_STATE_KEY = 'lyricsleap:citas:sync:v1';
const DEBOUNCE_MS = 3000;
/** Pulls re-read a minute back, in case a write landed just behind the cursor. */
const PULL_OVERLAP_MS = 60_000;

export interface CitaSyncStatus {
  /** undefined while checking, null for visitors. */
  account: CitaAccount | undefined;
  phase: 'idle' | 'syncing' | 'error';
  lastSyncedAt: number | null;
  error: string | null;
}

let status: CitaSyncStatus = { account: undefined, phase: 'idle', lastSyncedAt: null, error: null };
const listeners = new Set<() => void>();
const SERVER_STATUS: CitaSyncStatus = status;

function setStatus(patch: Partial<CitaSyncStatus>) {
  status = { ...status, ...patch };
  for (const l of listeners) l();
}

function loadState(uid: string): SyncState {
  try {
    const s = parseSyncState(window.localStorage.getItem(SYNC_STATE_KEY));
    if (s && s.uid === uid) return s;
  } catch {
    // Unreadable: start over, which merges rather than overwrites.
  }
  return emptySyncState(uid);
}

function saveState(s: SyncState) {
  try {
    window.localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(s));
  } catch (err) {
    console.debug('[cita-sync] could not save sync state', err);
  }
}

let applyingRemote = false;
function apply(state: SyncState, remote: SyncItem[]): SyncState {
  const r = applyRemote(readCitas(), state, remote);
  if (r.changed) {
    applyingRemote = true;
    try {
      updateCitas(() => r.data);
    } finally {
      applyingRemote = false;
    }
  }
  return r.state;
}

let running: Promise<void> | null = null;
let again = false;

async function runSync(uid: string) {
  let state = loadState(uid);
  // Push first, so this device's edits are in before it reads the account.
  for (;;) {
    const changes = changesToPush(readCitas(), state, Date.now());
    if (changes.length === 0) break;
    const chunk = changes.slice(0, MAX_PUSH_ITEMS);
    const res = await pushCitaItems(uid, chunk);
    if ('error' in res) throw new Error(res.error);
    state = markSynced(state, chunk);
    state = apply(state, res.kept);
    saveState(state);
    if (changes.length <= MAX_PUSH_ITEMS) break;
  }
  const since = Math.max(0, state.cursor - PULL_OVERLAP_MS);
  let after: PullPage | null = null;
  let cursor = state.cursor;
  do {
    const res = await pullCitaItems(uid, since, after);
    if ('error' in res) throw new Error(res.error);
    state = apply(state, res.items);
    cursor = Math.max(cursor, res.cursor);
    after = res.next;
  } while (after);
  state = { ...state, cursor };
  saveState(state);
}

/** Syncs now; if a sync is already running, runs once more after it. */
export function syncCitasNow(): Promise<void> {
  const account = status.account;
  if (!account) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  setStatus({ phase: 'syncing' });
  running = (async () => {
    try {
      do {
        again = false;
        await runSync(account.uid);
      } while (again);
      setStatus({ phase: 'idle', lastSyncedAt: Date.now(), error: null });
    } catch (err) {
      console.debug('[cita-sync] sync failed', err);
      setStatus({ phase: 'error', error: err instanceof Error ? err.message : 'Sync failed.' });
    } finally {
      running = null;
    }
  })();
  return running;
}

let wired = false;
let started = false;

/** Sync after each change and when the tab comes back. Wired once, for the first account. */
function wireListeners() {
  if (wired) return;
  wired = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  subscribeCitas(() => {
    if (applyingRemote || !status.account) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void syncCitasNow(), DEBOUNCE_MS);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncCitasNow();
  });
}

/**
 * Asks the server who is signed in and syncs if someone is. Called on load,
 * when entering palabra cita, and right after signing in or out.
 */
export async function refreshCitaAccount(): Promise<CitaAccount> {
  if (typeof window === 'undefined') return null;
  started = true;
  try {
    const account = await citaAccount();
    const changed = account?.uid !== status.account?.uid;
    if (changed || status.account === undefined) setStatus({ account, phase: 'idle', error: null, lastSyncedAt: changed ? null : status.lastSyncedAt });
    if (account) {
      wireListeners();
      void syncCitasNow();
    }
    return account;
  } catch (err) {
    console.debug('[cita-sync] account check failed', err);
    if (status.account === undefined) setStatus({ account: null });
    return status.account ?? null;
  }
}

/** Starts syncing for this tab. Safe to call more than once. */
export function startCitaSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  void refreshCitaAccount();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCitaSync(): CitaSyncStatus {
  return useSyncExternalStore(subscribe, () => status, () => SERVER_STATUS);
}
