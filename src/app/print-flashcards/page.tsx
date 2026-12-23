"use client";

import { Printer } from 'lucide-react';
import './print-flashcards.css';
import { Button } from '@/components/ui/button';
import { NothingToPrint, PrintMessage } from '@/components/lyricsleap/PrintMessage';
import { usePrintData } from '@/hooks/use-print-data';
import { deckDocumentTitle, type DeckPrintData } from '@/lib/print-deck';

export default function PrintFlashcardsPage() {
  const deck = usePrintData<DeckPrintData>('lyricsleap:print-flashcards', deckDocumentTitle);

  if (deck === 'loading' || deck === 'preparing') {
    return <PrintMessage><p role="status" className="text-base">Loading…</p></PrintMessage>;
  }
  if (deck === 'missing' || !deck.cards?.length) {
    return (
      <NothingToPrint title="There are no flashcards here to print">
        Open a song in LyricsLeap, save some words, then press Print Deck.
      </NothingToPrint>
    );
  }

  const source = [deck.title, deck.artist].filter(Boolean).join(' · ');

  return (
    <div className="cut-cards-page flex-1 bg-slate-100 text-black">
      <header className="no-print border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-[8.5in] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3">
          <p className="text-sm text-slate-700">
            Cut along the dashed lines, then fold each card down the middle. No need to print on both sides.
          </p>
          <Button onClick={() => window.print()} className="w-full shadow-none hover:shadow-none sm:w-auto">
            <Printer className="mr-2 h-4 w-4" /> Print or save as PDF
          </Button>
        </div>
      </header>

      <main className="cut-cards">
        <h1 className="sr-only">{source ? `Flashcards from ${source}` : 'Flashcards'}</h1>
        {deck.cards.map((card, i) => (
          <article key={i} className="cut-card">
            <div className="cut-card-side">
              <h2 dir="auto">{card.term}</h2>
              {card.line && <p dir="auto">{card.line}</p>}
              {source && <small dir="auto">{source}</small>}
            </div>
            <div className="cut-card-side cut-card-back">
              <p className={card.meaning.length > 60 ? undefined : 'cut-card-meaning'}>{card.meaning}</p>
              {card.note && <p>{card.note}</p>}
              {card.lineTranslation && <p className="cut-card-line">{card.lineTranslation}</p>}
            </div>
          </article>
        ))}
      </main>
    </div>
  );
}
