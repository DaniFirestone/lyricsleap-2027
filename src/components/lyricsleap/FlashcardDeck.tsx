
"use client";

import React from 'react';
import Link from 'next/link';
import type { Flashcard as FlashcardType } from '@/types/lyricsleap';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Trash2, Layers, Loader2, Printer, SearchCheck, Share2 } from "lucide-react";
import { Skeleton } from '../ui/skeleton';

interface FlashcardDeckProps {
  flashcards: FlashcardType[];
  onRemoveFlashcard: (id: string) => void;
  isCreating: boolean;
  onPrint: () => void;
  onShareDeck?: () => void;
  /** One sorter for the song's slang and key words. */
  onBuildDeck: () => void;
  /** Opens a palabra cita review of this song's citas. */
  reviewHref?: string;
  isLoadingBuildDeck: boolean;
  hasContent: boolean;
}

const FlashcardSkeletons = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
            <Card key={i} className="min-h-[150px] flex flex-col justify-between p-4">
                <Skeleton className="h-6 w-3/4 rounded-md" />
                <Skeleton className="h-4 w-1/2 mt-auto self-center rounded-md" />
            </Card>
        ))}
    </div>
);


/** One saved word: term, meaning, and its line, with remove. */
const DeckRow = ({ card, onRemoveFlashcard }: { card: FlashcardType, onRemoveFlashcard: (id: string) => void }) => (
  <li className="flex items-start justify-between gap-3 py-2.5">
    <div className="min-w-0">
      <p className="text-sm">
        <span className="font-cita-serif text-lg italic leading-snug text-cita-ink">{card.term}</span>
        {card.translation && <span className="text-cita-ink-2"> · {card.translation}</span>}
      </p>
      {card.usageExamples?.[0] && (
        <p className="mt-0.5 truncate font-cita-serif text-sm text-cita-ink-2" title={card.usageExamples[0]}>{card.usageExamples[0]}</p>
      )}
    </div>
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 shrink-0"
      onClick={() => onRemoveFlashcard(card.id)}
      aria-label={`Remove ${card.term}`}
    >
      <Trash2 className="h-4 w-4 text-destructive/70 hover:text-destructive" />
    </Button>
  </li>
);


export function FlashcardDeck({
  flashcards,
  onRemoveFlashcard,
  isCreating,
  onPrint,
  onShareDeck,
  onBuildDeck,
  reviewHref,
  isLoadingBuildDeck,
  hasContent,
}: FlashcardDeckProps) {
  const renderContent = () => {
     if (isCreating) {
        return (
            <div className='p-4'>
                <div className='flex items-center gap-2 text-muted-foreground mb-4'>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Adding new cards to your deck...</span>
                </div>
                <FlashcardSkeletons />
            </div>
        );
    }
    
    if (flashcards.length === 0) {
      return (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No words saved from this song yet.</p>
          <p className="text-sm text-muted-foreground mt-2">
            Add words from the lyrics, or use Build my deck. Each one becomes a cita: its line with the word blanked, for daily review.
          </p>
        </div>
      );
    }

    return (
      <ul className="divide-y divide-border/40">
        {flashcards.map((card) => (
          <DeckRow key={card.id} card={card} onRemoveFlashcard={onRemoveFlashcard} />
        ))}
      </ul>
    )
  }

  const anyLoading = isLoadingBuildDeck || isCreating;

  return (
    <>
      {/* Saved words sit on the same cream sheet as palabra cita. */}
      <Card className="cita-theme">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
                <CardTitle className="font-headline text-lg flex items-center">
                    <Layers className="h-6 w-6 mr-2 text-cita-link" />
                    Citas from this song {!isCreating && `(${flashcards.length})`}
                </CardTitle>
                {flashcards.length > 0 && (
                  <CardDescription className="text-xs mt-1">Saved to palabra cita. They come up in your daily review.</CardDescription>
                )}
            </div>
            {flashcards.length > 0 && (
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                {onShareDeck && (
                  <Button onClick={onShareDeck} variant="outline" size="sm">
                    <Share2 className="mr-2 h-4 w-4" />
                    Share Deck
                  </Button>
                )}
                <Button onClick={onPrint} variant="outline" size="sm">
                  <Printer className="mr-2 h-4 w-4" />
                  Print Deck
                </Button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-4">
            {reviewHref && flashcards.length > 0 && (
              <Button asChild size="sm">
                <Link href={reviewHref}>Review these now</Link>
              </Button>
            )}
            <Button onClick={onBuildDeck} disabled={anyLoading || !hasContent} variant="outline" size="sm">
              {isLoadingBuildDeck ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <SearchCheck className="mr-2 h-4 w-4" />}
              Build my deck
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {renderContent()}
        </CardContent>
      </Card>
    </>
  );
}
