import type { Metadata } from 'next';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { SuggestSongForm } from '@/components/lyricsleap/SuggestSongForm';

export const metadata: Metadata = {
  title: 'Suggest a song · LyricsLeap',
  description: 'Suggest a song for the LyricsLeap song list.',
};

export default function SuggestPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <LyricsLeapHeader />
      <main className="container mx-auto max-w-2xl flex-grow p-4 pt-8">
        <SuggestSongForm />
      </main>
    </div>
  );
}
