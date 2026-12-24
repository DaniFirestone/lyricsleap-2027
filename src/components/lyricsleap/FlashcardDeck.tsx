
"use client";

import React from 'react';
import Link from 'next/link';
import type { Flashcard as FlashcardType } from '@/types/lyricsleap';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Trash2, Layers, Loader2, SearchCheck, Share2 } from "lucide-react";
import { Skeleton } from '../ui/skeleton';

interface FlashcardDeckProps {
  flashcards: FlashcardType[];
  onRemoveFlashcard: (id: string) => void;
  isCreating: boolean;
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


/** One saved word, laid out like the review card: its line with the word marked, then what both mean. */
const DeckRow = ({ card, onRemoveFlashcard }: { card: FlashcardType, onRemoveFlashcard: (id: string) => void }) => (
  <li className="flex items-start justify-between gap-2 py-4">
    <div className="min-w-0">
      <p className="text-base text-cita-ink-2">
        <span className="font-cita-serif text-xl leading-snug text-cita-ink">{card.term}</span>
        {card.translation && <span> · {card.translation}</span>}
      </p>
      {card.context ? (
        <>
          <p className="mt-1 font-cita-serif text-lg leading-snug text-cita-ink">
            {card.context.before}
            <span className="border-b-2 border-cita-link">{card.context.word}</span>
            {card.context.after}
          </p>
          {card.context.translation && <p className="mt-0.5 text-sm text-cita-ink-2">{card.context.translation}</p>}
        </>
      ) : (
        card.usageExamples?.[0] && <p className="mt-1 font-cita-serif text-lg leading-snug text-cita-ink">{card.usageExamples[0]}</p>
      )}
    </div>
    <Button
      variant="ghost"
      size="icon"
      className="-mr-2 -mt-1.5 shrink-0 text-cita-ink-3 hover:text-destructive"
      onClick={() => onRemoveFlashcard(card.id)}
      aria-label={`Remove ${card.term}`}
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  </li>
);


export function FlashcardDeck({
  flashcards,
  onRemoveFlashcard,
  isCreating,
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
            Add words from the lyrics, or use Build my deck. Each one becomes a flashcard: its line with the word missing, for you to fill in.
          </p>
        </div>
      );
    }

    return (
      <ul className="divide-y divide-cita-rule">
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
          <CardTitle className="font-headline text-lg flex items-center">
            <Layers className="h-6 w-6 mr-2 text-cita-link" />
            Flashcards from this song {!isCreating && `(${flashcards.length})`}
          </CardTitle>
          {flashcards.length > 0 && (
            <CardDescription>They also come up in your daily review.</CardDescription>
          )}
          <div className="flex flex-wrap gap-2 pt-3">
            {reviewHref && flashcards.length > 0 && (
              <Button asChild>
                <Link href={reviewHref}>Review these now</Link>
              </Button>
            )}
            <Button onClick={onBuildDeck} disabled={anyLoading || !hasContent} variant="outline" className="px-4">
              {isLoadingBuildDeck ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <SearchCheck className="mr-2 h-4 w-4" />}
              Build my deck
            </Button>
            {onShareDeck && flashcards.length > 0 && (
              <Button onClick={onShareDeck} variant="ghost" className="px-4">
                <Share2 className="mr-2 h-4 w-4" />
                Share
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {renderContent()}
        </CardContent>
      </Card>
    </>
  );
}
