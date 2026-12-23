'use client';

import Link from 'next/link';
import { useCitaSync } from '@/hooks/use-cita-sync';

/** Small "signed in / not signed in" mark for palabra cita headers; links to the account settings. */
export function CitaAccountStatus() {
  const { account } = useCitaSync();
  if (account === undefined) return <span className="w-[90px]" aria-hidden />;
  const name = account ? account.email.split('@')[0] : null;
  return (
    <Link
      href="/cita/settings#account"
      className="flex items-center gap-1.5 text-[12px] tracking-[0.04em] text-cita-ink-2 hover:text-cita-ink"
      title={account ? `Signed in as ${account.email}. Your citas sync to your account.` : 'Not signed in. Your citas are saved on this device only.'}
    >
      <span
        aria-hidden
        className={account ? 'h-1.5 w-1.5 rounded-full bg-cita-success' : 'h-1.5 w-1.5 rounded-full border border-cita-ink-3'}
      />
      {account ? <span>signed in · {name}</span> : <span>not signed in</span>}
    </Link>
  );
}
