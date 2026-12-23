import type { Metadata } from 'next';
import Link from 'next/link';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { Button } from '@/components/ui/button';

const VIDEO = '/video/lyricsleap-promo.mp4';
const POSTER = '/video/lyricsleap-promo.jpg';
const description = 'See how LyricsLeap turns one line of a Spanish song into something you understand and remember.';

export const metadata: Metadata = {
  title: 'Watch the video',
  description,
  openGraph: {
    title: 'LyricsLeap in 18 seconds',
    description,
    url: '/video',
    images: [{ url: POSTER, width: 1920, height: 1080 }],
    videos: [{ url: VIDEO, type: 'video/mp4', width: 1920, height: 1080 }],
  },
  twitter: { card: 'summary_large_image', title: 'LyricsLeap in 18 seconds', description, images: [POSTER] },
};

export default function VideoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <LyricsLeapHeader />
      <main className="container mx-auto max-w-4xl flex-grow space-y-8 px-6 py-10 sm:py-14">
        <h1 className="font-headline text-3xl font-bold sm:text-4xl">LyricsLeap in 18 seconds</h1>
        {/* The video has music but no speech; everything it says is on screen and described below. */}
        <video
          className="aspect-video w-full rounded-lg border bg-card"
          src={VIDEO}
          poster={POSTER}
          controls
          playsInline
          preload="metadata"
          aria-label="LyricsLeap promo video"
          aria-describedby="video-description"
        />
        <p id="video-description" className="max-w-2xl leading-relaxed text-foreground/90">
          Word by word, <em lang="es">Esta noche la rompemos</em> reads &ldquo;this night the we break.&rdquo; It really
          means &ldquo;Tonight we&apos;re tearing it up.&rdquo; LyricsLeap explains the slang, then helps you remember it
          with a flashcard.
        </p>
        <Button asChild className="h-11 px-6">
          <Link href="/">Try a song</Link>
        </Button>
      </main>
      <footer className="border-t p-4 text-center text-sm text-muted-foreground">LyricsLeap by Dani F.</footer>
    </div>
  );
}
