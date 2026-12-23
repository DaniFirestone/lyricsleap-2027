"use client";

import { useEffect, useState } from 'react';
import { readPrintHash } from '@/lib/url-state';
import { PRINT_PREPARING_HASH } from '@/lib/print-song';

export type PrintState<T> = T | 'loading' | 'preparing' | 'missing';

/**
 * What the app sent to a print tab. It arrives in the URL hash; move it to
 * session storage and clean the address, because browsers print the address
 * at the foot of the page. The saved copy survives a reload.
 */
function readPrintData<T>(storageKey: string): PrintState<T> {
  const { hash, pathname } = window.location;
  if (hash === PRINT_PREPARING_HASH) return 'preparing';
  const fromHash = readPrintHash<T>(hash);
  if (fromHash) {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(fromHash));
      window.history.replaceState(null, '', pathname);
    } catch {
      // No storage: keep the data in the address so a reload still works.
    }
    return fromHash;
  }
  if (hash) return 'missing';
  try {
    const saved = sessionStorage.getItem(storageKey);
    return saved ? (JSON.parse(saved) as T) : 'missing';
  } catch {
    return 'missing';
  }
}

/**
 * Data for a print page, and the tab title to go with it (browsers suggest it
 * as the PDF's file name). `toTitle` must be a stable function.
 */
export function usePrintData<T extends object>(storageKey: string, toTitle: (data: T) => string): PrintState<T> {
  const [data, setData] = useState<PrintState<T>>('loading');

  useEffect(() => {
    const load = () => setData(readPrintData<T>(storageKey));
    load();
    // The app opens the song sheet's tab right away and fills in the hash once the translation is ready.
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, [storageKey]);

  useEffect(() => {
    if (typeof data !== 'object') return;
    const title = toTitle(data);
    const apply = () => {
      if (document.title !== title) document.title = title;
    };
    apply();
    // Next.js puts the site's own title back once the page has loaded.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [data, toTitle]);

  return data;
}
