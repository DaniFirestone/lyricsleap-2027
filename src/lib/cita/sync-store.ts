import { FieldPath, type Firestore } from 'firebase-admin/firestore';
import { incomingWins, type SyncItem } from './sync';

/**
 * Firestore side of the palabra cita sync: items at
 * cita_accounts/{uid}/items/{id}. Server only (Admin SDK); the Firestore
 * rules close this collection to browsers.
 */

export const PULL_PAGE = 500;

function itemsOf(db: Firestore, uid: string) {
  return db.collection('cita_accounts').doc(uid).collection('items');
}

const docId = (id: string) => encodeURIComponent(id);

function toItem(d: FirebaseFirestore.DocumentData): SyncItem {
  return { id: d.id, kind: d.kind, json: d.json ?? '', updatedAt: d.updatedAt ?? 0, deleted: !!d.deleted };
}

/** Stores each item unless the account has a newer version; returns the newer versions it kept. */
export async function storeItems(db: Firestore, uid: string, incoming: SyncItem[]): Promise<SyncItem[]> {
  if (incoming.length === 0) return [];
  const col = itemsOf(db, uid);
  const refs = incoming.map(it => col.doc(docId(it.id)));
  return db.runTransaction(async tx => {
    const kept: SyncItem[] = [];
    const snaps = await tx.getAll(...refs);
    const syncedAt = Date.now();
    snaps.forEach((snap, i) => {
      const it = incoming[i];
      const stored = snap.exists ? toItem(snap.data()!) : null;
      if (incomingWins(it, stored)) {
        const { id, kind, json, updatedAt, deleted } = it;
        tx.set(refs[i], { id, kind, json, updatedAt, deleted, syncedAt });
      } else if (stored) {
        kept.push(stored);
      }
    });
    return kept;
  });
}

/** Where the next page starts: after this item. */
export interface PullPage {
  syncedAt: number;
  docId: string;
}

export interface PulledItems {
  items: SyncItem[];
  /** Server time of the newest item returned (or `since`). */
  cursor: number;
  next: PullPage | null;
}

/** Items stored after `since` (server time), oldest first, a page at a time. */
export async function readItemsSince(
  db: Firestore,
  uid: string,
  since: number,
  after?: PullPage | null,
  pageSize = PULL_PAGE,
): Promise<PulledItems> {
  let q = itemsOf(db, uid)
    .where('syncedAt', '>', Number.isFinite(since) ? since : 0)
    .orderBy('syncedAt')
    .orderBy(FieldPath.documentId());
  if (after) q = q.startAfter(after.syncedAt, after.docId);
  const snap = await q.limit(pageSize).get();
  let cursor = since;
  const items: SyncItem[] = [];
  for (const doc of snap.docs) {
    const d = doc.data();
    items.push(toItem(d));
    cursor = Math.max(cursor, d.syncedAt ?? 0);
  }
  const last = snap.docs[snap.docs.length - 1];
  const next = snap.size === pageSize && last ? { syncedAt: last.data().syncedAt ?? 0, docId: last.id } : null;
  return { items, cursor, next };
}
