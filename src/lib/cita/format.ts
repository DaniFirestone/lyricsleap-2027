import { BLANK, type Sentence } from './types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * The answer as it appears in this sentence: capitalized when the blank opens
 * the sentence ("[____] libro…" shows "El", though "el" is what's typed).
 */
export function answerInSentence(s: Sentence): string {
  const before = s.text.slice(0, Math.max(0, s.text.indexOf(BLANK)));
  const opensSentence = /(^|[.!?]\s+)[¿¡"«]*$/.test(before);
  return opensSentence ? s.answer.charAt(0).toLocaleUpperCase('es') + s.answer.slice(1) : s.answer;
}

/** The sentence with the answer filled in, for audio and the word page. */
export function filledSentence(s: Sentence): string {
  return s.text.replace(BLANK, answerInSentence(s));
}

/** [text before the blank, text after]. */
export function splitAtBlank(text: string): [string, string] {
  const i = text.indexOf(BLANK);
  return i < 0 ? [text, ''] : [text.slice(0, i), text.slice(i + BLANK.length)];
}

/** "due now", "due in 5h", "due tomorrow", "due in 12 days", "due in 3 months". */
export function dueLabel(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (!Number.isFinite(ms) || ms <= 0) return 'due now';
  const hours = Math.round(ms / HOUR);
  if (hours < 24) return `due in ${Math.max(1, hours)}h`;
  const days = Math.round(ms / DAY);
  if (days === 1) return 'due tomorrow';
  if (days < 30) return `due in ${days} days`;
  const months = Math.round(days / 30);
  return `due in ${months} month${months === 1 ? '' : 's'}`;
}

/** When a card comes back, short enough for a rating button: "10 min", "5 hours", "3 days", "2 months". */
export function intervalLabel(iso: string, now = Date.now()): string {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / 60000))} min`;
  if (ms < DAY) return plural(Math.round(ms / HOUR), 'hour');
  const days = Math.round(ms / DAY);
  if (days < 30) return plural(days, 'day');
  if (days < 365) return plural(Math.round(days / 30), 'month');
  return plural(Math.round(days / 365), 'year');
}

/**
 * The word's meaning, shown with the question so there is one word to recall
 * rather than any word that fits. Null when it would give the answer away
 * (a slang note that names the word, or a cognate like "animal").
 */
export function meaningCue(s: Sentence): string | null {
  const gloss = s.gloss.trim();
  if (!gloss) return null;
  const words = (t: string) => ` ${t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const text = words(gloss);
  return [s.answer, s.lemma, ...s.accepted].some(w => w.trim() && text.includes(words(w))) ? null : gloss;
}

/** How long until the next review, for "next review in 3 hours". */
export function untilLabel(ms: number): string {
  if (ms <= 0) return 'soon';
  if (ms < HOUR) return 'in less than an hour';
  const hours = Math.round(ms / HOUR);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.round(ms / DAY);
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}

/** "5m ago", "3h ago", "yesterday", "4 days ago", "3 weeks ago"; "—" when unknown. */
export function agoLabel(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—';
  const ms = now - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return '—';
  const minutes = Math.round(ms / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return `${Math.round(days / 7)} weeks ago`;
}

export function greetingFor(d: Date): string {
  const h = d.getHours();
  if (h < 12) return 'buenos días';
  if (h < 19) return 'buenas tardes';
  return 'buenas noches';
}
