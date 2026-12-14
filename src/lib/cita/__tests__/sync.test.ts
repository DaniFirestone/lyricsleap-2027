import { describe, expect, it } from 'vitest';
import { addSongCita, emptyCitaData, putCard, removeSongCita, updateSettings, type CitaData } from '../collection';
import {
  applyRemote,
  changesToPush,
  emptySyncState,
  incomingWins,
  isValidSyncItem,
  markSynced,
  parseSyncState,
  type SyncItem,
  type SyncState,
} from '../sync';
import { seen, song } from './helpers';

const T0 = Date.parse('2026-12-10T10:00:00Z');
const NOW = Date.parse('2026-12-14T10:00:00Z');

/** A tiny in-memory account: last write wins, like the server action. */
function account() {
  const items = new Map<string, SyncItem & { syncedAt: number }>();
  let clock = 0;
  return {
    items,
    push(incoming: SyncItem[]) {
      const kept: SyncItem[] = [];
      clock++;
      for (const it of incoming) {
        const stored = items.get(it.id) ?? null;
        if (incomingWins(it, stored)) items.set(it.id, { ...it, syncedAt: clock });
        else if (stored) kept.push(stored);
      }
      return kept;
    },
    pull(since: number) {
      return [...items.values()].filter(i => i.syncedAt > since);
    },
    get clock() {
      return clock;
    },
  };
}

/** One full sync of a device against the account, as the hook runs it. */
function sync(data: CitaData, state: SyncState, acct: ReturnType<typeof account>, now = NOW) {
  const changes = changesToPush(data, state, now);
  const kept = acct.push(changes);
  const pushed = applyRemote(data, markSynced(state, changes), kept);
  const pulled = applyRemote(pushed.data, pushed.state, acct.pull(state.cursor));
  return { data: pulled.data, state: { ...pulled.state, cursor: acct.clock } };
}

const withCard = (d: CitaData, id: string, ratedAt: string) =>
  putCard(d, seen(id, '2026-12-20T00:00:00Z', ratedAt));

describe('cita sync', () => {
  it('pushes everything on a first sync, then nothing until something changes', () => {
    let d = addSongCita(emptyCitaData(), song('s1', 'luna', 0, '2026-12-10T10:00:00Z'));
    d = withCard(d, 'w1', '2026-12-11T10:00:00Z');
    const state = emptySyncState('u');
    const first = changesToPush(d, state, NOW);
    expect(first.map(i => i.id).sort()).toEqual(['card:w1', 'cita:s1', 'settings']);
    // First sync keeps content times, so it can't beat newer edits made elsewhere.
    expect(first.find(i => i.id === 'card:w1')!.updatedAt).toBe(Date.parse('2026-12-11T10:00:00Z'));
    const after = markSynced(state, first);
    expect(changesToPush(d, after, NOW)).toEqual([]);
    const edited = updateSettings(d, { newPerDay: 5 });
    const next = changesToPush(edited, after, NOW);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ id: 'settings', updatedAt: NOW });
  });

  it('sends tombstones for removed items', () => {
    let d = addSongCita(emptyCitaData(), song('s1', 'luna', 0, '2026-12-10T10:00:00Z'));
    d = withCard(d, 's1', '2026-12-11T10:00:00Z');
    const state = markSynced(emptySyncState('u'), changesToPush(d, emptySyncState('u'), NOW));
    const removed = removeSongCita(d, 's1');
    const out = changesToPush(removed, state, NOW);
    expect(out.filter(i => i.deleted).map(i => i.id).sort()).toEqual(['card:s1', 'cita:s1']);
    // Once synced, a tombstone isn't sent again.
    expect(changesToPush(removed, markSynced(state, out), NOW)).toEqual([]);
  });

  it('brings a second device up to date, including removals', () => {
    const acct = account();
    let a = addSongCita(emptyCitaData(), song('s1', 'luna', 0, '2026-12-10T10:00:00Z'));
    a = addSongCita(a, song('s2', 'sol', 1, '2026-12-10T10:00:00Z'));
    a = withCard(a, 's1', '2026-12-11T10:00:00Z');
    let sa = emptySyncState('u');
    ({ data: a, state: sa } = sync(a, sa, acct));

    let b = emptyCitaData();
    let sb = emptySyncState('u');
    ({ data: b, state: sb } = sync(b, sb, acct));
    expect(b.songCitas.map(s => s.id).sort()).toEqual(['s1', 's2']);
    expect(b.cards.map(c => c.sentenceId)).toEqual(['s1']);

    a = removeSongCita(a, 's2');
    ({ data: a, state: sa } = sync(a, sa, acct, NOW + 1000));
    ({ data: b, state: sb } = sync(b, sb, acct, NOW + 2000));
    expect(b.songCitas.map(s => s.id)).toEqual(['s1']);
  });

  it('keeps the newer review when an older device syncs for the first time', () => {
    const acct = account();
    let a = withCard(emptyCitaData(), 'w1', '2026-12-13T10:00:00Z');
    ({ data: a } = sync(a, emptySyncState('u'), acct));

    // Device B reviewed the same card earlier and has never synced.
    let b = withCard(emptyCitaData(), 'w1', '2026-12-01T10:00:00Z');
    ({ data: b } = sync(b, emptySyncState('u'), acct));
    expect(b.cards[0].lastAttempt!.ratedAt).toBe('2026-12-13T10:00:00Z');
    expect(JSON.parse(acct.items.get('card:w1')!.json).lastAttempt.ratedAt).toBe('2026-12-13T10:00:00Z');
  });

  it("an older account copy doesn't replace a newer device review on first sync", () => {
    const acct = account();
    let a = withCard(emptyCitaData(), 'w1', '2026-12-01T10:00:00Z');
    ({ data: a } = sync(a, emptySyncState('u'), acct));

    let b = withCard(emptyCitaData(), 'w1', '2026-12-13T10:00:00Z');
    ({ data: b } = sync(b, emptySyncState('u'), acct));
    expect(b.cards[0].lastAttempt!.ratedAt).toBe('2026-12-13T10:00:00Z');
    expect(JSON.parse(acct.items.get('card:w1')!.json).lastAttempt.ratedAt).toBe('2026-12-13T10:00:00Z');
  });

  it('leaves an item alone while this device has an unsent edit to it', () => {
    let d = withCard(emptyCitaData(), 'w1', '2026-12-11T10:00:00Z');
    const state = markSynced(emptySyncState('u'), changesToPush(d, emptySyncState('u'), NOW));
    d = withCard(d, 'w1', '2026-12-12T10:00:00Z');
    const remote = changesToPush(withCard(emptyCitaData(), 'w1', '2026-12-05T10:00:00Z'), emptySyncState('u'), NOW)
      .filter(i => i.id === 'card:w1');
    const r = applyRemote(d, state, remote);
    expect(r.changed).toBe(false);
    expect(r.data.cards[0].lastAttempt!.ratedAt).toBe('2026-12-12T10:00:00Z');
  });

  it('validates items from the client', () => {
    const ok: SyncItem = { id: 'card:w001-s1', kind: 'card', json: '{}', updatedAt: T0, deleted: false };
    expect(isValidSyncItem(ok)).toBe(true);
    expect(isValidSyncItem({ ...ok, kind: 'cita' })).toBe(false);
    expect(isValidSyncItem({ ...ok, id: 'card:a/b' })).toBe(false);
    expect(isValidSyncItem({ ...ok, id: 'other' })).toBe(false);
    expect(isValidSyncItem({ ...ok, json: 'not json' })).toBe(false);
    expect(isValidSyncItem({ ...ok, json: 'x'.repeat(30_000) })).toBe(false);
    expect(isValidSyncItem({ ...ok, deleted: true })).toBe(false);
    expect(isValidSyncItem({ ...ok, deleted: true, json: '' })).toBe(true);
    expect(isValidSyncItem({ ...ok, id: 'settings', kind: 'settings' })).toBe(true);
  });

  it('reads sync state leniently', () => {
    expect(parseSyncState(null)).toBeNull();
    expect(parseSyncState('nope')).toBeNull();
    expect(parseSyncState('{"uid":"u"}')).toBeNull();
    expect(parseSyncState('{"uid":"u","cursor":3,"synced":{}}')).toEqual({ uid: 'u', cursor: 3, synced: {} });
  });
});
