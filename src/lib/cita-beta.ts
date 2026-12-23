/**
 * Server-only: palabra cita beta accounts. A visitor's account uses the same
 * Firebase session cookie as the admin sign-in, but `getAdmin()` still checks
 * the admin allowlist, so a beta account never opens /admin.
 */
import { cookies } from 'next/headers';
import { FieldValue } from 'firebase-admin/firestore';
import { adminAllowlist, adminAuth, adminFirestore } from '@/lib/admin-auth';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-allowlist';
import { betaDocId, normalizeEmail, OPEN_TO_EVERYONE, parseBetaEmails } from '@/lib/cita-beta-rules';

export interface CitaUser {
  uid: string;
  email: string;
  isAdmin: boolean;
}

function betaCollection() {
  return adminFirestore().collection('cita_beta');
}

/** May this verified email have a palabra cita account? */
export async function isCitaBetaMember(email: string): Promise<boolean> {
  const e = normalizeEmail(email);
  if (adminAllowlist().includes(e)) return true;
  const listed = parseBetaEmails(process.env.CITA_BETA_EMAILS);
  if (listed.includes(OPEN_TO_EVERYONE) || listed.includes(e)) return true;
  const snap = await betaCollection().doc(betaDocId(e)).get();
  return snap.exists;
}

/** The signed-in palabra cita account, or null (signed out, not verified, or no longer in the beta). */
export async function getCitaUser(): Promise<CitaUser | null> {
  const store = await cookies();
  const cookie = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const claims = await adminAuth().verifySessionCookie(cookie, true);
    if (!claims.email || claims.email_verified !== true) return null;
    if (!(await isCitaBetaMember(claims.email))) return null;
    const email = normalizeEmail(claims.email);
    return { uid: claims.uid, email, isAdmin: adminAllowlist().includes(email) };
  } catch {
    return null;
  }
}

/** Emails the admin gave access to in /admin. */
export async function loadBetaEmails(): Promise<Set<string>> {
  const snap = await betaCollection().get();
  return new Set(snap.docs.map(d => normalizeEmail(String(d.get('email') ?? decodeURIComponent(d.id)))));
}

export async function grantBetaAccess(email: string, grantedBy: string): Promise<void> {
  const e = normalizeEmail(email);
  await betaCollection().doc(betaDocId(e)).set({ email: e, grantedBy, grantedAt: FieldValue.serverTimestamp() });
}

export async function removeBetaAccess(email: string): Promise<void> {
  await betaCollection().doc(betaDocId(email)).delete();
}
