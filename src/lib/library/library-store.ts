/**
 * Server-only: the Firestore side of the song library (`songs/{slug}`).
 * Browsers can't touch the collection (firestore.rules denies everything not
 * listed); visitors get published songs through `findReadableSong` and the
 * start page, the admin works through `src/app/admin/songs/actions.ts`.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { adminFirestore, getAdmin } from '@/lib/admin-auth';
import { forgetCached, hasFirestoreAccess } from '@/lib/ai-cache';
import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';
import {
  changesTranslations, isSlug, matchKey, mentionsAnyLine, slugify, tellingLines, toListing, toOpenSong, toStatus,
  type LibrarySong, type OpenSong, type SongInput, type SongListing, type Suggestion,
} from '@/lib/library/library-song';
import { chunkRequest, planSong } from '@/lib/song-analysis';
import { SONG_ANALYSIS_CACHE_NAME } from '@/ai/cached-song-analysis';

const songs = (db: Firestore) => db.collection('songs');

function toSong(slug: string, data: Record<string, unknown>): LibrarySong {
  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const num = (v: unknown) => (typeof v === 'number' ? v : 0);
  return {
    slug,
    title: text(data.title),
    artist: text(data.artist),
    language: text(data.language),
    lyrics: text(data.lyrics),
    status: toStatus(data.status),
    version: num(data.version),
    preparedVersion: num(data.preparedVersion),
    createdAt: num(data.createdAt),
    updatedAt: num(data.updatedAt),
    publishedAt: num(data.publishedAt),
    requests: num(data.requests),
    cleared: data.cleared === true,
    email: text(data.email),
  };
}

// ---- Admin side. Callers check the admin first. ----

export async function listSongs(db: Firestore): Promise<LibrarySong[]> {
  const snap = await songs(db).orderBy('updatedAt', 'desc').get();
  return snap.docs.map((d) => toSong(d.id, d.data()));
}

export async function getSong(db: Firestore, slug: string): Promise<LibrarySong | null> {
  if (!isSlug(slug)) return null;
  const snap = await songs(db).doc(slug).get();
  return snap.exists ? toSong(slug, snap.data()!) : null;
}

/** Saves a new song as a draft and returns its permanent slug. */
export async function createSong(db: Firestore, input: SongInput): Promise<string> {
  const base = slugify(input.title) || 'song';
  const now = Date.now();
  for (let n = 1; n <= 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (SAMPLE_SONGS_BY_SLUG[slug]) continue;
    try {
      // create() fails when the slug is taken, so two songs never share one.
      await songs(db).doc(slug).create({
        ...input, matchKey: matchKey(input.title, input.artist), status: 'draft', version: 1, preparedVersion: 0, createdAt: now, updatedAt: now, publishedAt: 0,
      });
      return slug;
    } catch (err) {
      if ((err as { code?: number }).code !== 6 /* ALREADY_EXISTS */) throw err;
    }
  }
  throw new Error(`No free slug for "${base}"`);
}

export async function updateSong(db: Firestore, slug: string, input: SongInput): Promise<LibrarySong | null> {
  const ref = songs(db).doc(slug);
  const saved = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const before = toSong(slug, snap.data()!);
    const version = changesTranslations(before as SongInput, input) ? before.version + 1 : before.version;
    const patch = { ...input, matchKey: matchKey(input.title, input.artist), version, updatedAt: Date.now() };
    tx.update(ref, patch);
    return { ...before, ...patch };
  });
  clearPublishedCache();
  return saved;
}

export async function setPublished(db: Firestore, slug: string, published: boolean): Promise<void> {
  const now = Date.now();
  await songs(db).doc(slug).update(
    published ? { status: 'published', publishedAt: now, updatedAt: now } : { status: 'draft', updatedAt: now },
  );
  clearPublishedCache();
}

/** Records that this version's translations are saved for good. */
export async function markPrepared(db: Firestore, slug: string, version: number): Promise<void> {
  await songs(db).doc(slug).update({ preparedVersion: version });
}

/** Suggestions the admin hasn't decided on. Never throws. */
export async function countWaitingSongs(db: Firestore): Promise<number> {
  try {
    return (await songs(db).where('status', '==', 'waiting').count().get()).data().count;
  } catch (err) {
    console.error('[admin] could not count waiting songs:', err);
    return 0;
  }
}

/** Declines a suggestion: the lyrics, the email and every copy go; artist and title stay. */
export async function declineSong(db: Firestore, song: LibrarySong): Promise<void> {
  if (song.lyrics) await clearCopies(db, song);
  await songs(db).doc(song.slug).update({ status: 'declined', lyrics: '', email: '', cleared: false, updatedAt: Date.now() });
}

const LOG_PAGE = 200;

/**
 * Deletes a song and the copies of its lyrics the app made: its saved
 * translations, and AI log entries (with their cached answers) since the song
 * was added whose input contains its lines. It goes offline first and the
 * song itself goes last, so if clearing the copies fails it can be run again.
 */
export async function deleteSong(db: Firestore, song: LibrarySong): Promise<void> {
  if (song.status === 'published') await setPublished(db, song.slug, false);
  if (song.lyrics) await clearCopies(db, song);
  await songs(db).doc(song.slug).delete();
}

async function clearCopies(db: Firestore, song: LibrarySong): Promise<void> {
  const { lines, songText, chunks } = planSong(song.lyrics, song.language);
  for (const chunk of chunks) {
    await forgetCached(SONG_ANALYSIS_CACHE_NAME, chunkRequest(chunk, { language: song.language, artist: song.artist, songText }));
  }

  const telling = tellingLines(lines);
  const base = db.collection('ai_audit_logs')
    .where('timestamp', '>=', song.createdAt)
    .orderBy('timestamp')
    .select('flowName', 'input')
    .limit(LOG_PAGE);
  let page = await base.get();
  while (!page.empty) {
    const last = page.docs[page.docs.length - 1];
    const hits = page.docs.filter((d) => mentionsAnyLine(d.get('input'), telling));
    if (hits.length > 0) {
      const batch = db.batch();
      for (const d of hits) {
        await forgetCached(d.get('flowName'), d.get('input'));
        batch.delete(d.ref);
      }
      await batch.commit();
    }
    if (page.size < LOG_PAGE) break;
    page = await base.startAfter(last).get();
  }
}

// ---- Visitor side ----

/** Suggestions accepted per day, all visitors together. */
export const MAX_SUGGESTIONS_PER_DAY = 50;

export type SuggestionResult = 'saved' | 'listed' | 'full';

/**
 * Saves a visitor's suggestion as a waiting song. Repeats of a song are
 * counted on its one document; they can add missing lyrics but never replace
 * what is there. `listed` = already published, `full` = over today's limit.
 */
export async function saveSuggestion(db: Firestore, s: Suggestion, now = Date.now()): Promise<SuggestionResult> {
  const key = matchKey(s.title, s.artist);
  const builtIn = Object.values(SAMPLE_SONGS_BY_SLUG).some((b) => matchKey(b.title, b.artist) === key);
  if (builtIn) return 'listed';
  // Also covers songs published before `matchKey` was stored.
  for (const p of (await publishedSongs()).values()) if (matchKey(p.title, p.artist) === key) return 'listed';

  const { title, artist, language, lyrics, cleared, email } = s;
  const limitRef = db.collection('counters').doc('song-suggestions');
  const day = new Date(now).toISOString().slice(0, 10);
  const base = slugify(title) || 'song';

  return db.runTransaction(async (tx) => {
    const limit = await tx.get(limitRef);
    const today = limit.get('day') === day ? Number(limit.get('count')) || 0 : 0;
    const same = (await tx.get(songs(db).where('matchKey', '==', key).limit(1))).docs[0];
    const known = same && toSong(same.id, same.data());
    if (known?.status === 'published') return 'listed';
    if (today >= MAX_SUGGESTIONS_PER_DAY) return 'full';

    let slug = '';
    for (let n = 1; !known && !slug && n <= 50; n++) {
      const candidate = n === 1 ? base : `${base}-${n}`;
      if (SAMPLE_SONGS_BY_SLUG[candidate]) continue;
      if (!(await tx.get(songs(db).doc(candidate))).exists) slug = candidate;
    }

    tx.set(limitRef, { day, count: today + 1 });
    if (known) {
      const undecided = known.status === 'waiting' || known.status === 'declined';
      // A declined song waits again only when someone now sends it with cleared lyrics.
      const adds = undecided && cleared && !known.lyrics;
      tx.update(same.ref, {
        requests: known.requests + 1,
        ...(adds ? { status: 'waiting', language, lyrics, cleared, email, version: known.version + 1, updatedAt: now } : {}),
      });
      return 'saved';
    }
    if (!slug) throw new Error(`No free slug for "${base}"`);
    tx.create(songs(db).doc(slug), {
      title, artist, language, lyrics, cleared, email, matchKey: key, status: 'waiting', requests: 1,
      version: 1, preparedVersion: 0, createdAt: now, updatedAt: now, publishedAt: 0,
    });
    return 'saved';
  });
}

const PUBLISHED_TTL_MS = 5 * 60 * 1000;
type PublishedCache = { songs: Map<string, OpenSong>; at: number };
/** On globalThis because Next can load this module once per bundle, and edits must clear every page's copy. */
const shared = globalThis as typeof globalThis & {
  __publishedSongs?: PublishedCache | null;
  __publishedLoad?: Promise<PublishedCache> | null;
};

function clearPublishedCache(): void {
  shared.__publishedSongs = null;
  shared.__publishedLoad = null;
}

function loadPublished(): Promise<PublishedCache> {
  if (shared.__publishedLoad) return shared.__publishedLoad;
  const load: Promise<PublishedCache> = songs(adminFirestore())
    .where('status', '==', 'published')
    .get()
    .then((snap) => {
      const list = snap.docs
        .map((d) => toSong(d.id, d.data()))
        .sort((a, b) => b.publishedAt - a.publishedAt);
      const cache = { songs: new Map(list.map((s) => [s.slug, toOpenSong(s)])), at: Date.now() };
      // An edit during the read clears the slot; don't put the older answer back.
      if (shared.__publishedLoad === load) shared.__publishedSongs = cache;
      return cache;
    })
    .finally(() => {
      if (shared.__publishedLoad === load) shared.__publishedLoad = null;
    });
  shared.__publishedLoad = load;
  return load;
}

/** Published songs by slug, newest first. An old copy is served while a fresh one loads. */
async function publishedSongs(): Promise<Map<string, OpenSong>> {
  if (!hasFirestoreAccess) return new Map();
  const cached = shared.__publishedSongs;
  if (!cached) return (await loadPublished()).songs;
  if (Date.now() - cached.at > PUBLISHED_TTL_MS) {
    loadPublished().catch((err) => console.error('[library] refresh failed:', err));
  }
  return cached.songs;
}

/** Songs for the start screen. Never throws: without the library, the built-in songs still show. */
export async function listPublishedSongs(): Promise<SongListing[]> {
  try {
    return [...(await publishedSongs()).values()].map(toListing);
  } catch (err) {
    console.error('[library] could not list songs:', err);
    return [];
  }
}

export async function findPublishedSong(slug: unknown): Promise<OpenSong | null> {
  if (!isSlug(slug)) return null;
  return (await publishedSongs()).get(slug) ?? null;
}

/** A published song for anyone; a draft only for the signed-in admin. */
export async function findReadableSong(slug: unknown): Promise<OpenSong | null> {
  if (!isSlug(slug) || !hasFirestoreAccess) return null;
  const published = await findPublishedSong(slug);
  if (published) return published;
  if (!(await getAdmin())) return null;
  const draft = await getSong(adminFirestore(), slug);
  return draft ? toOpenSong(draft) : null;
}
