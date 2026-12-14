'use client';

import { useEffect } from 'react';
import { startCitaSync } from '@/hooks/use-cita-sync';

/** Starts the palabra cita account sync once per tab. Renders nothing. */
export function CitaSync() {
  useEffect(() => {
    startCitaSync();
  }, []);
  return null;
}
