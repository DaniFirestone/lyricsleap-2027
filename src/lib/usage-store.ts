/** Server-only: the daily usage totals in Firestore, `usage_counts/{YYYY-MM-DD}`. */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { dateKey, lastDates } from '@/lib/admin-widget-summary';
import { USAGE_DAYS, USAGE_TIME_ZONE, type UsageDay } from '@/lib/usage-counts';

const days = (db: Firestore) => db.collection('usage_counts');

const increments = (totals: Record<string, number>) =>
  Object.fromEntries(Object.entries(totals).map(([key, n]) => [key, FieldValue.increment(n)]));

export async function addUsage(db: Firestore, usage: UsageDay, now = Date.now()): Promise<void> {
  const update = Object.fromEntries(
    Object.entries(usage)
      .filter(([, totals]) => Object.keys(totals).length > 0)
      .map(([part, totals]) => [part, increments(totals)]),
  );
  if (Object.keys(update).length === 0) return;
  await days(db).doc(dateKey(now, USAGE_TIME_ZONE)).set(update, { merge: true });
}

/** The last 28 days, oldest first, ending today. Days without visits are empty. */
export async function loadUsage(db: Firestore, now = Date.now()): Promise<UsageDay[]> {
  const refs = lastDates(now, USAGE_DAYS, USAGE_TIME_ZONE).map((date) => days(db).doc(date));
  const snaps = await db.getAll(...refs);
  return snaps.map((snap) => ({ events: {}, songs: {}, languages: {}, ...(snap.data() as Partial<UsageDay> | undefined) }));
}
