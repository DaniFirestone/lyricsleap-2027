import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SAMPLE_SONGS_BY_SLUG } from '@/lib/sample-song-slugs';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const song = SAMPLE_SONGS_BY_SLUG[slug];
  if (!song) {
    return {
      title: 'Song not found',
      description: 'The requested song could not be found on LyricsLeap.',
    };
  }
  const languageLabel = song.languages || song.language;
  const title = `${song.title} — ${song.artist}`;
  const description = `Interactive ${languageLabel} lyrics for "${song.title}" by ${song.artist}. Click lines and words for translations, cultural context, and flashcards.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      url: `https://www.lyricsleap.com/s/${slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function SampleSongPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const qs = new URLSearchParams();
  qs.set('song', slug);
  for (const [k, v] of Object.entries(sp)) {
    if (typeof v === 'string') qs.set(k, v);
  }
  redirect(`/?${qs.toString()}`);
}
