import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/admin/session/route';

// Behind App Hosting the server sees an internal address, not the public one.
const SERVER = 'https://0.0.0.0:8080';

async function signIn(origin?: string, server = SERVER) {
  const res = await POST(
    new NextRequest(`${server}/api/admin/session`, {
      method: 'POST',
      headers: origin ? { origin } : {},
      body: '{}',
    }),
  );
  return { status: res.status, body: await res.json() };
}

// An empty body is refused with "Bad request", which means the origin check passed.
const PASSED = { status: 400, body: { error: 'Bad request' } };
const REFUSED = { status: 403, body: { error: 'Bad origin' } };

describe('admin sign-in origin check', () => {
  it.each([
    'https://lyricsleap.com',
    'https://www.lyricsleap.com',
    'https://lyricsleap-web--lyricsleap-2027.us-central1.hosted.app',
  ])('accepts %s', async (origin) => {
    expect(await signIn(origin)).toEqual(PASSED);
  });

  it('accepts local development and a request with no Origin', async () => {
    expect(await signIn('http://localhost:3000', 'http://localhost:3000')).toEqual(PASSED);
    expect(await signIn()).toEqual(PASSED);
  });

  it.each([
    'https://evil.example',
    'http://lyricsleap.com',
    'https://lyricsleap.com.evil.example',
    'https://evil-lyricsleap.com',
    'https://verbs.lyricsleap.com',
    'https://other--lyricsleap-2027.us-central1.hosted.app',
    'null',
  ])('refuses %s', async (origin) => {
    expect(await signIn(origin)).toEqual(REFUSED);
  });
});
