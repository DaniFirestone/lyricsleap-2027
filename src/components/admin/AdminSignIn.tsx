"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Google sign-in for the admin page only. The Firebase Auth SDK is loaded on
 * click, so regular visitors never download it. The browser keeps no Firebase
 * session: the ID token is exchanged for an httpOnly cookie on the server,
 * which decides whether the account is an admin.
 */
export function AdminSignIn() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const [{ app }, { getAuth, GoogleAuthProvider, signInWithPopup, inMemoryPersistence, setPersistence, signOut }] =
        await Promise.all([import('@/lib/firebase'), import('firebase/auth')]);
      const auth = getAuth(app);
      await setPersistence(auth, inMemoryPersistence);
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const { user } = await signInWithPopup(auth, provider);
      const idToken = await user.getIdToken();
      await signOut(auth);

      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Sign-in failed.');
      }
      router.refresh();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError(null);
      } else if (code === 'auth/unauthorized-domain') {
        setError('This web address is not on the Firebase Auth authorized domains list yet.');
      } else if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setError('Google sign-in is not turned on in Firebase Authentication yet.');
      } else {
        setError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto mt-24 max-w-sm space-y-6 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
        <Lock className="h-6 w-6 text-primary" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold font-headline">Admin</h1>
        <p className="text-sm text-muted-foreground">Sign in with the admin Google account.</p>
      </div>
      <Button onClick={signIn} disabled={busy} className="w-full">
        {busy ? 'Signing in…' : 'Sign in with Google'}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function AdminSignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => {});
        router.push('/admin');
        router.refresh();
      }}
    >
      Sign out
    </Button>
  );
}
