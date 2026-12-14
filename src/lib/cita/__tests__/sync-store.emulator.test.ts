/**
 * Runs only against the Firestore emulator:
 *   firebase emulators:exec --only firestore --project demo-cita "npx vitest run sync-store"
 */
import { describe, expect, it } from 'vitest';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readItemsSince, storeItems } from '../sync-store';
import type { SyncItem } from '../sync';

const onEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;

const item = (id: string, updatedAt: number, json = '{}'): SyncItem => ({
  id,
  kind: id.startsWith('cita:') ? 'cita' : id.startsWith('card:') ? 'card' : 'settings',
  json,
  updatedAt,
  deleted: false,
});

describe.skipIf(!onEmulator)('cita sync store (Firestore emulator)', () => {
  const db = () => {
    if (!getApps().length) initializeApp({ projectId: 'demo-cita' });
    return getFirestore();
  };

  it('keeps the newest version and returns the one it kept', async () => {
    const uid = `u-${Date.now()}`;
    expect(await storeItems(db(), uid, [item('card:w1', 100, '{"v":1}')])).toEqual([]);
    const kept = await storeItems(db(), uid, [item('card:w1', 50, '{"v":0}'), item('settings', 10)]);
    expect(kept).toEqual([item('card:w1', 100, '{"v":1}')]);
    expect(await storeItems(db(), uid, [item('card:w1', 200, '{"v":2}')])).toEqual([]);
    const all = await readItemsSince(db(), uid, 0);
    expect(all.items.find(i => i.id === 'card:w1')?.json).toBe('{"v":2}');
    expect(all.next).toBeNull();
  });

  it('pages through items that share a write time without skipping any', async () => {
    const uid = `p-${Date.now()}`;
    const many = Array.from({ length: 25 }, (_, i) => item(`cita:song-x-${i}-palabra`, 1));
    await storeItems(db(), uid, many);
    const seen = new Set<string>();
    let after = null;
    let pages = 0;
    do {
      const page = await readItemsSince(db(), uid, 0, after, 10);
      page.items.forEach(i => seen.add(i.id));
      after = page.next;
      pages++;
    } while (after && pages < 10);
    expect(seen.size).toBe(25);
    // Ids with characters that need encoding round-trip.
    await storeItems(db(), uid, [item('cita:song-a-0-qué tal', 5)]);
    const later = await readItemsSince(db(), uid, 0, null, 100);
    expect(later.items.some(i => i.id === 'cita:song-a-0-qué tal')).toBe(true);
  });
});
