/**
 * What the admin's phone widget shows: counts only. The address that serves
 * this is public (a widget can't sign in), so never add message text, names,
 * emails, lyrics or error details here.
 */

/** Days are counted in the admin's time zone, whatever zone the server runs in. */
export const WIDGET_TIME_ZONE = 'America/Los_Angeles';
export const WIDGET_DAYS = 28;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface WidgetSummary {
  /** Feedback that arrived since the admin last opened /admin/feedback. */
  newFeedback: number;
  /** Songs visitors submitted that the admin hasn't approved or declined yet. */
  songsWaiting: number;
  /** AI calls that failed today. */
  aiErrorsToday: number;
  /** Feedback per day, oldest first; the last entry is today. */
  days: { date: string; feedback: number }[];
}

/** Calendar date of a moment, as YYYY-MM-DD. */
export function dateKey(ms: number, timeZone: string = WIDGET_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

/** The last `count` calendar dates, oldest first. Steps in UTC days, so clock changes don't matter. */
export function lastDates(now: number, count: number = WIDGET_DAYS, timeZone: string = WIDGET_TIME_ZONE): string[] {
  const today = Date.parse(`${dateKey(now, timeZone)}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) =>
    new Date(today - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10),
  );
}

export function buildWidgetSummary(input: {
  now: number;
  newFeedback: number;
  songsWaiting: number;
  feedbackTimes: number[];
  aiErrorTimes: number[];
}): WidgetSummary {
  const perDay = new Map<string, number>();
  for (const at of input.feedbackTimes) {
    const key = dateKey(at);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }
  const today = dateKey(input.now);
  return {
    newFeedback: input.newFeedback,
    songsWaiting: input.songsWaiting,
    aiErrorsToday: input.aiErrorTimes.filter((at) => dateKey(at) === today).length,
    days: lastDates(input.now).map((date) => ({ date, feedback: perDay.get(date) ?? 0 })),
  };
}
