import type { CitaSettings, Sentence, UserCard } from './types';
import { CITA_DATA_VERSION, type CitaData } from './collection';
import { parseCitaData } from './storage';

/**
 * Syncing palabra cita with an account, item by item. Each card, song cita,
 * the settings and today's bonus is one item; the account copy keeps the
 * newest version of each (last write wins on `updatedAt`), and a removed
 * item stays as a tombstone so the removal reaches other devices.
 *
 * Pure functions only: the hook (`use-cita-sync`) does the calls and storage.
 */

export type SyncKind = 'card' | 'cita' | 'settings' | 'bonus';

export interface SyncItem {
  id: string;
  kind: SyncKind;
  /** JSON of the card / sentence / settings / bonus; empty for a tombstone. */
  json: string;
  /** Milliseconds; the newest version of an item wins. */
  updatedAt: number;
  deleted: boolean;
}

/** What the device remembers about the last sync with an account. */
export interface SyncState {
  uid: string;
  /** Server time of the newest item already pulled. */
  cursor: number;
  /** Item id → hash of the version the account has, as far as this device knows. */
  synced: Record<string, string>;
}

export function emptySyncState(uid: string): SyncState {
  return { uid, cursor: 0, synced: {} };
}

export function hashJson(json: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + ':' + json.length.toString(36);
}

interface LocalItem {
  kind: SyncKind;
  json: string;
  /** When the content itself last changed, as far as the content says (0 = unknown). */
  contentTime: number;
}

const time = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : 0;
};

function cardTime(c: UserCard): number {
  return Math.max(time(c.lastAttempt?.ratedAt), time(c.reviewState.lastReview), time(c.firstSeen));
}

/** Every item in the device copy, in a stable order. */
export function itemsFromData(data: CitaData): Map<string, LocalItem> {
  const items = new Map<string, LocalItem>();
  for (const s of data.songCitas) {
    items.set(`cita:${s.id}`, { kind: 'cita', json: JSON.stringify(s), contentTime: time(s.createdAt) });
  }
  for (const c of data.cards) {
    items.set(`card:${c.sentenceId}`, { kind: 'card', json: JSON.stringify(c), contentTime: cardTime(c) });
  }
  items.set('settings', { kind: 'settings', json: JSON.stringify(data.settings), contentTime: 0 });
  if (data.bonus) items.set('bonus', { kind: 'bonus', json: JSON.stringify(data.bonus), contentTime: 0 });
  return items;
}

/**
 * The items the account doesn't have yet. An edit after a sync is stamped
 * `now`; an item the account has never seen (first sync on this device) keeps
 * its content time, so an older device can't overwrite newer reviews made
 * elsewhere just by syncing for the first time.
 */
export function changesToPush(data: CitaData, state: SyncState, now: number): SyncItem[] {
  const local = itemsFromData(data);
  const out: SyncItem[] = [];
  for (const [id, item] of local) {
    const known = state.synced[id];
    const hash = hashJson(item.json);
    if (known === hash) continue;
    const updatedAt = known === undefined ? item.contentTime : Math.max(now, item.contentTime);
    out.push({ id, kind: item.kind, json: item.json, updatedAt, deleted: false });
  }
  for (const id of Object.keys(state.synced)) {
    if (local.has(id) || state.synced[id] === TOMBSTONE) continue;
    out.push({ id, kind: kindOf(id), json: '', updatedAt: now, deleted: true });
  }
  return out;
}

const TOMBSTONE = 'deleted';

function kindOf(id: string): SyncKind {
  if (id.startsWith('card:')) return 'card';
  if (id.startsWith('cita:')) return 'cita';
  return id === 'bonus' ? 'bonus' : 'settings';
}

/** After a push: the account now holds these versions. */
export function markSynced(state: SyncState, items: SyncItem[]): SyncState {
  const synced = { ...state.synced };
  for (const it of items) synced[it.id] = it.deleted ? TOMBSTONE : hashJson(it.json);
  return { ...state, synced };
}

/**
 * Applies the account's versions to the device copy. An item changed on this
 * device since the last sync is left alone: it goes up in the next push and
 * wins there if it is newer.
 */
export function applyRemote(
  data: CitaData,
  state: SyncState,
  remote: SyncItem[],
): { data: CitaData; state: SyncState; changed: boolean } {
  if (remote.length === 0) return { data, state, changed: false };
  const local = itemsFromData(data);
  const synced = { ...state.synced };
  let changed = false;
  for (const it of remote) {
    const mine = local.get(it.id);
    const known = synced[it.id];
    const locallyEdited = mine ? hashJson(mine.json) !== known : known !== undefined && known !== TOMBSTONE;
    if (locallyEdited && known !== undefined) continue;
    if (it.deleted) {
      if (mine) {
        local.delete(it.id);
        changed = true;
      }
      synced[it.id] = TOMBSTONE;
      continue;
    }
    const hash = hashJson(it.json);
    if (!mine || hashJson(mine.json) !== hash) {
      // A first sync with both sides holding the same card keeps the newer review.
      if (mine && known === undefined && it.kind === 'card' && mine.contentTime > it.updatedAt) continue;
      local.set(it.id, { kind: it.kind, json: it.json, contentTime: 0 });
      changed = true;
    }
    synced[it.id] = hash;
  }
  return { data: changed ? dataFromItems(local, data) : data, state: { ...state, synced }, changed };
}

/** Rebuilds the device copy from items, through the same lenient parser as device storage. */
function dataFromItems(items: Map<string, LocalItem>, base: CitaData): CitaData {
  const songCitas: Sentence[] = [];
  const cards: UserCard[] = [];
  let settings: CitaSettings = base.settings;
  let bonus: CitaData['bonus'] = null;
  for (const it of items.values()) {
    try {
      const v = JSON.parse(it.json);
      if (it.kind === 'cita') songCitas.push(v);
      else if (it.kind === 'card') cards.push(v);
      else if (it.kind === 'settings') settings = v;
      else bonus = v;
    } catch {
      // A broken item is skipped; the rest of the collection is kept.
    }
  }
  return parseCitaData(JSON.stringify({ version: CITA_DATA_VERSION, songCitas, cards, settings, bonus }));
}

/** Server side: does an incoming item replace the stored one? */
export function incomingWins(incoming: Pick<SyncItem, 'updatedAt'>, stored: Pick<SyncItem, 'updatedAt'> | null): boolean {
  return !stored || incoming.updatedAt > stored.updatedAt;
}

const ID_PATTERN = /^(card:|cita:)[^/]{1,200}$|^settings$|^bonus$/;
export const MAX_ITEM_JSON = 20_000;
export const MAX_PUSH_ITEMS = 200;

/** Server side: checks an item from the client before it is stored. */
export function isValidSyncItem(v: unknown): v is SyncItem {
  if (typeof v !== 'object' || v === null) return false;
  const it = v as Record<string, unknown>;
  return (
    typeof it.id === 'string' &&
    ID_PATTERN.test(it.id) &&
    it.kind === kindOf(it.id) &&
    typeof it.json === 'string' &&
    it.json.length <= MAX_ITEM_JSON &&
    typeof it.updatedAt === 'number' &&
    Number.isFinite(it.updatedAt) &&
    typeof it.deleted === 'boolean' &&
    (it.deleted ? it.json === '' : isJson(it.json))
  );
}

function isJson(s: string): boolean {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}

export function parseSyncState(raw: string | null): SyncState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (typeof v?.uid !== 'string' || typeof v.cursor !== 'number' || typeof v.synced !== 'object' || !v.synced) return null;
    return { uid: v.uid, cursor: v.cursor, synced: v.synced };
  } catch {
    return null;
  }
}
