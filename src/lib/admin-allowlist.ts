/**
 * Who may open the admin area. Pure helpers (no Firebase imports) so they can
 * be unit tested; the server-side check lives in `admin-auth.ts`.
 *
 * The allowlist comes from the `ADMIN_EMAILS` environment variable
 * (comma-separated), set on the App Hosting backend rather than in the repo,
 * which is public.
 */

export const ADMIN_SESSION_COOKIE = '__session';
/** How long an admin stays signed in. Firebase allows 5 minutes to 14 days. */
export const ADMIN_SESSION_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;
/** A sign-in must be this fresh to be turned into a session cookie. */
export const MAX_SIGN_IN_AGE_SECONDS = 5 * 60;

export function parseAdminEmails(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0 && e.includes('@'));
}

export interface AdminClaims {
  email?: string;
  email_verified?: boolean;
}

/** True only for a verified email on the allowlist. An empty allowlist admits no one. */
export function isAllowedAdmin(claims: AdminClaims | null | undefined, allowlist: string[]): boolean {
  if (!claims?.email || claims.email_verified !== true) return false;
  return allowlist.includes(claims.email.trim().toLowerCase());
}
