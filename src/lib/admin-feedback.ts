/**
 * Server-only: visitor feedback for the admin pages. Feedback is written by
 * `submitFeedback` into the `feedback` collection; browsers can create but
 * never read it, so everything here goes through the Admin SDK.
 *
 * "New" means submitted after the admin last opened /admin/feedback. That
 * moment is kept per admin in `admin_state/{uid}.feedbackSeenAt` (ms).
 */
import { Timestamp } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/admin-auth';

export interface FeedbackItem {
  id: string;
  message: string;
  name?: string;
  email?: string;
  /** Set for special messages, e.g. a palabra cita account request. */
  kind?: string;
  /** ms since epoch; 0 when the server timestamp is missing. */
  submittedAt: number;
}

function stateDoc(uid: string) {
  return adminFirestore().collection('admin_state').doc(uid);
}

/** When this admin last opened the feedback page, in ms (0 = never). */
export async function feedbackSeenAt(uid: string): Promise<number> {
  const snap = await stateDoc(uid).get();
  const seen = snap.get('feedbackSeenAt');
  return typeof seen === 'number' ? seen : 0;
}

export async function markFeedbackSeen(uid: string, at: number = Date.now()): Promise<void> {
  await stateDoc(uid).set({ feedbackSeenAt: at }, { merge: true });
}

/** How many feedback messages arrived since this admin last looked. Never throws. */
export async function countNewFeedback(uid: string): Promise<number> {
  try {
    const seen = await feedbackSeenAt(uid);
    const snap = await adminFirestore()
      .collection('feedback')
      .where('submittedAt', '>', Timestamp.fromMillis(seen))
      .count()
      .get();
    return snap.data().count;
  } catch (err) {
    console.error('[admin] could not count new feedback:', err);
    return 0;
  }
}

export function toFeedbackItem(id: string, data: Record<string, unknown>): FeedbackItem {
  const ts = data.submittedAt;
  const submittedAt = ts instanceof Timestamp ? ts.toMillis() : typeof ts === 'number' ? ts : 0;
  return {
    id,
    message: typeof data.message === 'string' ? data.message : '',
    name: typeof data.name === 'string' && data.name ? data.name : undefined,
    email: typeof data.email === 'string' && data.email ? data.email : undefined,
    kind: typeof data.kind === 'string' && data.kind ? data.kind : undefined,
    submittedAt,
  };
}

export async function loadFeedback(limit = 200): Promise<FeedbackItem[]> {
  const snap = await adminFirestore()
    .collection('feedback')
    .orderBy('submittedAt', 'desc')
    .limit(limit)
    .get();
  return snap.docs.map((d) => toFeedbackItem(d.id, d.data()));
}
