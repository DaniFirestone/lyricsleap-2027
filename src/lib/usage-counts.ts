/**
 * LyricsLeap's own usage totals: how often each feature was used per day, and
 * which songs from the site were opened. Client-safe, pure.
 *
 * Totals only. Never add anything about the visitor, or anything they typed
 * (titles, lyrics, words): a pasted text counts as "their own text", no more.
 */
import { z } from 'zod';
import { TEXT_LANGUAGES } from '@/lib/languages';

/** Everything that is counted, with the name the admin page shows. */
export const USAGE_EVENTS = {
  song_opened: 'Songs from the site opened',
  own_text_opened: 'Own songs or texts opened',
  line_click: 'Lines tapped',
  toggle_inline_translations: 'Show translation',
  multilingual_translation: 'Mixed-language translation',
  manual_flashcard_add: 'Flashcards added one by one',
  build_deck: 'Build my deck',
  import_deck_link: 'Shared decks opened',
  print: 'Printed',
  share_content_link: 'Song links copied',
  share_deck_link: 'Deck links copied',
  view_mode_change: 'Simple / Detailed switched',
} as const;

export type UsageEvent = keyof typeof USAGE_EVENTS;
export const USAGE_EVENT_NAMES = Object.keys(USAGE_EVENTS) as UsageEvent[];

/** Days are counted in Dani's time zone, whatever zone the server runs in. */
export const USAGE_TIME_ZONE = 'Europe/Berlin';
export const USAGE_DAYS = 28;

/** What a browser sends: a few seconds of counts. Limits keep one request from skewing a day. */
export const UsageBatchSchema = z.object({
  events: z
    .array(z.object({
      event: z.enum(USAGE_EVENT_NAMES as [UsageEvent, ...UsageEvent[]]),
      count: z.number().int().min(1).max(100),
      /** Only for song_opened. */
      song: z.string().max(80).optional(),
      /** Only for song_opened and own_text_opened. */
      language: z.enum(TEXT_LANGUAGES).optional(),
    }))
    .min(1)
    .max(30),
});
export type UsageItem = z.infer<typeof UsageBatchSchema>['events'][number];

/** One day's totals, as stored in `usage_counts/{YYYY-MM-DD}`. */
export interface UsageDay {
  events: Record<string, number>;
  songs: Record<string, number>;
  languages: Record<string, number>;
}

/** Adds a batch up. Songs the site doesn't have (such as unpublished drafts) are left out. */
export function toUsageDay(items: UsageItem[], isKnownSong: (slug: string) => boolean): UsageDay {
  const day: UsageDay = { events: {}, songs: {}, languages: {} };
  const add = (into: Record<string, number>, key: string, n: number) => {
    into[key] = (into[key] ?? 0) + n;
  };
  for (const { event, count, song, language } of items) {
    if (event === 'song_opened') {
      if (!song || !isKnownSong(song)) continue;
      add(day.songs, song, count);
    }
    add(day.events, event, count);
    if (language && (event === 'song_opened' || event === 'own_text_opened')) add(day.languages, language, count);
  }
  return day;
}

export interface UsageRow {
  key: string;
  today: number;
  week: number;
  month: number;
}

/** Totals for today, the last 7 days and the whole period. `days` is oldest first and ends today. */
export function usageRows(days: Record<string, number>[], keys: string[]): UsageRow[] {
  const sum = (key: string, last: number) => days.slice(-last).reduce((n, day) => n + (day[key] ?? 0), 0);
  return keys.map((key) => ({ key, today: sum(key, 1), week: sum(key, 7), month: sum(key, days.length) }));
}

/** The same totals for every key that was counted, most used first. */
export function topUsageRows(days: Record<string, number>[]): UsageRow[] {
  const keys = [...new Set(days.flatMap((day) => Object.keys(day)))];
  return usageRows(days, keys).sort((a, b) => b.month - a.month || a.key.localeCompare(b.key));
}
