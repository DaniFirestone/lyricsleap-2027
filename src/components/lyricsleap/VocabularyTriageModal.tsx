
"use client";

import { useEffect, useCallback, useState, type MouseEvent } from 'react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Loader2, SearchCheck, PlusCircle, Check, X, HelpCircle, ChevronsRight, PenLine } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { getLineWordDetails } from '@/app/actions';
import type { WordDetails, ExplanationItem } from '@/types/lyricsleap';
import { useToast } from '@/hooks/use-toast';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { ScrollArea } from '../ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';

const VocabChipSkeleton = () => (
  <div className="flex flex-wrap gap-2 p-6">
    {Array.from({ length: 12 }).map((_, i) => (
      <Skeleton key={i} className="h-8 w-24 rounded-md" />
    ))}
  </div>
);
import { getWordDetailChain } from '@/lib/grammar-labels';
import { eqIgnoreCase } from '@/lib/utils';

interface VocabularyTriageModalProps {
  isOpen: boolean;
  onClose: () => void;
  vocabulary: string[] | null;
  vocabularyDetails: WordDetails[] | null;
  /** Slang/idiom notes from the song analysis, by lowercase term; shown instead of a translation. */
  notes?: Map<string, ExplanationItem>;
  onCreateFlashcards: (unknownWords: string[]) => void;
  isLoading: boolean;
  language: string;
  originalText: string;
}

type TriageStage = 'triage' | 'confirm' | 'finished' | 'details';

const WordDetailSummary = ({ word, details, note }: { word: string; details: WordDetails; note?: ExplanationItem }) => {
  const { conjPhrase, showStandard, showRoot } = getWordDetailChain(details, word);
  if (note) {
    return (
      <div className="space-y-3 text-center">
        <h3 className="text-3xl font-bold text-primary mb-2">{word}</h3>
        <p className="text-sm text-foreground/90 leading-relaxed">{note.explanation}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-center">
      <h3 className="text-3xl font-bold text-primary mb-2">{word}</h3>
      {showStandard && (
        <p className="text-sm text-muted-foreground">→ <span className="font-semibold text-foreground/70">{details.standardForm}</span></p>
      )}
      <p><strong>Translation:</strong> {details.translation}</p>
      {conjPhrase && (
        <p className="text-sm text-muted-foreground italic">{conjPhrase}</p>
      )}
      {showRoot && (
        <p className="text-sm"><strong>Root:</strong> {details.rootWord}</p>
      )}
    </div>
  );
};

const TriageHelpDialog = () => (
    <AlertDialog>
        <AlertDialogTrigger asChild>
            <Button variant="link" size="sm" className="text-muted-foreground h-auto p-0">What is this?</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle className="font-headline text-2xl flex items-center gap-2">
                    <SearchCheck className="h-6 w-6 text-primary"/>
                    How Build my deck works
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="pt-2 text-left space-y-2">
                    Sort the song's slang first, then its key words. Anything you don't know becomes a flashcard.
                    <ul className="list-disc list-inside space-y-1 pl-2">
                        <li><strong className="text-foreground">Know / Don't Know:</strong> Quickly sort words. &ldquo;Don't Know&rdquo; words will be used to create flashcards.</li>
                        <li><strong className="text-foreground">Reconfirm Later:</strong> If you're unsure, park the word here. We'll show you the definition at the end to be less disruptive.</li>
                        <li><strong className="text-foreground">Definition Button (<HelpCircle className="inline h-4 w-4"/>):</strong> If you want to know a word's meaning immediately, click this to get a definition before you sort it.</li>
                         <li><strong className="text-foreground">Finish & Review Now:</strong> Skips to the reconfirmation/finished step with the words you've sorted so far.</li>
                    </ul>
                  </div>
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogAction>Got it!</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
)


export function VocabularyTriageModal({
  isOpen,
  onClose,
  vocabulary,
  vocabularyDetails,
  onCreateFlashcards,
  isLoading: isLoadingVocabulary,
  language,
  originalText,
  notes,
}: VocabularyTriageModalProps) {
  // Notes (slang from the song analysis) need no lookup: show the note itself.
  const noteFor = (word: string) => notes?.get(word.toLowerCase());
  const lookupDetails = (word: string): WordDetails | undefined =>
    vocabularyDetails?.find(d => eqIgnoreCase(d.word, word)) ?? (noteFor(word) ? { word, translation: '' } : undefined);
  const { toast } = useToast();

  const [_knownWords, setKnownWords] = useState<Set<string>>(new Set());
  const [unknownWords, setUnknownWords] = useState<string[]>([]);
  const [reconfirmWords, setReconfirmWords] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [stage, setStage] = useState<TriageStage>('triage');
  const [confirmIndex, setConfirmIndex] = useState(0);

  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [currentDetails, setCurrentDetails] = useState<WordDetails | null>(null);

  const [showCancelConfirm, setShowCancelConfirm] = useState(false);


  const resetTriageState = useCallback(() => {
    setKnownWords(new Set());
    setUnknownWords([]);
    setReconfirmWords([]);
    setCurrentIndex(0);
    setStage('triage');
    setConfirmIndex(0);
    setCurrentDetails(null);
    setShowCancelConfirm(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      resetTriageState();
    }
  }, [isOpen, resetTriageState]);
  
  const advanceToNext = () => {
    setCurrentDetails(null);
    setStage('triage');

    const nextIndex = currentIndex + 1;
    if (vocabulary && nextIndex >= vocabulary.length) {
      if (reconfirmWords.length > 0) {
        setStage('confirm');
        setConfirmIndex(0); // Start confirmation from the beginning
        fetchDetailsForConfirmation(0);
      } else {
        setStage('finished');
      }
    }
    setCurrentIndex(nextIndex);
  }

  const handleSelection = (e: MouseEvent<HTMLButtonElement>, selection: 'know' | 'unknown' | 'reconfirm') => {
    e.currentTarget.blur();
    if (!vocabulary) {
      return;
    }
    const currentWord = vocabulary[currentIndex];
    
    if (selection === 'know') {
        setKnownWords(prev => new Set(prev).add(currentWord));
    } else if (selection === 'reconfirm') {
        setReconfirmWords(prev => [...prev, currentWord]);
    } else { // 'unknown'
        setUnknownWords(prev => [...prev, currentWord]);
    }
    advanceToNext();
  };
  
  const handleFetchSingleDetails = async (e: MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    if (!vocabulary || currentIndex >= vocabulary.length) {
      return;
    }
    const currentWord = vocabulary[currentIndex];
    setIsLoadingDetails(true);
    setCurrentDetails(null);
    setStage('details');

    const prefetched = lookupDetails(currentWord);
    if (prefetched) {
        setCurrentDetails(prefetched);
        setIsLoadingDetails(false);
        return;
    }

    const result = await getLineWordDetails({ terms: [currentWord], language, context: originalText });
    if ('error' in result || !result.details || !result.details[0]) {
      toast({ title: "Details Error", description: `Could not fetch details for "${currentWord}".`, variant: "destructive" });
      handleSelection(e, 'unknown'); // If details fail, mark as unknown and move on
    } else {
      setCurrentDetails(result.details[0]);
    }
    setIsLoadingDetails(false);
  };

  const handleDetailsDecision = (e: MouseEvent<HTMLButtonElement>, isKnown: boolean) => {
    e.currentTarget.blur();
    if (isKnown) {
        handleSelection(e, 'know');
    } else {
        handleSelection(e, 'unknown');
    }
  }
  
  const fetchDetailsForConfirmation = (index: number) => {
      if (index >= reconfirmWords.length) {
          setStage('finished');
          return;
      }
      setIsLoadingDetails(true);
      setCurrentDetails(null);
  
      const wordToConfirm = reconfirmWords[index];
      const prefetchedDetails = lookupDetails(wordToConfirm);
  
      if (prefetchedDetails) {
          setCurrentDetails(prefetchedDetails);
          setIsLoadingDetails(false);
      } else {
          // Fallback to fetching if not found
          getLineWordDetails({ terms: [wordToConfirm], language, context: originalText }).then(result => {
              if ('error' in result || !result.details || !result.details[0]) {
                  toast({ title: "Details Error", description: `Could not fetch details for "${wordToConfirm}". Skipping.`, variant: "destructive" });
                  handleConfirmationDecision(true); // Treat as known to just move on
              } else {
                  setCurrentDetails(result.details[0]);
              }
          }).finally(() => {
              setIsLoadingDetails(false);
          });
      }
  }

  const handleConfirmationDecision = (isKnown: boolean) => {
    const currentReconfirmWord = reconfirmWords[confirmIndex];
    if (isKnown) {
        setKnownWords(prev => new Set(prev).add(currentReconfirmWord));
    } else {
        setUnknownWords(prev => [...prev, currentReconfirmWord]);
    }

    const nextConfirmIndex = confirmIndex + 1;
    if (nextConfirmIndex >= reconfirmWords.length) {
        setStage('finished');
    } else {
        setConfirmIndex(nextConfirmIndex);
        fetchDetailsForConfirmation(nextConfirmIndex);
    }
  }

  const handleFinishEarly = () => {
    if (reconfirmWords.length > 0) {
        setStage('confirm');
        setConfirmIndex(0);
        fetchDetailsForConfirmation(0);
    } else {
        setStage('finished');
    }
  }

  const handleCreateAndClose = () => {
    onCreateFlashcards(unknownWords);
    onClose();
  };

  const handleAttemptClose = () => {
    // Only show confirmation if there's progress to lose.
    const hasProgressToLose = unknownWords.length > 0 || reconfirmWords.length > 0;
    
    // Also, don't show confirmation if the process is finished and no flashcards are to be made.
    const isFinishedWithNoAction = stage === 'finished' && unknownWords.length === 0;

    if (hasProgressToLose && !isFinishedWithNoAction) {
        setShowCancelConfirm(true);
    } else {
        onClose();
    }
  }

  const isTriageFinished = !isLoadingVocabulary && vocabulary && currentIndex >= vocabulary.length;
  const isConfirmFinished = stage === 'finished';

  const renderTriageView = () => {
    if (!vocabulary) {
      return null;
    }
    const currentWord = vocabulary[currentIndex];

    return (
        <div className="flex flex-col items-center justify-center h-full gap-4">
            <Card className="w-full max-w-sm h-56 flex items-center justify-center p-4 relative bg-secondary/30">
                <CardContent className="p-2">
                    {noteFor(currentWord) && (
                      <p className="text-center text-xs font-semibold text-accent mb-2">Slang or idiom from this song</p>
                    )}
                    <h2 className="text-5xl font-bold text-center text-primary">{currentWord}</h2>
                </CardContent>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={handleFetchSingleDetails} 
                                aria-label="Show definition for current word"
                                className="absolute top-2 right-2 h-8 w-8"
                                >
                                <HelpCircle className="h-5 w-5 text-muted-foreground" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>I&apos;m not sure, show me the definition</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </Card>
             <div className="flex flex-col justify-center gap-2 w-full max-w-sm">
                <div className="flex justify-center gap-2">
                    <Button variant="outline" size="lg" className="flex-1" onClick={(e) => handleSelection(e, 'unknown')}>
                        <X className="h-6 w-6 mr-2"/> Don&apos;t Know
                    </Button>
                    <Button variant="default" size="lg" className="flex-1 bg-green-600 hover:bg-green-700" onClick={(e) => handleSelection(e, 'know')}>
                        <Check className="h-6 w-6 mr-2"/> Know
                    </Button>
                </div>
                 <Button variant="outline" size="sm" className="w-full h-8" onClick={(e) => handleSelection(e, 'reconfirm')}>
                    Reconfirm later
                </Button>
            </div>
        </div>
    );
  }

  const renderDetailsView = () => {
    if (!vocabulary) {
      return null;
    }
     return (
        <div className="flex flex-col items-center justify-center h-full gap-4">
            <Card className="w-full max-w-sm flex flex-col p-4 bg-secondary/30">
                <CardContent className="p-2 w-full">
                    {isLoadingDetails ? (
                         <div className="flex items-center justify-center min-h-[200px]">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                    ) : currentDetails ? (
                      <ScrollArea className="h-full max-h-56 pr-3">
                        <WordDetailSummary word={currentDetails.word} details={currentDetails} note={noteFor(currentDetails.word)} />
                      </ScrollArea>
                    ) : (
                        <p className="text-destructive text-center">Could not load details.</p>
                    )}
                </CardContent>
            </Card>
            <div className="flex justify-center gap-2 w-full max-w-sm">
                <Button variant="outline" size="lg" className="flex-1" onClick={(e) => handleDetailsDecision(e, false)} disabled={isLoadingDetails}>
                    Make a flashcard
                </Button>
                <Button variant="default" size="lg" className="flex-1 bg-green-600 hover:bg-green-700" onClick={(e) => handleDetailsDecision(e, true)} disabled={isLoadingDetails}>
                    Okay, I know this
                </Button>
            </div>
        </div>
    )
  }

  const renderConfirmationView = () => {
    const currentWord = reconfirmWords[confirmIndex];
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
          <h3 className="text-lg font-semibold text-center mb-2">
              Reconfirming ({confirmIndex + 1} of {reconfirmWords.length}):
          </h3>
          <Card className="w-full max-w-sm flex flex-col p-4 bg-secondary/30">
              <CardContent className="p-0 overflow-y-auto w-full">
                  {isLoadingDetails ? (
                       <div className="flex items-center justify-center min-h-[150px]">
                           <Loader2 className="h-6 w-6 animate-spin text-primary" />
                       </div>
                  ) : currentDetails ? (
                      <ScrollArea className="max-h-56 h-full pr-3">
                        <WordDetailSummary word={currentWord} details={currentDetails} note={noteFor(currentWord)} />
                      </ScrollArea>
                  ) : (
                      <p className="text-destructive text-center">Could not load details.</p>
                  )}
              </CardContent>
          </Card>
          <div className="flex justify-center gap-4 w-full max-w-sm">
              <Button variant="outline" size="lg" className="flex-1" onClick={() => handleConfirmationDecision(false)} disabled={isLoadingDetails}>
                  Make a flashcard
              </Button>
              <Button variant="default" size="lg" className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => handleConfirmationDecision(true)} disabled={isLoadingDetails}>
                  Yep, I knew it!
              </Button>
          </div>
      </div>
    );
  }

  const renderContent = () => {
    if (isLoadingVocabulary) {
      return <VocabChipSkeleton />;
    }
    
    if (isConfirmFinished) {
        if (unknownWords.length === 0) {
            return (
                <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                    <Check className="h-16 w-16 text-green-500 mb-4" />
                    <h3 className="text-2xl font-bold font-headline">Amazing!</h3>
                    <p className="text-muted-foreground mt-2">You know all the words. There are no new flashcards to create.</p>
                </div>
            );
        }
        return (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                <Check className="h-16 w-16 text-green-500 mb-4" />
                <h3 className="text-2xl font-bold font-headline">All Done!</h3>
                <p className="text-muted-foreground mt-2">Ready to create flashcards for the <span className="font-bold text-primary">{unknownWords.length}</span> words you need to study?</p>
            </div>
        );
    }
    
    if (!vocabulary || vocabulary.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-6 text-center">
          <p className="text-muted-foreground">No vocabulary words were extracted.</p>
          <p className="text-sm text-muted-foreground mt-1">The text might be too short, or an error occurred.</p>
        </div>
      );
    }
    
    if (stage === 'details') {
        return renderDetailsView();
    }

    if (stage === 'confirm') {
        return renderConfirmationView();
    }
    
    if (isTriageFinished) {
        // This case handles when triage finishes but there are no words to reconfirm.
        return (
            <div className="flex flex-col items-center justify-center h-full p-6 text-center">
                <Check className="h-16 w-16 text-green-500 mb-4" />
                <h3 className="text-2xl font-bold font-headline">Triage Complete!</h3>
                <p className="text-muted-foreground mt-2">Ready to create flashcards for the <span className="font-bold text-primary">{unknownWords.length}</span> words you need to study?</p>
            </div>
        );
    }

    return renderTriageView();
  };

  const progressValue = () => {
    if (!vocabulary || vocabulary.length === 0) {
      return 0;
    }
    if (stage === 'confirm') {
        return reconfirmWords.length > 0 ? (confirmIndex / reconfirmWords.length) * 100 : 100;
    }
    return (currentIndex / vocabulary.length) * 100;
  }

  const CancelDialog = (
    <AlertDialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription>
            Your sorting progress will be lost. Any words you&apos;ve marked as &ldquo;Know&rdquo; or &ldquo;Don&apos;t Know&rdquo; will not be saved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Continue Sorting</AlertDialogCancel>
          <AlertDialogAction onClick={onClose}>Exit Anyway</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleAttemptClose()}>
      <DialogContent className="sm:max-w-lg h-[85vh] md:h-[75vh] flex flex-col" onInteractOutside={(e) => e.preventDefault()}>
        {CancelDialog}
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <SearchCheck className="h-6 w-6 text-primary" />
            Build my deck
          </DialogTitle>
        </DialogHeader>

        <div className="flex-grow py-4 overflow-y-auto">
          {renderContent()}
        </div>
        
        <div className='px-1 pt-4 border-t'>
            {vocabulary && vocabulary.length > 0 && !isConfirmFinished && (
                <div className="w-full mb-4">
                    <Progress value={progressValue()} className="w-full h-2" />
                </div>
            )}

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
              <div className="flex items-center justify-start gap-2">
                 <Button type="button" variant="outline" onClick={handleAttemptClose}>
                    {isConfirmFinished ? "Close" : "Cancel"}
                </Button>
                <TriageHelpDialog />
              </div>
              <div className="flex items-center justify-end gap-2">
                {isConfirmFinished && unknownWords.length > 0 && (
                    <Button 
                        type="button" 
                        onClick={handleCreateAndClose} 
                        disabled={isLoadingVocabulary}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground"
                    >
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Create {unknownWords.length} Flashcards
                    </Button>
                )}
                 {(stage === 'triage' || stage === 'details') && !isTriageFinished && (
                    <Button 
                        type="button" 
                        onClick={handleFinishEarly} 
                        disabled={isLoadingVocabulary}
                        variant="link"
                        className="text-muted-foreground"
                    >
                        Finish & Review Now <ChevronsRight className="ml-1 h-4 w-4" />
                    </Button>
                  )}
              </div>
            </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
