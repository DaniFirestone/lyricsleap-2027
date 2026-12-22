/**
 * Runs only against the Firestore emulator:
 *   firebase emulators:exec --only firestore --project demo-cita "npx vitest run library-store"
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const onEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;
const getAdmin = vi.hoisted(() => vi.fn());
vi.mock('@/lib/admin-auth', () => ({ getAdmin, adminFirestore: () => db() }));

import { makeCacheKey } from '@/lib/ai-cache';
import type { SongInput } from '@/lib/library/library-song';
import {
  createSong, deleteSong, findReadableSong, getSong, listPublishedSongs, markPrepared, setPublished, updateSong,
} from '@/lib/library/library-store';

function db() {
  if (!getApps().length) initializeApp({ projectId: 'demo-cita' });
  return getFirestore();
}

const input = (title: string): SongInput => ({
  title, artist: 'Tradicional', language: 'Spanish', lyrics: 'De la Sierra Morena, cielito lindo, vienen bajando',
});

describe.skipIf(!onEmulator)('song library store (Firestore emulator)', () => {
  beforeEach(() => getAdmin.mockResolvedValue(null));

  it('gives every song its own slug, never a built-in one', async () => {
    const title = `Uno ${Date.now()}`;
    const first = await createSong(db(), input(title));
    expect(await createSong(db(), input(title))).toBe(`${first}-2`);
    expect(await createSong(db(), input('Safaera'))).not.toBe('safaera');
  });

  it('shows a draft only to the admin, and a published song to everyone', async () => {
    const slug = await createSong(db(), input(`Dos ${Date.now()}`));
    expect(await findReadableSong(slug)).toBeNull();
    getAdmin.mockResolvedValue({ uid: 'a', email: 'a@example.com' });
    expect((await findReadableSong(slug))?.slug).toBe(slug);
    getAdmin.mockResolvedValue(null);

    await setPublished(db(), slug, true);
    expect((await findReadableSong(slug))?.lyrics).toContain('Sierra Morena');
    expect((await listPublishedSongs()).find((s) => s.slug === slug)).toBeDefined();

    await setPublished(db(), slug, false);
    expect(await findReadableSong(slug)).toBeNull();
  });

  it('keeps the slug on edit and asks for new translations only when needed', async () => {
    const title = `Tres ${Date.now()}`;
    const slug = await createSong(db(), input(title));
    await markPrepared(db(), slug, 1);
    expect(await updateSong(db(), slug, input('Renamed'))).toMatchObject({ slug, version: 1, preparedVersion: 1 });
    expect(await updateSong(db(), slug, { ...input('Renamed'), lyrics: 'Otra letra' })).toMatchObject({ version: 2, preparedVersion: 1 });
    expect(await updateSong(db(), 'no-such-song', input('x'))).toBeNull();
  });

  it('deletes the copies of the lyrics and leaves other log entries alone', async () => {
    const slug = await createSong(db(), input(`Cuatro ${Date.now()}`));
    const song = (await getSong(db(), slug))!;
    const mine = { lines: [song.lyrics], sourceLanguage: 'Spanish' };
    const key = makeCacheKey('translateText', mine);
    await db().collection('ai_cache').doc(key).set({ result: 1, expiry: 1 });
    const log = db().collection('ai_audit_logs');
    const hit = await log.add({ flowName: 'translateText', input: mine, timestamp: Date.now() });
    const other = await log.add({ flowName: 'translateText', input: { lines: ['Una línea de otra canción'] }, timestamp: Date.now() });

    await deleteSong(db(), song);

    expect(await getSong(db(), slug)).toBeNull();
    expect((await hit.get()).exists).toBe(false);
    expect((await other.get()).exists).toBe(true);
    expect((await db().collection('ai_cache').doc(key).get()).exists).toBe(false);
  });
});
