import { NextResponse, type NextRequest } from 'next/server';
import { adminAllowlist, adminAuth } from '@/lib/admin-auth';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_MS,
  MAX_SIGN_IN_AGE_SECONDS,
  isAllowedAdmin,
} from '@/lib/admin-allowlist';
import { isAllowedSignInOrigin } from '@/lib/admin-origin';

export const dynamic = 'force-dynamic';

/**
 * Exchanges a fresh Firebase ID token for a session cookie, only for an
 * allowlisted admin. Anyone else gets a 403 and no cookie.
 */
export async function POST(req: NextRequest) {
  // Same-origin only, so another site can't sign someone in here.
  if (!isAllowedSignInOrigin(req.headers.get('origin'), req.nextUrl.origin)) {
    return NextResponse.json({ error: 'Bad origin' }, { status: 403 });
  }

  let idToken: unknown;
  try {
    ({ idToken } = await req.json());
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  if (typeof idToken !== 'string' || !idToken) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }

  const allowlist = adminAllowlist();
  if (allowlist.length === 0) {
    return NextResponse.json(
      { error: 'Admin access is not set up yet: ADMIN_EMAILS is empty on the server.' },
      { status: 503 },
    );
  }

  try {
    const claims = await adminAuth().verifyIdToken(idToken, true);
    if (!isAllowedAdmin(claims, allowlist)) {
      return NextResponse.json({ error: 'This account is not an admin.' }, { status: 403 });
    }
    if (Date.now() / 1000 - claims.auth_time > MAX_SIGN_IN_AGE_SECONDS) {
      return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
    }
    const sessionCookie = await adminAuth().createSessionCookie(idToken, { expiresIn: ADMIN_SESSION_MAX_AGE_MS });
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: ADMIN_SESSION_MAX_AGE_MS / 1000,
    });
    return res;
  } catch (err) {
    console.error('[admin] sign-in failed:', err);
    return NextResponse.json({ error: 'Sign-in could not be verified.' }, { status: 401 });
  }
}

/** Signs the admin out on this device and revokes their other sessions. */
export async function DELETE(req: NextRequest) {
  const cookie = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (cookie) {
    try {
      const claims = await adminAuth().verifySessionCookie(cookie);
      await adminAuth().revokeRefreshTokens(claims.sub);
    } catch {
      // Expired or invalid: clearing the cookie is enough.
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  return res;
}
