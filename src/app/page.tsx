import { Suspense } from 'react';
import HomePageClient from './HomePageClient';
import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';
import { findReadableSong, listPublishedSongs } from '@/lib/library/library-store';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** The library song a /?song=<slug> link points to; null for built-in songs (the client has those). */
async function linkedLibrarySong(slug: string | string[] | undefined) {
  if (typeof slug !== 'string' || SAMPLE_SONGS_BY_SLUG[slug]) return null;
  try {
    return await findReadableSong(slug);
  } catch (err) {
    console.error('[library] could not open linked song:', err);
    return null;
  }
}

export default async function Page({ searchParams }: PageProps) {
  const { song } = await searchParams;
  const [librarySongs, linkedSong] = await Promise.all([listPublishedSongs(), linkedLibrarySong(song)]);
  return (
    <Suspense fallback={null}>
      <HomePageClient librarySongs={librarySongs} linkedSong={linkedSong} />
    </Suspense>
  );
}
