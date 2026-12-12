
"use client";

import { useState, useEffect, useMemo } from 'react';
import type { ExplanationItem, Flashcard } from '@/types/lyricsleap';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Lightbulb, ChevronLeft, ChevronRight, CheckSquare } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const SuggestionListSkeleton = () => (
  <div className="space-y-3">
    {Array.from({ length: 4 }).map((_, i) => (
      <Skeleton key={i} className="h-16 w-full rounded-md" />
    ))}
  </div>
);

interface SuggestedFlashcardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  suggestions: ExplanationItem[] | null;
  onAddSelected: (selectedItems: ExplanationItem[]) => void;
  isLoading: boolean;
  language: string;
  existingFlashcards: Flashcard[];
}

const ITEMS_PER_PAGE = 4;

export function SuggestedFlashcardsModal({
  isOpen,
  onClose,
  suggestions,
  onAddSelected,
  isLoading,
  language,
  existingFlashcards,
}: SuggestedFlashcardsModalProps) {
  const [selectedSuggestions, setSelectedSuggestions] = useState<ExplanationItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  const existingTermsLower = useMemo(
    () => new Set(existingFlashcards.map(fc => fc.term.toLowerCase())),
    [existingFlashcards],
  );

  useEffect(() => {
    if (isOpen) {
      // Don't reset selections if modal is just re-opened.
      // Reset logic can be handled by parent component if needed.
      setCurrentPage(1);
    }
  }, [isOpen]);

  const handleToggleSuggestion = (item: ExplanationItem, checked: boolean) => {
    setSelectedSuggestions(prev =>
      checked ? [...prev, item] : prev.filter(s => s.term !== item.term)
    );
  };

  const handleAddAndClose = () => {
    onAddSelected(selectedSuggestions);
    onClose();
  };

  const handleAddAll = () => {
    if (suggestions) {
      const newSuggestions = suggestions.filter(
        (suggestion) => !existingTermsLower.has(suggestion.term.toLowerCase())
      );
      onAddSelected(newSuggestions);
      onClose();
    }
  };

  const generateStableKey = (term: string, index: number) => {
    const safeTerm = term.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    return `${safeTerm}_${index}`;
  };

  const totalPages = suggestions ? Math.ceil(suggestions.length / ITEMS_PER_PAGE) : 0;
  const currentSuggestionsToDisplay = suggestions
    ? suggestions.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)
    : [];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <Lightbulb className="h-6 w-6 text-primary" />
            Suggested Flashcards
          </DialogTitle>
          <DialogDescription>
            Review these AI-generated flashcard suggestions for your {language} text. Select the ones you&apos;d like to add to your deck.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-grow py-4 space-y-3 overflow-y-auto">
          {isLoading && <SuggestionListSkeleton />}
          {!isLoading && (!suggestions || suggestions.length === 0) && (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
              <p className="text-muted-foreground">No suggestions available at the moment, or an error occurred.</p>
              <p className="text-sm text-muted-foreground mt-1">Try submitting a larger piece of text or check your connection.</p>
            </div>
          )}
          {!isLoading && currentSuggestionsToDisplay && currentSuggestionsToDisplay.length > 0 && (
            currentSuggestionsToDisplay.map((item, index) => {
              const isAlreadyAdded = existingTermsLower.has(item.term.toLowerCase());
              return (
                <div key={generateStableKey(item.term, index)} className="flex items-start space-x-3 p-3 border rounded-md bg-card hover:bg-secondary/30 transition-colors">
                  <Checkbox
                    id={`suggestion-${generateStableKey(item.term, index)}`}
                    checked={isAlreadyAdded || selectedSuggestions.some(s => s.term === item.term)}
                    onCheckedChange={(checked) => handleToggleSuggestion(item, !!checked)}
                    disabled={isAlreadyAdded}
                    className="mt-1"
                    aria-label={`Select flashcard for ${item.term}`}
                  />
                  <Label htmlFor={`suggestion-${generateStableKey(item.term, index)}`} className="flex-1 cursor-pointer">
                    <strong className="text-primary">{item.term}</strong>
                    <ScrollArea className="max-h-24">
                      <p className="text-sm text-foreground/80">{item.explanation}</p>
                      {item.usageExamples && item.usageExamples.length > 0 && (
                        <div className="mt-1 space-y-1 text-xs text-muted-foreground">
                          {item.usageExamples.map((ex, i) => (
                            <p key={`ex-${index}-${i}`} className="whitespace-pre-wrap">
                              {ex}
                            </p>
                          ))}
                        </div>
                      )}
                    </ScrollArea>
                  </Label>
                </div>
              );
            })
          )}
        </div>
        
        <DialogFooter className="sm:justify-between pt-4 border-t flex-col sm:flex-row gap-2"> 
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <Button 
              variant="outline" 
              size="icon"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1 || isLoading || totalPages === 0}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {totalPages > 0 ? currentPage : 0} of {totalPages}
            </span>
            <Button 
              variant="outline" 
              size="icon"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages || isLoading || totalPages === 0}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex gap-2 flex-col sm:flex-row">
             <Button
              type="button"
              onClick={handleAddAll}
              disabled={isLoading || !suggestions || suggestions.length === 0}
              variant="outline"
              className="w-full sm:w-auto"
            >
              <CheckSquare className="mr-2 h-4 w-4" />
              Add All New
            </Button>
            <Button 
              type="button" 
              onClick={handleAddAndClose} 
              disabled={isLoading || selectedSuggestions.length === 0}
              className="bg-primary hover:bg-primary/90 text-primary-foreground w-full sm:w-auto"
            >
              Add Selected ({selectedSuggestions.length})
            </Button>
             <DialogClose asChild>
              <Button type="button" variant="outline" className="w-full sm:w-auto">
                Cancel
              </Button>
            </DialogClose>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
