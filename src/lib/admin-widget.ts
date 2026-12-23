/** Server-only: reads the counts for the admin's phone widget from Firestore. */
import { Timestamp } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/admin-auth';
import { buildWidgetSummary, WIDGET_DAYS, type WidgetSummary } from '@/lib/admin-widget-summary';

const DAY_MS = 24 * 60 * 60 * 1000;
/** The address is public, so repeated requests must not turn into repeated Firestore reads. */
const CACHE_MS = 60 * 1000;

let cached: { at: number; summary: Promise<WidgetSummary> } | null = null;

async function readSummary(now: number): Promise<WidgetSummary> {
  const db = adminFirestore();
  const feedback = db.collection('feedback');

  const states = await db.collection('admin_state').select('feedbackSeenAt').get();
  const seenAt = states.docs.reduce((latest, doc) => {
    const seen = doc.get('feedbackSeenAt');
    return typeof seen === 'number' ? Math.max(latest, seen) : latest;
  }, 0);

  const [newCount, songCount, recent, calls] = await Promise.all([
    feedback.where('submittedAt', '>', Timestamp.fromMillis(seenAt)).count().get(),
    // Public song submissions wait in `songs` with this status until the admin decides.
    // Until that form exists nothing has it, so the count is 0. The admin's own drafts don't count.
    db.collection('songs').where('status', '==', 'waiting').count().get(),
    feedback
      .where('submittedAt', '>', Timestamp.fromMillis(now - (WIDGET_DAYS + 1) * DAY_MS))
      .orderBy('submittedAt', 'desc')
      .select('submittedAt')
      .limit(1000)
      .get(),
    // 25 hours covers "today" on the day the clocks go back.
    db
      .collection('ai_audit_logs')
      .where('timestamp', '>', now - 25 * 60 * 60 * 1000)
      .orderBy('timestamp', 'desc')
      .select('timestamp', 'error')
      .limit(1000)
      .get(),
  ]);

  return buildWidgetSummary({
    now,
    newFeedback: newCount.data().count,
    songsWaiting: songCount.data().count,
    feedbackTimes: recent.docs
      .map((doc) => doc.get('submittedAt'))
      .filter((at): at is Timestamp => at instanceof Timestamp)
      .map((at) => at.toMillis()),
    aiErrorTimes: calls.docs.filter((doc) => Boolean(doc.get('error'))).map((doc) => doc.get('timestamp') as number),
  });
}

export function loadWidgetSummary(now: number = Date.now()): Promise<WidgetSummary> {
  if (cached && now - cached.at < CACHE_MS) return cached.summary;
  const summary = readSummary(now);
  // A failure is kept for the same minute, so an outage isn't hammered either.
  cached = { at: now, summary };
  return summary;
}
