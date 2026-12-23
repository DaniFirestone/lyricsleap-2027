import { NextResponse, type NextRequest } from 'next/server';
import { adminAuth } from '@/lib/admin-auth';
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE_MS, MAX_SIGN_IN_AGE_SECONDS } from '@/lib/admin-allowlist';
import { isAllowedSignInOrigin } from '@/lib/admin-origin';
import { isCitaBetaMember } from '@/lib/cita-beta';

export const dynamic = 'force-dynamic';

/**
 * palabra cita sign-in (beta). Exchanges a fresh Google ID token for the
 * site's session cookie, only for an account in the beta. Anyone else gets
 * a 403 with their email, so the page can offer to ask for an account.
 */
export async function POST(req: NextRequest) {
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
  try {
    const claims = await adminAuth().verifyIdToken(idToken, true);
    if (!claims.email || claims.email_verified !== true) {
      return NextResponse.json({ error: 'This Google account has no verified email.' }, { status: 403 });
    }
    if (!(await isCitaBetaMember(claims.email))) {
      return NextResponse.json({ error: 'not-in-beta', email: claims.email }, { status: 403 });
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
    console.error('[cita] sign-in failed:', err);
    return NextResponse.json({ error: 'Sign-in could not be verified.' }, { status: 401 });
  }
}

/** Signs out on this device. Citas stay on the device. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  return res;
}
