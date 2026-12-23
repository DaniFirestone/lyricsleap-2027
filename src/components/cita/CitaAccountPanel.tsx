'use client';

import { useState } from 'react';
import { requestCitaAccount } from '@/app/cita/account-actions';
import { refreshCitaAccount, syncCitasNow, useCitaSync } from '@/hooks/use-cita-sync';
import { agoLabel } from '@/lib/cita/format';

/** Google sign-in for palabra cita, loaded on click. Returns the ID token; the browser keeps no Firebase session. */
async function googleIdToken(): Promise<string> {
  const [{ app }, { getAuth, GoogleAuthProvider, signInWithPopup, inMemoryPersistence, setPersistence, signOut }] =
    await Promise.all([import('@/lib/firebase'), import('firebase/auth')]);
  const auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const { user } = await signInWithPopup(auth, provider);
  const token = await user.getIdToken();
  await signOut(auth);
  return token;
}

function signInError(err: unknown): string | null {
  const code = (err as { code?: string })?.code;
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  if (code === 'auth/popup-blocked') return 'Your browser blocked the sign-in window. Allow pop-ups and try again.';
  return err instanceof Error ? err.message : 'Sign-in failed.';
}

const label = 'text-[13px] tracking-[0.06em] text-cita-ink-3';
const link = 'underline underline-offset-4 decoration-cita-rule-2 hover:text-cita-ink';

/**
 * The account part of palabra cita settings (beta): who is signed in, sign
 * in / out, and "ask for an account" for visitors who aren't in the beta yet.
 */
export function CitaAccountPanel() {
  const sync = useCitaSync();
  const account = sync.account;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notInBeta, setNotInBeta] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const idToken = await googleIdToken();
      const res = await fetch('/api/cita/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403 && body.error === 'not-in-beta') {
        setNotInBeta(body.email ?? '');
        setAsking(true);
        return;
      }
      if (!res.ok) throw new Error(body.error || 'Sign-in failed.');
      setNotInBeta(null);
      await refreshCitaAccount();
    } catch (err) {
      setError(signInError(err));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    await fetch('/api/cita/session', { method: 'DELETE' }).catch(() => {});
    await refreshCitaAccount();
    setBusy(false);
  }

  return (
    <section aria-labelledby="cita-account" className="space-y-3">
      <h2 id="cita-account" className={`font-cita-sans font-normal ${label}`}>
        Account <span className="ml-1 rounded-sm border border-cita-rule px-1 py-px text-[13px]">beta</span>
      </h2>

      {account === undefined ? (
        <p className="text-[14px] text-cita-ink-3">Checking…</p>
      ) : account ? (
        <>
          <p className="flex items-center gap-2 font-cita-serif text-[16px]">
            <span aria-hidden className="h-2 w-2 rounded-full bg-cita-success" />
            Signed in as {account.email}
          </p>
          <p className="text-[13px] leading-snug text-cita-ink-2">
            Your citas sync to this account, so they follow you to any device where you sign in.
          </p>
          <p className={label} aria-live="polite">
            {sync.phase === 'syncing'
              ? 'Syncing…'
              : sync.phase === 'error'
                ? `Not synced: ${sync.error}`
                : sync.lastSyncedAt
                  ? `Synced ${agoLabel(new Date(sync.lastSyncedAt).toISOString())}.`
                  : ''}{' '}
            {sync.phase !== 'syncing' && (
              <button type="button" onClick={() => void syncCitasNow()} className={link}>
                Sync now
              </button>
            )}
          </p>
          <button type="button" disabled={busy} onClick={signOut} className={`text-[14px] text-cita-ink-2 ${link}`}>
            Sign out
          </button>
          <p className={label}>Signing out keeps your citas on this device.</p>
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 font-cita-serif text-[16px]">
            <span aria-hidden className="h-2 w-2 rounded-full border border-cita-ink-3" />
            Not signed in
          </p>
          <p className="text-[13px] leading-snug text-cita-ink-2">
            Your citas are saved only in this browser on this device. Accounts are in beta: with one, your citas
            follow you to any device.
          </p>
          {notInBeta !== null ? (
            <p className="text-[13px] text-cita-ink">
              {notInBeta ? `${notInBeta} doesn’t have an account yet.` : 'That Google account doesn’t have an account yet.'}{' '}
              Ask for one below.
            </p>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={signIn}
              className="rounded-xl bg-cita-accent px-5 py-2.5 text-[14px] font-semibold text-cita-on-accent hover:opacity-90 disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign in with Google'}
            </button>
          )}
          {error && <p className="text-[13px] text-cita-error">{error}</p>}
          {!asking ? (
            <p className="text-[13px] text-cita-ink-2">
              No account yet?{' '}
              <button type="button" onClick={() => setAsking(true)} className={link}>
                Ask for one
              </button>
            </p>
          ) : (
            <AccountRequestForm initialEmail={notInBeta ?? ''} />
          )}
        </>
      )}

      <details className="text-[13px] text-cita-ink-2">
        <summary className="cursor-pointer text-cita-ink-3 hover:text-cita-ink">What an account saves</summary>
        <p className="mt-2 leading-snug">
          Your email address, the citas you saved from songs (the lyric line and the word you picked), your review
          history and these settings. Nothing else. Without an account, all of this stays in this browser and is
          never sent to us.
        </p>
      </details>
    </section>
  );
}

function AccountRequestForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  if (state === 'sent') {
    return (
      <p className="rounded-md border border-cita-rule p-3 text-[13px] text-cita-ink" role="status">
        Thanks, your request is in. You&apos;ll hear back at {email}. Once you&apos;re in, sign in here with that Google
        account.
      </p>
    );
  }

  const field =
    'w-full rounded-md border border-cita-rule bg-transparent px-3 py-2 text-[14px] text-cita-ink placeholder:text-cita-ink-3 focus:border-cita-ink-3 focus:outline-none';

  return (
    <form
      className="space-y-2 rounded-md border border-cita-rule p-3"
      onSubmit={async e => {
        e.preventDefault();
        setState('sending');
        setError(null);
        const res = await requestCitaAccount({ email, name, note });
        if ('error' in res) {
          setError(res.error);
          setState('idle');
        } else {
          setState('sent');
        }
      }}
    >
      <p className="text-[13px] text-cita-ink-2">Ask for an account. Use the email of the Google account you&apos;ll sign in with.</p>
      <label className="block">
        <span className="sr-only">Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="you@gmail.com"
          className={field}
          autoComplete="email"
        />
      </label>
      <label className="block">
        <span className="sr-only">Name (optional)</span>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Name (optional)" className={field} autoComplete="name" />
      </label>
      <label className="block">
        <span className="sr-only">Anything else (optional)</span>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Anything else (optional)"
          rows={2}
          maxLength={1000}
          className={field}
        />
      </label>
      {error && <p className="text-[13px] text-cita-error">{error}</p>}
      <button
        type="submit"
        disabled={state === 'sending'}
        className="rounded-md border border-cita-ink-3 px-4 py-1.5 text-[14px] text-cita-ink hover:bg-cita-paper-2 disabled:opacity-60"
      >
        {state === 'sending' ? 'Sending…' : 'Send request'}
      </button>
    </form>
  );
}
