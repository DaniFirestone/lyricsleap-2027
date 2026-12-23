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
  MAX_SUGGESTIONS_PER_DAY, countWaitingSongs, createSong, declineSong, deleteSong, findReadableSong, getSong, listPublishedSongs,
  markPrepared, saveSuggestion, setPublished, updateSong,
} from '@/lib/library/library-store';

function db() {
  if (!getApps().length) initializeApp({ projectId: 'demo-cita' });
  return getFirestore();
}

const input = (title: string): SongInput => ({
  title, artist: 'Tradicional', language: 'Spanish', lyrics: 'De la Sierra Morena, cielito lindo, vienen bajando',
});

describe.skipIf(!onEmulator)('song library store (Firestore emulator)', () => {
  beforeEach(async () => {
    getAdmin.mockResolvedValue(null);
    await db().collection('counters').doc('song-suggestions').delete();
  });

  const request = (title: string) => ({ ...input(title), lyrics: '', cleared: false, email: '' });
  const withLyrics = (title: string) => ({ ...input(title), cleared: true, email: 'a@example.com' });

  it('keeps one waiting document per song and lets a repeat add missing lyrics, not replace them', async () => {
    const title = `Cinco ${Date.now()}`;
    const slug = title.toLowerCase().replace(' ', '-');
    const before = await countWaitingSongs(db());
    expect(await saveSuggestion(db(), request(title))).toBe('saved');
    expect(await getSong(db(), slug)).toMatchObject({ status: 'waiting', requests: 1, lyrics: '' });
    expect(await findReadableSong(slug)).toBeNull();

    await saveSuggestion(db(), withLyrics(title.toUpperCase()));
    await saveSuggestion(db(), { ...withLyrics(title), lyrics: 'Otra cosa' });
    expect(await getSong(db(), slug)).toMatchObject({ title, requests: 3, cleared: true, lyrics: input('').lyrics });
    expect(await countWaitingSongs(db())).toBe(before + 1);
  });

  it('declining wipes lyrics and email; a bare repeat stays declined, cleared lyrics bring it back', async () => {
    const title = `Seis ${Date.now()}`;
    const slug = title.toLowerCase().replace(' ', '-');
    await saveSuggestion(db(), withLyrics(title));
    await declineSong(db(), (await getSong(db(), slug))!);
    expect(await getSong(db(), slug)).toMatchObject({ status: 'declined', lyrics: '', email: '' });
    await saveSuggestion(db(), request(title));
    expect((await getSong(db(), slug))?.status).toBe('declined');
    await saveSuggestion(db(), withLyrics(title));
    expect(await getSong(db(), slug)).toMatchObject({ status: 'waiting', cleared: true });
  });

  it('says when a song is already listed', async () => {
    expect(await saveSuggestion(db(), { ...request('safaera'), artist: 'Bad Bunny, Jowell & Randy, and Ñengo Flow' })).toBe('listed');
    const title = `Siete ${Date.now()}`;
    await setPublished(db(), await createSong(db(), input(title)), true);
    expect(await saveSuggestion(db(), request(title))).toBe('listed');
  });

  it('stops at the daily limit and starts again the next day', async () => {
    const now = Date.now();
    await db().collection('counters').doc('song-suggestions').set({
      day: new Date(now).toISOString().slice(0, 10), count: MAX_SUGGESTIONS_PER_DAY,
    });
    expect(await saveSuggestion(db(), request(`Ocho ${now}`), now)).toBe('full');
    expect(await saveSuggestion(db(), request(`Ocho ${now}`), now + 24 * 60 * 60 * 1000)).toBe('saved');
  });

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
