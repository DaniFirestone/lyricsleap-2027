
"use client";

import React, { useState } from 'react';
import type { Flashcard as FlashcardType } from '@/types/lyricsleap';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trash2, Layers, Loader2, Printer, SearchCheck, Share2 } from "lucide-react";
import { cn } from '@/lib/utils';
import { Skeleton } from '../ui/skeleton';

interface FlashcardDeckProps {
  flashcards: FlashcardType[];
  onRemoveFlashcard: (id: string) => void;
  isCreating: boolean;
  onPrint: () => void;
  onShareDeck?: () => void;
  /** One sorter for the song's slang and key words. */
  onBuildDeck: () => void;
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


const Flashcard = ({ card, onRemoveFlashcard }: { card: FlashcardType, onRemoveFlashcard: (id: string) => void }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const toggleFlip = () => setIsFlipped(prev => !prev);

  return (
    <div className="perspective-1000">
      <div
        className={cn(
          "relative rounded-lg border bg-card text-card-foreground w-full min-h-[150px] cursor-pointer transition-all duration-700 preserve-3d",
          isFlipped ? "rotate-y-180" : "",
        )}
        onClick={toggleFlip}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { toggleFlip(); } }}
        role="button"
        tabIndex={0}
        aria-label={`Flashcard for ${card.term}. Click to flip.`}
      >
        {/* Front of the card */}
        <div className="absolute inset-0 p-4 flex flex-col justify-center items-center backface-hidden">
          <h3 className="text-xl text-center font-semibold text-primary mb-2">{card.term}</h3>
          <div className="text-xs text-muted-foreground self-center mt-auto">Click to flip</div>
        </div>

        {/* Back of the card */}
        <div className="absolute inset-0 p-4 flex flex-col justify-between backface-hidden rotate-y-180 overflow-hidden">
          <div className="flex justify-between items-start gap-1 mb-1">
            <h4 className="text-md font-semibold text-primary shrink truncate" title={card.term}>{card.term}</h4>
            <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={(e) => { e.stopPropagation(); onRemoveFlashcard(card.id); }}
                aria-label={`Remove flashcard for ${card.term}`}
            >
                <Trash2 className="h-4 w-4 text-destructive/70 hover:text-destructive" />
            </Button>
          </div>
          <div className="flex-grow mt-1 overflow-y-auto">
            <ScrollArea className="h-full max-h-[80px] pr-2">
                {card.translation && <p className="text-base font-medium text-foreground mb-2">{card.translation}</p>}
                {card.explanation && <p className="text-sm text-foreground/70 leading-snug whitespace-pre-wrap mb-2">{card.explanation}</p>}
                {card.usageExamples && card.usageExamples.length > 0 && (
                    <div className="mt-2 space-y-1 text-xs text-muted-foreground/80">
                        {card.usageExamples.map((ex: string, i: number) => (
                            <p key={`${card.id}-ex-${i}`} className="whitespace-pre-wrap">{ex}</p>
                        ))}
                    </div>
                )}
            </ScrollArea>
          </div>
        </div>
      </div>
    </div>
  );
};


export function FlashcardDeck({
  flashcards,
  onRemoveFlashcard,
  isCreating,
  onPrint,
  onShareDeck,
  onBuildDeck,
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
          <p className="text-muted-foreground">Your flashcard deck is empty.</p>
          <p className="text-sm text-muted-foreground mt-2">
            Add words from the lyrics, or use Build my deck to sort the song's slang and key words.
          </p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
        {flashcards.map((card) => (
          <Flashcard 
            key={card.id} 
            card={card} 
            onRemoveFlashcard={onRemoveFlashcard} 
          />
        ))}
      </div>
    )
  }

  const anyLoading = isLoadingBuildDeck || isCreating;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
                <CardTitle className="font-headline text-lg flex items-center">
                    <Layers className="h-6 w-6 mr-2 text-primary" />
                    My Flashcard Deck {!isCreating && `(${flashcards.length})`}
                </CardTitle>
                {flashcards.length > 0 && (
                  <CardDescription className="text-xs mt-1">Click a card to flip it.</CardDescription>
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
          <div className="pt-4">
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
