'use server';

import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminFirestore } from '@/lib/admin-auth';
import { ACCOUNT_REQUEST_KIND, accountRequestMessage, checkAccountRequest } from '@/lib/cita-beta-rules';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * "Ask for an account": saved as feedback, so it shows in /admin (and on the
 * admin's phone widget), where the admin can give access with one click.
 * A second request from the same email within a day is not saved again.
 */
export async function requestCitaAccount(input: unknown): Promise<{ ok: true } | { error: string }> {
  const checked = checkAccountRequest(input);
  if (!checked.ok) return { error: checked.error };
  const { email, name, note } = checked.value;
  try {
    const feedback = adminFirestore().collection('feedback');
    // Equality filters only, so no composite index is needed.
    const earlier = await feedback
      .where('kind', '==', ACCOUNT_REQUEST_KIND)
      .where('email', '==', email)
      .limit(20)
      .get()
      .catch(() => null);
    const since = Date.now() - DAY_MS;
    const recent = earlier?.docs.some(d => {
      const at = d.get('submittedAt');
      return at instanceof Timestamp && at.toMillis() > since;
    });
    if (recent) return { ok: true };
    await feedback.add({
      kind: ACCOUNT_REQUEST_KIND,
      email,
      name,
      message: accountRequestMessage(note),
      submittedAt: FieldValue.serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    console.error('[cita] account request failed:', err);
    return { error: 'Could not send your request. Please try again.' };
  }
}
