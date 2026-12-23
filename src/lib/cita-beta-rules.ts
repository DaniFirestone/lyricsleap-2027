/**
 * palabra cita beta accounts: pure rules, no Firebase imports, so they can be
 * unit tested. The server side lives in `cita-beta.ts`.
 *
 * Who may have an account during the beta: the admins, anyone the admin gave
 * access to in /admin (a doc in `cita_beta`), and anyone listed in the
 * `CITA_BETA_EMAILS` environment variable. Setting it to `*` opens sign-up to
 * every verified Google account.
 */

export const OPEN_TO_EVERYONE = '*';

export function parseBetaEmails(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(e => e === OPEN_TO_EVERYONE || (e.length > 0 && e.includes('@')));
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Firestore doc id for an email in `cita_beta` (emails can't hold a slash, but be safe). */
export function betaDocId(email: string): string {
  return encodeURIComponent(normalizeEmail(email));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AccountRequestInput {
  email: string;
  name?: string;
  note?: string;
}

export type AccountRequestCheck = { ok: true; value: Required<AccountRequestInput> } | { ok: false; error: string };

/** Checks an "ask for an account" form before it is saved. */
export function checkAccountRequest(input: unknown): AccountRequestCheck {
  if (typeof input !== 'object' || input === null) return { ok: false, error: 'Please add your email.' };
  const v = input as Record<string, unknown>;
  const email = typeof v.email === 'string' ? normalizeEmail(v.email) : '';
  if (!EMAIL.test(email) || email.length > 254) return { ok: false, error: 'Please check your email address.' };
  const name = typeof v.name === 'string' ? v.name.trim().slice(0, 100) : '';
  const note = typeof v.note === 'string' ? v.note.trim() : '';
  if (note.length > 1000) return { ok: false, error: 'Please keep the note under 1,000 characters.' };
  return { ok: true, value: { email, name, note } };
}

/** The feedback message the admin reads for an account request. */
export function accountRequestMessage(note: string): string {
  return note ? `Asked for a palabra cita account.\n\n${note}` : 'Asked for a palabra cita account.';
}

export const ACCOUNT_REQUEST_KIND = 'cita-account-request';
