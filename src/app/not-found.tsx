
"use client";

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { HelpCircle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <LyricsLeapHeader />
      <main className="flex-grow flex flex-col items-center justify-center text-center p-4">
        <HelpCircle className="h-24 w-24 text-primary mb-6" />
        <h1 className="text-6xl font-bold font-headline text-primary">404</h1>
        <h2 className="text-2xl font-semibold mt-4 mb-2">Page Not Found</h2>
        <p className="text-muted-foreground max-w-sm mb-8">
          Oops! The page you&apos;re looking for doesn&apos;t seem to exist. It might have been moved, deleted, or you may have typed the address incorrectly.
        </p>
        <Link href="/">
          <Button>
            ← Back to LyricsLeap Home
          </Button>
        </Link>
      </main>
      <footer className="text-center p-4 border-t text-sm text-muted-foreground">
         <p>LyricsLeap</p>
      </footer>
    </div>
  );
}
