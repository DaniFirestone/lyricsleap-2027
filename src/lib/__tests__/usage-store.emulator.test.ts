/**
 * Runs only against the Firestore emulator:
 *   firebase emulators:exec --only firestore --project demo-cita "npx vitest run usage-store"
 */
import { describe, expect, it } from 'vitest';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { addUsage, loadUsage } from '@/lib/usage-store';

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('usage store (Firestore emulator)', () => {
  it('adds to the day in Berlin time and reads 28 days back', async () => {
    if (!getApps().length) initializeApp({ projectId: 'demo-cita' });
    const db = getFirestore();
    // 00:30 on Dec 26 in Berlin, still Dec 25 in UTC.
    const now = Date.parse('2026-12-25T23:30:00Z');
    await db.collection('usage_counts').doc('2026-12-26').delete();
    await addUsage(db, { events: { song_opened: 1 }, songs: { 'yo-perreo': 1 }, languages: {} }, now);
    await addUsage(db, { events: { song_opened: 2, print: 1 }, songs: { 'yo-perreo': 2 }, languages: { Spanish: 2 } }, now);

    const days = await loadUsage(db, now);
    expect(days).toHaveLength(28);
    expect(days[27]).toEqual({
      events: { song_opened: 3, print: 1 }, songs: { 'yo-perreo': 3 }, languages: { Spanish: 2 },
    });
    expect((await db.collection('usage_counts').doc('2026-12-26').get()).exists).toBe(true);
  });
});
