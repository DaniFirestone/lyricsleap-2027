'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { refreshCitaAccount, startCitaSync } from '@/hooks/use-cita-sync';

/**
 * Starts the palabra cita account sync once per tab, and checks the account
 * again on entering palabra cita (e.g. after signing in at /admin). Renders nothing.
 */
export function CitaSync() {
  const pathname = usePathname();
  const inCita = pathname?.startsWith('/cita') ?? false;
  useEffect(() => {
    if (inCita) void refreshCitaAccount();
    else startCitaSync();
  }, [inCita]);
  return null;
}
