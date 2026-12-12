
"use client";

import { useEffect, useState } from 'react';
import type { Flashcard } from '@/types/lyricsleap';
import { Button } from '@/components/ui/button';
import { Printer, AlertTriangle, Zap, Music, User } from 'lucide-react';
import { readPrintHash } from '@/lib/url-state';

interface FlashcardPrintData {
  flashcards: Flashcard[];
  title?: string;
  artist?: string;
}

const PrintFlashcardsPage = () => {
  const [printData, setPrintData] = useState<FlashcardPrintData | null>(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const payload = readPrintHash<FlashcardPrintData>(window.location.hash);
    if (payload) setPrintData(payload);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4">
        <p className="text-lg">Loading flashcards for printing...</p>
      </div>
    );
  }

  const flashcardsToPrint = printData?.flashcards || [];
  const { title, artist } = printData || {};

  return (
    <div className="bg-white text-black font-body">
      <header className="py-4 px-6 shadow-md bg-slate-100 no-print">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-8 w-8 text-orange-500" />
            <h1 className="text-2xl sm:text-3xl font-headline font-bold text-orange-600">
              LyricsLeap Flashcards
            </h1>
          </div>
          <Button onClick={handlePrint} className="bg-orange-500 hover:bg-orange-600 text-white">
            <Printer className="mr-2 h-5 w-5" /> Print
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-4 sm:p-6 printable-area">
        {(title || artist) && (
          <div className="mb-6 text-center">
            {title && <h2 className="text-xl font-semibold text-slate-800 flex items-center justify-center gap-2"><Music className="h-5 w-5 text-slate-600"/>{title}</h2>}
            {artist && <p className="text-md text-slate-600 flex items-center justify-center gap-1"><User className="h-4 w-4 text-slate-500"/>By: {artist}</p>}
          </div>
        )}

        {flashcardsToPrint.length === 0 ? (
          <div className="text-center py-12 flex flex-col items-center">
            <AlertTriangle className="h-16 w-16 text-yellow-500 mb-4" />
            <h2 className="text-2xl font-semibold mb-2">No Flashcards Found</h2>
            <p className="text-slate-600 max-w-md">
              It seems there are no flashcards to print. Please go back to the main LyricsLeap page,
              generate some insights, and add terms to your flashcard deck.
            </p>
            <Button onClick={() => window.close()} variant="outline" className="mt-6 border-slate-400 hover:bg-slate-50">
              Close Tab
            </Button>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-500 mb-4 no-print">
              Showing {flashcardsToPrint.length} flashcards. Use your browser&apos;s print dialog (Ctrl/Cmd + P) to adjust layout, margins, and save as PDF.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-4 gap-y-3 print:gap-x-3 print:gap-y-2">
              {flashcardsToPrint.map(card => (
                <div key={card.id} className="flashcard-print p-3 border border-slate-300 rounded-md shadow-sm bg-white break-inside-avoid-page">
                  <h3 className="text-lg font-semibold text-orange-600 mb-1">{card.term}</h3>
                  <p className="text-sm text-slate-700 leading-snug">{card.explanation}</p>
                  {card.usageExamples && card.usageExamples.length > 0 && (
                    <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                      {card.usageExamples.map((ex: string, i: number) => (
                        <p key={`${card.id}-ex-${i}`} className="whitespace-pre-wrap">{ex}</p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </main>
      <footer className="text-center p-4 text-xs text-slate-500 border-t border-slate-200 mt-auto no-print">
        LyricsLeap &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
};

export default PrintFlashcardsPage;
