
"use client";

import React, { useState } from 'react';
import type { Flashcard as FlashcardType, WordDeepDive } from '@/types/lyricsleap';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Trash2, Layers, Loader2, Printer, Lightbulb, SearchCheck, Expand, Share2 } from "lucide-react";
import { cn } from '@/lib/utils';
import { Skeleton } from '../ui/skeleton';
import { Separator } from '../ui/separator';
import { getWordDeepDive } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';

interface FlashcardDeckProps {
  flashcards: FlashcardType[];
  onRemoveFlashcard: (id: string) => void;
  language: string;
  originalText: string;
  isCreating: boolean;
  onPrint: () => void;
  onShareDeck?: () => void;
  onFetchSuggestions: () => void;
  isLoadingSuggestions: boolean;
  onFetchVocabulary: () => void;
  isLoadingVocabulary: boolean;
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


const Flashcard = ({ card, onRemoveFlashcard, language, originalText }: { card: FlashcardType, onRemoveFlashcard: (id: string) => void, language: string, originalText: string }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [deepDiveData, setDeepDiveData] = useState<WordDeepDive | null>(null);
  const [isLoadingDeepDive, setIsLoadingDeepDive] = useState(false);
  const { toast } = useToast();

  const toggleFlip = () => {
    if (!isExpanded) {
      setIsFlipped(prev => !prev);
    }
  };

  const handleDeepDiveClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded(prev => !prev);

    if (!isExpanded && !deepDiveData) {
      setIsLoadingDeepDive(true);
      const result = await getWordDeepDive({ term: card.term, language, context: originalText });
      if ('error' in result) {
        toast({ title: "Deep Dive Error", description: result.error, variant: "destructive" });
        setDeepDiveData(null);
      } else {
        setDeepDiveData(result);
      }
      setIsLoadingDeepDive(false);
    }
  };

  const DetailSection = ({ title, children }: { title: string, children: React.ReactNode }) => {
    if (!children) return null;
    return (
      <div className="space-y-1">
        <h4 className="text-xs uppercase tracking-wide text-muted-foreground/80 font-medium">
          {title}
        </h4>
        <div className="text-sm text-foreground/90">{children}</div>
      </div>
    );
  };

  return (
    <div
      className={cn(
        "perspective-1000 transition-all duration-500",
        isExpanded ? "col-span-1 sm:col-span-2 lg:col-span-1 xl:col-span-2" : ""
      )}
    >
      <div
        className={cn(
          "relative rounded-lg border bg-card text-card-foreground w-full cursor-pointer transition-all duration-700 preserve-3d",
          isFlipped ? "rotate-y-180" : "",
          isExpanded ? "min-h-[350px]" : "min-h-[150px]",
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
          <div className="text-xs text-muted-foreground self-center mt-auto">Click to see explanation</div>
        </div>

        {/* Back of the card */}
        <div className={cn("absolute inset-0 p-4 flex flex-col backface-hidden rotate-y-180 overflow-hidden", isExpanded ? 'justify-start' : 'justify-between')}>
          <div className="flex justify-between items-start gap-1 mb-1">
            <h4 className="text-md font-semibold text-primary shrink truncate" title={card.term}>{card.term}</h4>
            <div className="flex items-center shrink-0">
              <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={handleDeepDiveClick}
                          aria-label={`Get deep dive for ${card.term}`}
                      >
                         {isLoadingDeepDive ? <Loader2 className="h-4 w-4 animate-spin" /> : <Expand className="h-4 w-4 text-primary/70 hover:text-primary" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>More details</p>
                    </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={(e) => { e.stopPropagation(); onRemoveFlashcard(card.id); }}
                  aria-label={`Remove flashcard for ${card.term}`}
              >
                  <Trash2 className="h-4 w-4 text-destructive/70 hover:text-destructive" />
              </Button>
            </div>
          </div>
          
          <div className="flex-grow mt-1 overflow-y-auto">
            {isExpanded ? (
                isLoadingDeepDive ? (
                    <div className="flex justify-center items-center h-full">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                ) : deepDiveData ? (
                    <ScrollArea className="h-full max-h-[250px] pr-2">
                        <div className="space-y-4">
                            <DetailSection title="Analysis">{deepDiveData.analysis}</DetailSection>
                            <DetailSection title="Nuances">{deepDiveData.nuances}</DetailSection>
                            {deepDiveData.usageExamples && deepDiveData.usageExamples.length > 0 && (
                                <DetailSection title="Examples">
                                    <ul className="space-y-1.5">
                                        {deepDiveData.usageExamples.map((ex, i) => (
                                            <li key={`ex-${i}`} className="text-sm leading-relaxed pl-2 border-l-2 border-accent/30">{ex}</li>
                                        ))}
                                    </ul>
                                </DetailSection>
                            )}
                            <DetailSection title="Etymology">{deepDiveData.etymology}</DetailSection>
                        </div>
                    </ScrollArea>
                ) : <p className="text-xs text-muted-foreground text-center pt-8">No additional details available.</p>
            ) : (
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
};


export function FlashcardDeck({
  flashcards,
  onRemoveFlashcard,
  language,
  originalText,
  isCreating,
  onPrint,
  onShareDeck,
  onFetchSuggestions,
  isLoadingSuggestions,
  onFetchVocabulary,
  isLoadingVocabulary,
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
            Add words from the analysis above or use the tools.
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
            language={language}
            originalText={originalText}
          />
        ))}
      </div>
    )
  }

  const anyLoading = isLoadingSuggestions || isLoadingVocabulary || isCreating;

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
                <CardDescription className="text-xs mt-1">Click cards to flip. Use tools to add more.</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              {onShareDeck && (
                <Button
                    onClick={onShareDeck}
                    disabled={flashcards.length === 0}
                    variant="outline"
                    size="sm"
                >
                    <Share2 className="mr-2 h-4 w-4" />
                    Share Deck
                </Button>
              )}
              <Button
                  onClick={onPrint}
                  disabled={flashcards.length === 0}
                  variant="outline"
                  size="sm"
              >
                  <Printer className="mr-2 h-4 w-4" />
                  Print Deck
              </Button>
            </div>
          </div>
          <Separator className="mt-4" />
          <div className="flex flex-wrap gap-2 pt-4">
              <Button onClick={onFetchSuggestions} disabled={anyLoading || !hasContent} variant="outline" size="sm">
                {isLoadingSuggestions ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lightbulb className="mr-2 h-4 w-4" />}
                Suggest Flashcards
              </Button>
              <Button onClick={onFetchVocabulary} disabled={anyLoading || !hasContent} variant="outline" size="sm">
                {isLoadingVocabulary ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <SearchCheck className="mr-2 h-4 w-4" />}
                Find Unknown Words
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
