/**
 * The song library: songs the admin adds or approves in /admin/songs, kept in
 * the Firestore `songs` collection together with visitors' suggestions. The document id is the song's slug and never
 * changes, so share links and citas survive edits. (The built-in songs are
 * separate, in `sample-song-slugs.ts`.)
 *
 * Pure types and helpers; safe to import from client components.
 */
import { z } from 'zod';
import { TEXT_LANGUAGES } from '@/lib/languages';

/**
 * `waiting`: suggested by a visitor, not decided yet (the admin badge and the
 * phone widget count these). `declined`: kept only as artist and title, so a
 * repeat request doesn't come back as new.
 */
export type SongStatus = 'waiting' | 'draft' | 'published' | 'declined';
const STATUSES: readonly string[] = ['waiting', 'draft', 'published', 'declined'];

export const STATUS_LABELS: Record<SongStatus, string> = {
  waiting: 'Waiting', draft: 'Draft', published: 'Published', declined: 'Declined',
};

export function toStatus(value: unknown): SongStatus {
  return STATUSES.includes(value as string) ? (value as SongStatus) : 'draft';
}

export interface LibrarySong {
  slug: string;
  title: string;
  artist: string;
  language: string;
  lyrics: string;
  status: SongStatus;
  /** Goes up when something the translations depend on changes. */
  version: number;
  /** The version whose translations are saved for good; 0 = none. */
  preparedVersion: number;
  createdAt: number;
  updatedAt: number;
  /** When it was last published; 0 = never. */
  publishedAt: number;
  /** How many times visitors suggested it; 0 = added by the admin. */
  requests: number;
  /** The submitter says it may be published. Their word, not proof. */
  cleared: boolean;
  /** The submitter's email, if they left one. Only the admin sees it. */
  email: string;
}

/** What the start screen needs to list a song. No lyrics. */
export interface SongListing {
  slug: string;
  title: string;
  artist: string;
  language: string;
}

/** What the reading view needs to open a song. */
export interface OpenSong extends SongListing {
  lyrics: string;
}

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `Add the ${label.toLowerCase()}.`).max(max, `The ${label.toLowerCase()} can have at most ${max.toLocaleString('en-US')} characters.`);

export const SongInputSchema = z.object({
  title: requiredText('Title', 200),
  artist: requiredText('Artist', 200),
  language: z.enum(TEXT_LANGUAGES, { errorMap: () => ({ message: 'Pick a language.' }) }),
  lyrics: requiredText('Lyrics', 20000),
});
export type SongInput = z.infer<typeof SongInputSchema>;

/** What a visitor sends from /suggest. Lyrics and email count only when the song is marked as cleared. */
export const SuggestionSchema = SongInputSchema.extend({
  lyrics: z.string().trim().max(20000, 'The lyrics can have at most 20,000 characters.'),
  cleared: z.boolean(),
  email: z.union([z.literal(''), z.string().trim().max(200).email('Check the email address, or leave it empty.')]),
}).superRefine((s, ctx) => {
  if (s.cleared && !s.lyrics) ctx.addIssue({ code: 'custom', path: ['lyrics'], message: 'Add the lyrics.' });
}).transform((s) => (s.cleared ? s : { ...s, lyrics: '', email: '' }));
export type Suggestion = z.infer<typeof SuggestionSchema>;

/** Same song, whatever the accents, capitals and punctuation. */
export function matchKey(title: string, artist: string): string {
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  return `${plain(title)}|${plain(artist)}`;
}

/** Letters and digits in lowercase, joined by dashes. Empty for titles with no Latin letters. */
export function slugify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
}

export function isSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(value);
}

/** True when saved translations no longer match the song. */
export function changesTranslations(before: SongInput, after: SongInput): boolean {
  return before.lyrics !== after.lyrics || before.language !== after.language || before.artist !== after.artist;
}

export function toListing(song: OpenSong): SongListing {
  return { slug: song.slug, title: song.title, artist: song.artist, language: song.language };
}

export function toOpenSong(song: LibrarySong): OpenSong {
  return { ...toListing(song), lyrics: song.lyrics };
}

/** Lyric lines long enough to recognize this song by in the AI log. */
export function tellingLines(lines: string[]): string[] {
  const all = [...new Set(lines.map((l) => l.trim()).filter(Boolean))];
  const long = all.filter((l) => l.length >= 20);
  return long.length > 0 ? long : all;
}

/** True when any text inside `value` contains one of the lines. */
export function mentionsAnyLine(value: unknown, lines: string[]): boolean {
  if (typeof value === 'string') return lines.some((l) => value.includes(l));
  if (Array.isArray(value)) return value.some((v) => mentionsAnyLine(v, lines));
  if (value && typeof value === 'object') return Object.values(value).some((v) => mentionsAnyLine(v, lines));
  return false;
}
