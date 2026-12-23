'use server';

import { revalidatePath } from 'next/cache';
import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { keepCached } from '@/lib/ai-cache';
import { cachedAnalyzeSongChunk, SONG_ANALYSIS_CACHE_NAME } from '@/ai/cached-song-analysis';
import { buildLineAnalysis, chunkRequest, planSong, type PlannedChunk } from '@/lib/song-analysis';
import { SongInputSchema } from '@/lib/library/library-song';
import { createSong, declineSong, deleteSong, getSong, markPrepared, setPublished, updateSong } from '@/lib/library/library-store';

/** Song library actions. Every one checks the admin on the server. */

type Failed = { error: string };
const NOT_ADMIN: Failed = { error: 'Not signed in as admin.' };

async function attempt<T>(what: string, run: () => Promise<T | Failed>): Promise<T | Failed> {
  if (!(await getAdmin())) return NOT_ADMIN;
  try {
    return await run();
  } catch (err) {
    console.error(`[admin/songs] ${what} failed:`, err);
    return { error: `Could not ${what}. Please try again.` };
  }
}

/** Saves a song: a new draft without `slug`, otherwise that song. */
export async function saveSong(slug: string | null, input: unknown): Promise<{ slug: string; version: number; preparedVersion: number } | Failed> {
  const parsed = SongInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  return attempt('save the song', async () => {
    const db = adminFirestore();
    if (!slug) {
      const created = await createSong(db, parsed.data);
      revalidatePath('/admin/songs');
      return { slug: created, version: 1, preparedVersion: 0 };
    }
    const saved = await updateSong(db, slug, parsed.data);
    if (!saved) return { error: 'This song no longer exists.' };
    revalidatePath('/admin/songs');
    return { slug, version: saved.version, preparedVersion: saved.preparedVersion };
  });
}

export async function publishSong(slug: string, published: boolean): Promise<{ ok: true } | Failed> {
  return attempt(published ? 'publish the song' : 'unpublish the song', async () => {
    const db = adminFirestore();
    const song = await getSong(db, slug);
    if (!song) return { error: 'This song no longer exists.' };
    if (published && !song.lyrics) return { error: 'Add the lyrics first.' };
    await setPublished(db, slug, published);
    revalidatePath('/admin/songs');
    return { ok: true as const };
  });
}

export async function declineSuggestion(slug: string): Promise<{ ok: true } | Failed> {
  return attempt('decline the song', async () => {
    const db = adminFirestore();
    const song = await getSong(db, slug);
    if (!song) return { error: 'This song no longer exists.' };
    if (song.status !== 'waiting') return { error: 'This song was already decided.' };
    await declineSong(db, song);
    revalidatePath('/admin/songs');
    return { ok: true as const };
  });
}

export async function removeSong(slug: string): Promise<{ ok: true } | Failed> {
  return attempt('delete the song completely', async () => {
    const db = adminFirestore();
    const song = await getSong(db, slug);
    if (!song) return { error: 'This song no longer exists.' };
    await deleteSong(db, song);
    revalidatePath('/admin/songs');
    return { ok: true as const };
  });
}

export interface TranslatedLine {
  text: string;
  translation: string;
}

/**
 * Translates part `part` of a song and keeps the answer for good, so readers
 * never wait for it. Same requests as the reading view, including its retry
 * for lines that came back incomplete. Returns the part's translations for
 * the admin's preview.
 */
export async function prepareSongPart(slug: string, part: number): Promise<{ parts: number; lines: TranslatedLine[] } | Failed> {
  return attempt('translate the song', async () => {
    const song = await getSong(adminFirestore(), slug);
    if (!song) return { error: 'This song no longer exists.' };
    const { songText, chunks } = planSong(song.lyrics, song.language);
    const chunk = chunks[part];
    if (!chunk) return { parts: chunks.length, lines: [] };

    const translations = new Map<string, string>();
    const run = async (c: PlannedChunk) => {
      const request = chunkRequest(c, { language: song.language, artist: song.artist, songText });
      const { lines } = await cachedAnalyzeSongChunk(request);
      await keepCached(SONG_ANALYSIS_CACHE_NAME, request);
      const byNumber = new Map(lines.map((l) => [l.lineNumber, l]));
      for (const l of c.lines) {
        const translation = byNumber.get(l.lineNumber)?.translation?.trim();
        if (translation) translations.set(l.text, translation);
      }
      return c.lines.filter((l) => !buildLineAnalysis(l, byNumber.get(l.lineNumber), song.language));
    };
    const missing = await run(chunk);
    if (missing.length > 0) await run({ id: chunk.id, lines: missing });
    return { parts: chunks.length, lines: [...translations].map(([text, translation]) => ({ text, translation })) };
  });
}

export async function finishPreparing(slug: string, version: number): Promise<{ ok: true } | Failed> {
  return attempt('save the translations', async () => {
    await markPrepared(adminFirestore(), slug, version);
    revalidatePath('/admin/songs');
    return { ok: true as const };
  });
}
