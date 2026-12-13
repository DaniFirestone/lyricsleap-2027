"use client";

import { useState, useEffect } from "react";
import type { AIExplanation, ExplanationItem, WordDetails } from "@/types/lyricsleap";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Loader2, Lightbulb, Languages, PlusCircle, ChevronDown, Sparkles, Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AppropriatenesBadge } from "./AppropriatenesBadge";
import { getGrammarPatterns, generateWordExamples } from "@/app/actions";
import { cn, eqIgnoreCase } from "@/lib/utils";
import { hasMultipleMeanings } from "@/lib/spanish-multi-meaning-words";
import { getWordDetailChain, posLabel } from "@/lib/grammar-labels";
import type { ViewMode } from "@/contexts/PreferencesContext";

interface ExplanationPanelProps {
  selectedLineText: string | null;
  lineTranslation: string | null;
  isLoadingLineTranslation: boolean;
  explanation: AIExplanation | null;
  isLoadingExplanation: boolean;
  onAddToFlashcards: (item: ExplanationItem) => void;
  /** Lowercased terms already in the deck. */
  deckTerms: Set<string>;
  onRemoveFromFlashcards: (term: string) => void;
  /** Highlight Spanish words with other meanings (and show them in the word popover). */
  revealPolysemy: boolean;
  onToggleRevealPolysemy: () => void;
  selectedWord: { word: string; lineIndex: number; wordIndex: number } | null;
  lineWordDetails: WordDetails[] | null;
  isLoadingLineWordDetails: boolean;
  language: string;
  originalText: string;
  /** Simple hides the extras (other meanings, grammar notes header); Detailed shows them. */
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

type ParsedExample = { original: string; translation: string | null };

const parseExample = (raw: string): ParsedExample => {
  const match = raw.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (match) {
    return { original: match[1].trim(), translation: match[2].trim() };
  }
  return { original: raw.trim(), translation: null };
};

/** Add-to-deck button that turns into "In your deck" (click again to remove) instead of a toast. */
export const DeckToggleButton = ({
  inDeck,
  onAdd,
  onRemove,
  className,
}: {
  inDeck: boolean,
  onAdd: () => void,
  onRemove: () => void,
  className?: string,
}) => (
  <Button
    onClick={(e) => { e.stopPropagation(); if (inDeck) { onRemove(); } else { onAdd(); } }}
    size="sm"
    variant="ghost"
    aria-pressed={inDeck}
    title={inDeck ? 'Click to remove from your flashcards' : undefined}
    className={cn("justify-start font-semibold", inDeck && "text-primary", className)}
  >
    {inDeck
      ? <><Check className="h-4 w-4 mr-2.5" /> In your flashcards</>
      : <><PlusCircle className="h-4 w-4 mr-2.5" /> Add to Flashcards</>}
  </Button>
);

export const WordDetailPopoverContent = ({
  wt,
  onAddToFlashcards,
  inDeck,
  onRemoveFromFlashcards,
  language,
  context,
  showAlternates = false,
  detailed = true,
}: {
  wt: WordDetails,
  onAddToFlashcards: (wt: WordDetails) => void,
  inDeck: boolean,
  onRemoveFromFlashcards: (term: string) => void,
  language?: string,
  context?: string,
  showAlternates?: boolean,
  /** Detailed shows the part of speech and loads examples right away; Simple waits for "Show examples". */
  detailed?: boolean,
}) => {
  const { conjPhrase, showStandard, showRoot } = getWordDetailChain(wt);
  const [examples, setExamples] = useState<ParsedExample[] | null>(null);
  const [isLoadingExamples, setIsLoadingExamples] = useState(false);
  const [examplesRequested, setExamplesRequested] = useState(false);
  const loadExamples = detailed || examplesRequested;

  useEffect(() => {
    setExamplesRequested(false);
  }, [wt.word, context]);

  useEffect(() => {
    if (!language || !loadExamples) return;
    let cancelled = false;
    setIsLoadingExamples(true);
    setExamples(null);
    generateWordExamples({
      term: wt.word,
      language,
      context,
      count: 2,
    })
      .then(result => {
        if (cancelled) return;
        if ('error' in result) {
          setExamples([]);
          return;
        }
        setExamples(result.examples.slice(0, 2).map(parseExample));
      })
      .catch(() => {
        if (!cancelled) setExamples([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingExamples(false);
      });
    return () => { cancelled = true; };
  }, [wt.word, language, context, loadExamples]);

  return (
  <div className="space-y-4">
    <div className="space-y-1">
      <h5 className="font-bold text-xl tracking-tight">{wt.word}</h5>

      {showStandard && (
        <p className="text-xs text-muted-foreground">
          <span className="opacity-50 mr-1">→</span>
          <span className="font-semibold text-foreground/70">{wt.standardForm}</span>
          <span className="ml-2 text-[10px] uppercase tracking-wide opacity-60">standard</span>
        </p>
      )}

      <p className="text-sm text-foreground/80 font-medium">
        {wt.translation}
        {detailed && wt.partOfSpeech && (
          <> · <span className="text-muted-foreground italic font-normal">{posLabel(wt.partOfSpeech)}</span></>
        )}
      </p>

      {conjPhrase && (
        <p className="text-[11px] text-muted-foreground italic">{conjPhrase}</p>
      )}

      {showRoot && (
        <p className="text-[10px] text-accent uppercase tracking-widest font-bold mt-1">Root: {wt.rootWord}</p>
      )}
    </div>

    {showAlternates && (wt.alternateMeanings?.length ?? 0) >= 1 && (
      <div className="space-y-2 pt-3 border-t border-border/40">
        <h6 className="text-[10px] uppercase tracking-widest font-bold text-orange-400">Other meanings</h6>
        <div className="space-y-1.5">
          {wt.alternateMeanings!.slice(0, 3).map((m, i) => (
            <div key={i} className="leading-snug">
              <p className="text-[11px] text-foreground/90">
                {m.meaning}
                {m.partOfSpeech && (
                  <> · <span className="text-muted-foreground italic">{posLabel(m.partOfSpeech)}</span></>
                )}
              </p>
              {m.notes && (
                <p className="text-[10px] text-muted-foreground leading-snug">{m.notes}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    )}

    {!loadExamples && language && (
      <Button
        onClick={(e) => { e.stopPropagation(); setExamplesRequested(true); }}
        size="sm"
        variant="ghost"
        className="justify-start h-10 px-2 -mb-2 w-full text-muted-foreground hover:text-foreground hover:bg-accent/10"
      >
        Show examples
      </Button>
    )}

    {loadExamples && (isLoadingExamples || (examples && examples.length > 0)) && (
      <div className="space-y-2 pt-3 border-t border-border/40">
        <h6 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Examples</h6>
        {isLoadingExamples ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full rounded-md" />
            <Skeleton className="h-8 w-full rounded-md" />
          </div>
        ) : (
          <div className="space-y-2">
            {examples!.map((ex, i) => (
              <div key={i} className="text-xs border-l-2 border-accent/30 pl-2.5 py-1 bg-accent/[0.03] rounded-r-md">
                <p className="text-foreground/90 italic leading-snug">{ex.original}</p>
                {ex.translation && (
                  <p className="text-muted-foreground text-[11px] leading-snug mt-0.5">{ex.translation}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    )}

    <div className="flex flex-col gap-2 pt-2 border-t border-border/40">
      <DeckToggleButton
        inDeck={inDeck}
        onAdd={() => onAddToFlashcards(wt)}
        onRemove={() => onRemoveFromFlashcards(wt.word)}
        className="h-9 px-2 hover:bg-accent/10"
      />
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={(e) => {
                e.stopPropagation();
                const event = new CustomEvent('wordDeepDive', { detail: { word: wt.word } });
                document.dispatchEvent(event);
              }}
              size="sm"
              variant="ghost"
              className="justify-start h-9 px-2 hover:bg-accent/10 text-primary font-semibold"
            >
              <Languages className="h-4 w-4 mr-2.5" />
              More details →
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-[220px] text-xs leading-snug shadow-none">
            Opens a deeper look: etymology, nuances, synonyms, antonyms, and richer usage examples.
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  </div>
  );
};

const VIEW_MODES: { value: ViewMode; label: string; hint: string }[] = [
  { value: 'simple', label: 'Simple', hint: 'Translation, notes and the key grammar' },
  { value: 'detailed', label: 'Detailed', hint: 'Adds parts of speech, examples, other meanings and grammar notes' },
];

/** Simple | Detailed switch for how much the reading view shows. */
export const ViewModeSwitch = ({ value, onChange }: { value: ViewMode; onChange: (mode: ViewMode) => void }) => (
  <div role="radiogroup" aria-label="How much to show" className="inline-flex shrink-0 rounded-md border border-border/60 p-0.5">
    {VIEW_MODES.map((m) => (
      <button
        key={m.value}
        type="button"
        role="radio"
        aria-checked={value === m.value}
        title={m.hint}
        onClick={() => onChange(m.value)}
        className={cn(
          "h-10 px-3 rounded text-sm transition-colors",
          value === m.value ? "bg-primary/15 text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
        )}
      >
        {m.label}
      </button>
    ))}
  </div>
);

const ExplanationPanelSkeleton = ({ lineText }: { lineText: string }) => (
  <div className="flex flex-col h-full">
    <div className="space-y-2 pb-6 border-b border-border/40">
      <p className="text-lg font-bold leading-relaxed tracking-tight">{lineText}</p>
      <Skeleton className="h-5 w-4/5" />
    </div>
    <div className="flex-grow space-y-6 pt-6">
      <div className="space-y-3">
        <Skeleton className="h-3 w-24" />
        <div className="flex flex-wrap gap-2 pt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-16 rounded-md" />
          ))}
        </div>
      </div>
      <div className="space-y-2 pt-4 mt-4 border-t border-border/40">
        <Skeleton className="h-3 w-28" />
        <div className="space-y-2 pt-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
    </div>
  </div>
);

export function ExplanationPanel({
  selectedLineText,
  lineTranslation,
  isLoadingLineTranslation,
  explanation,
  isLoadingExplanation,
  onAddToFlashcards,
  deckTerms,
  onRemoveFromFlashcards,
  revealPolysemy,
  onToggleRevealPolysemy,
  selectedWord,
  lineWordDetails,
  isLoadingLineWordDetails,
  language,
  originalText,
  viewMode,
  onViewModeChange,
}: ExplanationPanelProps) {
  const detailed = viewMode === 'detailed';
  const [grammarPatterns, setGrammarPatterns] = useState<any[] | null>(null);
  const [isLoadingGrammar, setIsLoadingGrammar] = useState(false);
  const [grammarCache, setGrammarCache] = useState<Map<string, any[]>>(new Map());
  const [grammarFetchedForLine, setGrammarFetchedForLine] = useState<string | null>(null);
  const [grammarExpanded, setGrammarExpanded] = useState(false);

  useEffect(() => {
    setGrammarExpanded(false);
    setGrammarPatterns(null);
    setGrammarFetchedForLine(null);
  }, [selectedLineText]);

  useEffect(() => {
    if (!grammarExpanded || !selectedLineText) return;
    if (grammarFetchedForLine === selectedLineText) return;

    if (grammarCache.has(selectedLineText)) {
      setGrammarPatterns(grammarCache.get(selectedLineText) || null);
      setGrammarFetchedForLine(selectedLineText);
      return;
    }

    const fetchGrammar = async () => {
      setIsLoadingGrammar(true);
      try {
        const result = await getGrammarPatterns({
          text: selectedLineText,
          language,
        });

        if ('error' in result) {
          setGrammarPatterns(null);
        } else {
          setGrammarPatterns(result.patterns);
          setGrammarCache(prev => new Map(prev).set(selectedLineText, result.patterns));
        }
      } catch (error) {
        setGrammarPatterns(null);
      } finally {
        setIsLoadingGrammar(false);
        setGrammarFetchedForLine(selectedLineText);
      }
    };

    fetchGrammar();
  }, [grammarExpanded, selectedLineText, language, grammarCache, grammarFetchedForLine]);

  // Chips open the word's popover in the lyrics, so each word's details live in one place.
  const selectWord = (word: string) => {
    document.dispatchEvent(new CustomEvent('wordBadgeClick', { detail: { word } }));
  };

  const renderContent = () => {
    if (selectedLineText === null) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-6 text-center">
            <h3 className="text-lg font-bold text-foreground mb-2">Select a line to explore</h3>
            <p className="text-sm text-muted-foreground max-w-[240px]">
                Click a line to see its translation and notes.
            </p>
        </div>
      );
    }

    const hasCulturalExplanations = (explanation?.explanations?.length ?? 0) > 0;
    const hasWordDetailsList = (lineWordDetails?.length ?? 0) > 0;
    const shouldShowWordDetailSection = isLoadingLineWordDetails || hasWordDetailsList;

    const noDataYet = !lineTranslation && !hasWordDetailsList && !explanation;
    const anyLoading = isLoadingLineTranslation || isLoadingLineWordDetails || isLoadingExplanation;
    if (noDataYet && anyLoading) {
      return <ExplanationPanelSkeleton lineText={selectedLineText} />;
    }

    return (
      <div className="flex flex-col h-full">
        <div className="space-y-2 pb-6 border-b border-border/40">
          <p className="text-lg font-bold leading-relaxed tracking-tight">{selectedLineText}</p>
          {isLoadingLineTranslation ? (
            <Skeleton className="h-5 w-4/5" />
          ) : lineTranslation && (
            <p className="text-sm text-primary/80 italic font-medium">
              <span className="mr-2 opacity-50">↳</span>{lineTranslation}
            </p>
          )}
        </div>

        <div className="flex-grow space-y-4 overflow-y-auto pt-6 -mr-4 pr-4">
          {shouldShowWordDetailSection && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs uppercase tracking-widest text-muted-foreground font-bold">Word by Word</h4>
                {detailed && language === 'Spanish' && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onToggleRevealPolysemy(); }}
                    aria-pressed={revealPolysemy}
                    title="Highlight words that have other common meanings"
                    className={cn(
                      "inline-flex items-center gap-1.5 h-9 px-2 rounded text-xs font-semibold transition-colors",
                      revealPolysemy ? "text-orange-400" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Other meanings
                  </button>
                )}
              </div>
              {(
                <div>
                  {isLoadingLineWordDetails ? (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <Skeleton key={i} className="h-7 w-16 rounded-md" />
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {lineWordDetails?.map((wt, i) => {
                        const isSelected = eqIgnoreCase(selectedWord?.word, wt.word);
                        const isPolysemousFlag =
                          revealPolysemy &&
                          language === 'Spanish' &&
                          hasMultipleMeanings(wt.word) &&
                          (wt.alternateMeanings?.length ?? 0) >= 1;
                        return (
                          <Badge
                            key={i}
                            variant="outline"
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            className={cn(
                              "px-3 py-2 cursor-pointer hover:bg-accent/5 transition-colors flex flex-col items-center gap-1",
                              isSelected ? "bg-accent/10 border-accent/50 text-accent font-bold" : "text-muted-foreground border-border/40"
                            )}
                            onClick={() => selectWord(wt.word)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectWord(wt.word); }
                            }}
                          >
                            <span className="font-bold text-sm">{wt.word}</span>
                            <span className={cn(
                              "font-normal text-xs",
                              isPolysemousFlag
                                ? "text-orange-400 font-semibold opacity-100"
                                : "opacity-70"
                            )}>
                              {wt.translation}
                            </span>
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {(isLoadingExplanation || hasCulturalExplanations || (explanation && !hasCulturalExplanations)) && (
            <div className={cn("space-y-4", shouldShowWordDetailSection && "pt-4 mt-4 border-t border-border/40")}>
              <h4 className="text-xs uppercase tracking-widest text-muted-foreground font-bold">Cultural Context</h4>
              {(
                <div>
                  {isLoadingExplanation ? (
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-5/6" />
                    </div>
                  ) : hasCulturalExplanations ? (
                    <Accordion type="single" collapsible className="w-full space-y-2">
                      {explanation!.explanations.map((item, index) => (
                        <AccordionItem value={`item-${index}`} key={index} className="border-border/40 px-0">
                          <AccordionTrigger className="text-sm font-bold py-2.5 hover:no-underline hover:text-primary transition-colors text-left">
                            <div className="flex items-center gap-2">
                              {item.term}
                              {/* @ts-ignore */}
                              {item.appropriatenessLevel && <AppropriatenesBadge level={item.appropriatenessLevel} />}
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="pt-1 pb-4 space-y-4">
                            <p className="text-sm text-foreground/80 leading-relaxed">{item.explanation}</p>
                            {item.usageExamples && item.usageExamples.length > 0 && (
                              <div className="space-y-2">
                                {item.usageExamples.map((ex, i) => (
                                  <div key={i} className="text-xs text-muted-foreground italic border-l-2 border-primary/20 pl-3 py-1 bg-primary/[0.02] rounded-r-lg">{ex}</div>
                                ))}
                              </div>
                            )}
                            <DeckToggleButton
                              inDeck={deckTerms.has(item.term.toLowerCase())}
                              onAdd={() => onAddToFlashcards(item)}
                              onRemove={() => onRemoveFromFlashcards(item.term)}
                              className="h-8 text-xs px-3 hover:bg-primary/5"
                            />
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  ) : (
                    <p className="text-sm text-muted-foreground">No slang or cultural references in this line.</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border/40">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setGrammarExpanded(!grammarExpanded)}
            className="w-full justify-between h-9 px-0 text-muted-foreground hover:text-foreground hover:bg-transparent font-bold"
          >
            {detailed
              ? <span className="text-xs uppercase tracking-widest">Grammar notes</span>
              : <span className="text-sm font-normal">Grammar notes for this line</span>}
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", grammarExpanded && "rotate-180")} />
          </Button>
          {grammarExpanded && (
            <div className="mt-4 animate-in fade-in slide-in-from-top-1 duration-200 overflow-y-auto">
              {isLoadingGrammar ? (
                <div className="flex items-center gap-2 py-3">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-xs text-muted-foreground">Detecting patterns...</span>
                </div>
              ) : grammarPatterns && grammarPatterns.length > 0 ? (
                <div className="space-y-4">
                  {grammarPatterns.map((p, i) => (
                    <div key={i} className="space-y-2 p-4 rounded-xl bg-accent/[0.03] border border-accent/10">
                      <h5 className="text-xs font-bold text-accent uppercase tracking-wide">{p.patternName}</h5>
                      <p className="text-xs text-foreground/80 leading-relaxed font-medium">{p.explanation}</p>
                      {p.learnerTip && (
                        <div className="flex gap-2.5 items-start mt-3 p-3 rounded-lg bg-background/50 border border-border/40">
                          <Lightbulb className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                          <p className="text-[11px] text-foreground/70 font-medium leading-normal"><span className="text-accent font-bold">TIP:</span> {p.learnerTip}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground py-2">Nothing unusual about the grammar here.</p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <Card className="shadow-sm border-muted flex flex-col h-full min-h-0 flex-grow">
      <CardHeader className="pb-0 bg-muted/10 flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-xl font-bold tracking-tight font-headline">Context & Insights</CardTitle>
        <ViewModeSwitch value={viewMode} onChange={onViewModeChange} />
      </CardHeader>
      <CardContent className="pt-6 flex-grow min-h-0">
        {renderContent()}
      </CardContent>
    </Card>
  );
}
