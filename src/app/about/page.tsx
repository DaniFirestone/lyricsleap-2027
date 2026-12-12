
import type { Metadata } from 'next';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { AboutPageClient } from '@/components/lyricsleap/AboutPageClient';


export const metadata: Metadata = {
  title: 'About LyricsLeap',
  description: 'Learn about the story behind LyricsLeap, view release notes, and find out how to provide feedback or support the project.',
  openGraph: {
    title: 'About LyricsLeap',
    description: 'The story behind the interactive language learning app.',
  },
};

export default function AboutPage() {

  return (
    <>
      <LyricsLeapHeader />
      <AboutPageClient />
    </>
  );
}
