import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';

export type PanelName = 'triage' | 'suggested' | 'deepdive';
const PANELS: readonly PanelName[] = ['triage', 'suggested', 'deepdive'];

export function isPanelName(s: string | null | undefined): s is PanelName {
  return !!s && (PANELS as readonly string[]).includes(s);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(s: string): Uint8Array | null {
  try {
    const pad = (4 - (s.length % 4)) % 4;
    const padded = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

// Compressed payloads are prefixed with 'z' to distinguish from old uncompressed links.
const COMPRESSED_PREFIX = 'z';

export function encodeHashPayload(data: unknown): string {
  const compressed = deflateSync(strToU8(JSON.stringify(data)));
  return COMPRESSED_PREFIX + bytesToBase64Url(compressed);
}

export function decodeHashPayload<T>(s: string): T | null {
  try {
    if (s.startsWith(COMPRESSED_PREFIX)) {
      const bytes = base64UrlToBytes(s.slice(COMPRESSED_PREFIX.length));
      if (!bytes) return null;
      const json = strFromU8(inflateSync(bytes));
      return JSON.parse(json) as T;
    }
    // Legacy: uncompressed base64url (old share links)
    const bytes = base64UrlToBytes(s);
    if (!bytes) return null;
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export interface SharedContentPayload {
  text: string;
  title?: string;
  artist?: string;
  language: string;
  languages?: string;
}

// Approximate URL-length cap for hash shares. Most browsers/tools accept >2000 chars,
// but clients (iMessage, some email) truncate around 2000. Keep a safety margin.
export const SHARE_URL_SOFT_CAP = 1800;

export function buildContentShareHash(payload: SharedContentPayload): string {
  return `#s=${encodeHashPayload(payload)}`;
}

export function readContentShareHash(hash: string): SharedContentPayload | null {
  if (!hash.startsWith('#s=')) return null;
  const payload = decodeHashPayload<SharedContentPayload>(hash.slice(3));
  if (!payload || typeof payload.text !== 'string' || typeof payload.language !== 'string') return null;
  return payload;
}

export interface SharedDeckEntry {
  term: string;
  translation?: string;
  explanation: string;
  usageExamples?: string[];
}

export interface SharedDeckPayload {
  cards: SharedDeckEntry[];
}

export function buildDeckShareHash(payload: SharedDeckPayload): string {
  return `#d=${encodeHashPayload(payload)}`;
}

export function readDeckShareHash(hash: string): SharedDeckPayload | null {
  // Hash may be "#d=..." alone or combined as "#s=...&d=..." — scan for the d= segment.
  const trimmed = hash.startsWith('#') ? hash.slice(1) : hash;
  const part = trimmed.split('&').find(p => p.startsWith('d='));
  if (!part) return null;
  const payload = decodeHashPayload<SharedDeckPayload>(part.slice(2));
  if (!payload || !Array.isArray(payload.cards)) return null;
  const cards = payload.cards.filter(
    (c): c is SharedDeckEntry =>
      !!c && typeof c.term === 'string' && typeof c.explanation === 'string',
  );
  return { cards };
}

const PRINT_HASH_PREFIX = '#data=';

export function buildPrintHash(data: unknown): string {
  return `${PRINT_HASH_PREFIX}${encodeHashPayload(data)}`;
}

export function readPrintHash<T>(hash: string): T | null {
  if (!hash.startsWith(PRINT_HASH_PREFIX)) return null;
  return decodeHashPayload<T>(hash.slice(PRINT_HASH_PREFIX.length));
}
