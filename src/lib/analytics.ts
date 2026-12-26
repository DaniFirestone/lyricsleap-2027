/**
 * Counts what gets used, for the admin's Counts page. No cookies, no visitor
 * ids, nothing the visitor typed: see usage-counts.ts. Visits and pages are
 * counted separately by Cloudflare (CloudflareAnalytics).
 */
import { TEXT_LANGUAGES } from '@/lib/languages';
import type { UsageEvent, UsageItem } from '@/lib/usage-counts';

const SEND_AFTER_MS = 5000;

const waiting = new Map<string, UsageItem>();
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function send() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (waiting.size === 0) return;
  const body = JSON.stringify({ events: [...waiting.values()] });
  waiting.clear();
  // A beacon still arrives when the tab is closing. Counting must never disturb the app.
  try {
    navigator.sendBeacon('/api/count', new Blob([body], { type: 'application/json' }));
  } catch {
    // Not counted.
  }
}

function count(event: UsageEvent, details: Pick<UsageItem, 'song' | 'language'> = {}) {
  if (typeof window === 'undefined') return;
  if (!listening) {
    listening = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') send();
    });
  }
  const key = JSON.stringify([event, details.song, details.language]);
  const item = waiting.get(key);
  if (item) item.count = Math.min(item.count + 1, 100);
  else waiting.set(key, { event, count: 1, ...details });
  if (waiting.size >= 30) send();
  else timer ??= setTimeout(send, SEND_AFTER_MS);
}

export const analytics = {
  /** `slug` is set for songs from the site; the visitor's own text is counted without its title. */
  songOpened: (slug: string | undefined, language: string) => {
    const known = TEXT_LANGUAGES.find((l) => l === language);
    count(slug ? 'song_opened' : 'own_text_opened', { song: slug, language: known });
  },
  featureUsed: (event: Exclude<UsageEvent, 'song_opened' | 'own_text_opened'>) => count(event),
};
