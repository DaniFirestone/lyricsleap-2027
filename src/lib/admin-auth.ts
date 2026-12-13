/**
 * Server-only admin check. Visitors never sign in; only the admin pages use
 * Firebase Auth, and every admin page, route and action calls `getAdmin()`
 * (or `requireAdmin()`) on the server before reading anything private.
 */
import { cookies } from 'next/headers';
import { initializeApp, applicationDefault, getApps, getApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { ADMIN_SESSION_COOKIE, isAllowedAdmin, parseAdminEmails } from '@/lib/admin-allowlist';

const PROJECT_ID = 'lyricsleap-2027';

function adminApp(): App {
  return getApps().length ? getApp() : initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
}

export function adminAuth() {
  return getAuth(adminApp());
}

export function adminFirestore() {
  return getFirestore(adminApp());
}

export function adminAllowlist(): string[] {
  return parseAdminEmails(process.env.ADMIN_EMAILS);
}

export interface AdminUser {
  uid: string;
  email: string;
}

/** The signed-in admin, or null for anyone else (including a valid user not on the allowlist). */
export async function getAdmin(): Promise<AdminUser | null> {
  const store = await cookies();
  const cookie = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const claims = await adminAuth().verifySessionCookie(cookie, true);
    if (!isAllowedAdmin(claims, adminAllowlist())) return null;
    return { uid: claims.uid, email: claims.email! };
  } catch {
    return null;
  }
}

export class NotAdminError extends Error {
  constructor() {
    super('Not signed in as admin');
  }
}

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) throw new NotAdminError();
  return admin;
}
