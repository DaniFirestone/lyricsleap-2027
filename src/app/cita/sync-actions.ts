'use server';

import { adminFirestore } from '@/lib/admin-auth';
import { getCitaUser } from '@/lib/cita-beta';
import { isValidSyncItem, MAX_PUSH_ITEMS, type SyncItem } from '@/lib/cita/sync';
import { readItemsSince, storeItems, type PulledItems, type PullPage } from '@/lib/cita/sync-store';

/**
 * palabra cita sync for signed-in accounts (the admin and beta testers).
 * Everyone else keeps their citas on the device.
 */

export type CitaAccount = { uid: string; email: string } | null;

/** Who the citas sync with, or null (no sync) when signed out. */
export async function citaAccount(): Promise<CitaAccount> {
  const user = await getCitaUser();
  return user ? { uid: user.uid, email: user.email } : null;
}

export type PushResult = { kept: SyncItem[] } | { error: string };

/** Saves changes to the account; returns any newer versions the account kept instead. */
export async function pushCitaItems(uid: string, incoming: unknown[]): Promise<PushResult> {
  const user = await getCitaUser();
  if (!user || user.uid !== uid) return { error: 'Not signed in.' };
  if (!Array.isArray(incoming) || incoming.length > MAX_PUSH_ITEMS || !incoming.every(isValidSyncItem)) {
    return { error: 'Some changes could not be read.' };
  }
  try {
    return { kept: await storeItems(adminFirestore(), uid, incoming) };
  } catch (err) {
    console.error('[cita-sync] push failed', err);
    return { error: 'Could not save to your account.' };
  }
}

export type PullResult = PulledItems | { error: string };

/** Account changes after `since`; pass `after` back for the next page. */
export async function pullCitaItems(uid: string, since: number, after?: PullPage | null): Promise<PullResult> {
  const user = await getCitaUser();
  if (!user || user.uid !== uid) return { error: 'Not signed in.' };
  try {
    return await readItemsSince(adminFirestore(), uid, since, after);
  } catch (err) {
    console.error('[cita-sync] pull failed', err);
    return { error: 'Could not read your account.' };
  }
}
