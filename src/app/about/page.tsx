
import type { Metadata } from 'next';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { AboutPageContent } from '@/components/lyricsleap/AboutPageContent';


export const metadata: Metadata = {
  title: 'About LyricsLeap',
  description: 'Learn a language from the songs you love, line by line, then print the song with its translation. Meet Dani, who built it, and send feedback.',
  openGraph: {
    title: 'About LyricsLeap',
    description: 'Learn a language from the songs you love, then print the song with its translation.',
  },
};

export default function AboutPage() {
  return (
    <>
      <LyricsLeapHeader />
      <AboutPageContent />
    </>
  );
}
