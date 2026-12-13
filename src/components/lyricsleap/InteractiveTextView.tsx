"use client";

import { cn } from "@/lib/utils";
import { segmentLine } from '@/lib/song-tokenize';
import { Skeleton } from "@/components/ui/skeleton";
import { useRef, useState, MouseEvent, useEffect, useMemo } from "react";
import { Button } from "../ui/button";
import { Music, Pencil, User, Loader2, Languages, ChevronDown, ChevronUp, Maximize, Minimize, Plus, ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { ScrollArea } from "../ui/scroll-area";
import { PrintSongButton } from "./PrintSongButton";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "../ui/tooltip";
import { formatLanguageDisplay } from "@/lib/language-utils";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import type { WordDetails } from "@/types/lyricsleap";
import { WordDetailPopoverContent } from "./ExplanationPanel";
import { generateWordExamples } from "@/app/actions";
import { hasMultipleMeanings } from "@/lib/spanish-multi-meaning-words";

const PREFETCH_DEDUP_CAP = 200;

interface InteractiveTextViewProps {
  lines: string[];
  selectedLineIndex: number | null;
  selectedWord: { word: string; lineIndex: number; wordIndex: number } | null;
  onLineSelect: (index: number) => void;
  onWordSelect: (lineIndex: number, word: string, wordIndex: number) => void;
  onWordDeselect?: () => void;
  isProcessing?: boolean;
  title: string;
  artist?: string;
  languages?: string;
  onEditDetails: () => void;
  showInlineTranslations: boolean;
  onToggleInlineTranslations: (show: boolean) => void;
  translatedLines: string[] | null;
  lineLanguages?: string[] | null;
  isLoadingFullTranslation: boolean;
  showTranslationSpinner: boolean;
  onPrintSong: () => void;
  isLyricsExpanded: boolean;
  onToggleLyricsExpanded: () => void;
  onQuickAddToFlashcards: (term: string) => void;
  /** Lowercased terms already in the deck. */
  deckTerms: Set<string>;
  onRemoveFromFlashcards: (term: string) => void;
  /** Word-by-Word "other meanings" toggle; when on, the popover lists them too. */
  revealPolysemy?: boolean;
  isMultilingual?: boolean;
  useMultilingualMode?: boolean;
  onToggleMultilingualMode?: (enable: boolean) => void;
  lineWordDetails: WordDetails[] | null;
  isLoadingLineWordDetails: boolean;
  language: string;
  // Last-seen WordDetails per lowercase word from previously-loaded lines,
  // excluding known-polysemous words. Used as a stale fallback so the popover
  // can paint instantly while the line-scoped batch is still loading.
  fastFillWordDetails?: Map<string, WordDetails>;
  // Called when the user hovers a line for >200 ms — used to prefetch before click.
  onLineHover?: (index: number) => void;
}

const LINES_PER_PAGE = 18;

export function InteractiveTextView({
  lines,
  selectedLineIndex,
  selectedWord,
  onLineSelect,
  onWordSelect,
  onWordDeselect,
  isProcessing = false,
  title,
  artist,
  languages,
  onEditDetails,
  showInlineTranslations,
  onToggleInlineTranslations,
  translatedLines,
  lineLanguages,
  isLoadingFullTranslation,
  showTranslationSpinner,
  onPrintSong,
  isLyricsExpanded,
  onToggleLyricsExpanded,
  onQuickAddToFlashcards,
  deckTerms,
  onRemoveFromFlashcards,
  revealPolysemy = false,
  isMultilingual = false,
  useMultilingualMode = false,
  onToggleMultilingualMode,
  lineWordDetails,
  isLoadingLineWordDetails,
  language,
  fastFillWordDetails,
  onLineHover,
}: InteractiveTextViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const prefetchedExamplesRef = useRef<Set<string>>(new Set());
  const hoverIntentTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lineHoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isContentExpanded, setIsContentExpanded] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [isSmallScreen, setIsSmallScreen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  const wordDetailsByWord = useMemo(() => {
    const map = new Map<string, WordDetails>();
    lineWordDetails?.forEach(d => map.set(d.word.toLowerCase(), d));
    return map;
  }, [lineWordDetails]);

  useEffect(() => {
    setIsClient(true);
    const checkScreenSize = () => {
      setIsSmallScreen(window.innerWidth < 1024);
    };
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);
  
  const totalPages = Math.max(1, Math.ceil(lines.length / LINES_PER_PAGE));

  useEffect(() => {
    if (selectedLineIndex !== null && !isLyricsExpanded) {
      const lineElement = containerRef.current?.querySelector(`[data-line-index="${selectedLineIndex}"]`);
      if (lineElement) {
        lineElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [selectedLineIndex, isLyricsExpanded]);

  const getWordSpans = (lineText: string, lineIdx: number) => {
    return segmentLine(lineText).map(({ text: segment, wordIndex }, segIdx) => {
      if (wordIndex !== null) {
        const wordIdx = wordIndex;
        const segmentLower = segment.toLowerCase();
        const isSelectedWord = selectedWord?.lineIndex === lineIdx &&
                             selectedWord?.word.toLowerCase() === segmentLower &&
                             selectedWord?.wordIndex === wordIdx;

        // Prefer line-scoped details. Fall back to fastFillWordDetails (last
        // seen on a different line, polysemous words excluded by the parent)
        // so the popover paints instantly instead of flashing skeleton while
        // the line batch is in flight.
        const wordInfo = selectedLineIndex === lineIdx
          ? wordDetailsByWord.get(segmentLower) ?? fastFillWordDetails?.get(segmentLower) ?? null
          : null;

        return (
          <Popover
            key={`word-${lineIdx}-${wordIdx}`}
            open={isSelectedWord}
            onOpenChange={(open) => {
              if (!open && isSelectedWord) onWordDeselect?.();
            }}
          >
            <PopoverTrigger asChild>
              <span
                className={cn(
                  "cursor-pointer hover:bg-primary/[0.08] rounded px-1 py-0.5 transition-all duration-200 inline-block font-medium",
                  isSelectedWord && "bg-primary/10 ring-1 ring-primary/30 shadow-sm"
                )}
                onClick={(e) => {
                  e.stopPropagation();
                  onWordSelect(lineIdx, segment, wordIdx);
                }}
                onMouseEnter={() => {
                  const key = `${segment.toLowerCase()}|${language}|${lineText}`;
                  if (prefetchedExamplesRef.current.has(key)) return;
                  // 150 ms hover-intent: filter pass-through hovers (mouse
                  // moving across the song) so we don't fire Gemini calls for
                  // words the user isn't actually considering.
                  if (hoverIntentTimerRef.current) clearTimeout(hoverIntentTimerRef.current);
                  hoverIntentTimerRef.current = setTimeout(() => {
                    if (prefetchedExamplesRef.current.has(key)) return;
                    if (prefetchedExamplesRef.current.size >= PREFETCH_DEDUP_CAP) {
                      prefetchedExamplesRef.current.clear();
                    }
                    prefetchedExamplesRef.current.add(key);
                    generateWordExamples({
                      term: segment,
                      language,
                      context: lineText,
                      count: 2,
                    }).catch(() => {
                      prefetchedExamplesRef.current.delete(key);
                    });
                  }, 150);
                }}
                onMouseLeave={() => {
                  if (hoverIntentTimerRef.current) {
                    clearTimeout(hoverIntentTimerRef.current);
                    hoverIntentTimerRef.current = null;
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onWordSelect(lineIdx, segment, wordIdx);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={`Word: ${segment}`}
                aria-pressed={isSelectedWord}
              >
                {segment}
              </span>
            </PopoverTrigger>
            <PopoverContent
              className="w-64 p-4 border border-border/60 bg-card/98 backdrop-blur-md animate-in zoom-in-95" 
              side="top" 
              align="center"
              sideOffset={12}
            >
              {isLoadingLineWordDetails && !wordInfo ? (
                <div className="space-y-3">
                  <p className="font-bold text-base text-foreground">{segment}</p>
                  <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
                </div>
              ) : wordInfo ? (
                <WordDetailPopoverContent
                  wt={wordInfo}
                  onAddToFlashcards={() => onQuickAddToFlashcards(segment)}
                  inDeck={deckTerms.has(segment.toLowerCase())}
                  onRemoveFromFlashcards={() => onRemoveFromFlashcards(segment)}
                  language={language}
                  context={lineText}
                  showAlternates={
                    revealPolysemy &&
                    language === 'Spanish' &&
                    hasMultipleMeanings(wordInfo.word) &&
                    (wordInfo.alternateMeanings?.length ?? 0) >= 1
                  }
                />
              ) : (
                <div className="py-2 text-center text-sm text-muted-foreground">
                  Could not retrieve details for this word.
                </div>
              )}
            </PopoverContent>
          </Popover>
        );
      }
      return <span key={`space-${lineIdx}-${segIdx}`}>{segment}</span>;
    });
  };

  const renderSkeleton = () => (
    <Card className="shadow-sm flex flex-col">
      <CardHeader>
        <Skeleton className="h-8 w-3/4 rounded-md" />
        <Skeleton className="h-4 w-1/2 rounded-md" />
      </CardHeader>
      <CardContent className="pt-0 space-y-2 flex-1">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="p-2 rounded">
            <Skeleton className="h-6 w-full mb-1" />
            <Skeleton className="h-6 w-3/4" />
          </div>
        ))}
      </CardContent>
    </Card>
  );

  if (isProcessing) {
    return renderSkeleton();
  }

  if (!lines || lines.length === 0) {
    return (
      <div className="p-6 bg-card rounded-lg shadow-sm min-h-[200px] flex items-center justify-center border border-muted">
        <p className="text-muted-foreground text-center">No content to display. Please upload some text.</p>
      </div>
    );
  }

  const showExpansionButton = lines.length > 10;
  const currentLinesForPage = isLyricsExpanded 
    ? lines.slice(currentPage * LINES_PER_PAGE, (currentPage + 1) * LINES_PER_PAGE)
    : lines;
  
  return (
    <Card className="shadow-sm border-muted overflow-hidden flex flex-col h-full relative" ref={containerRef}>
      <CardHeader className="pb-4 bg-muted/5 border-b border-border/40">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <CardTitle className="font-headline text-2xl tracking-tight">
              {title}
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5 mt-1.5 font-medium">
              {artist ? (
                <>
                  <User className="h-4 w-4" /> {artist}
                  {languages && <span className="ml-2 text-muted-foreground font-normal">({languages})</span>}
                </>
              ) : (
                <span className="italic">Artist not specified</span>
              )}
            </CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={onEditDetails} aria-label="Edit title and artist" className="h-9 w-9 hover:bg-primary/10">
            <Pencil className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-4 pt-4 border-t border-border/40">
          <div className="flex items-center space-x-2 relative flex-wrap gap-y-2">
            {isMultilingual && onToggleMultilingualMode ? (
              <Button
                variant={useMultilingualMode ? "default" : "outline"}
                size="sm"
                onClick={() => onToggleMultilingualMode(!useMultilingualMode)}
                disabled={isLoadingFullTranslation}
                className="h-8 text-xs font-bold px-3"
              >
                {showTranslationSpinner
                  ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  : <Languages className="mr-2 h-3.5 w-3.5" />}
                {useMultilingualMode ? "Hide Translation" : "Use Multilingual"}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onToggleInlineTranslations(!showInlineTranslations)}
                disabled={isLoadingFullTranslation}
                className="h-8 text-xs font-bold px-3"
              >
                {showTranslationSpinner
                  ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  : <Languages className="mr-2 h-3.5 w-3.5" />}
                {showInlineTranslations ? "Hide Translation" : "Show Translation"}
              </Button>
            )}
             <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={isClient && isSmallScreen ? 0 : -1}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onToggleLyricsExpanded}
                      disabled={isClient && isSmallScreen}
                      aria-pressed={isLyricsExpanded}
                      className="h-8 text-xs font-bold px-3"
                    >
                      {isLyricsExpanded ? <Minimize className="mr-2 h-3.5 w-3.5" /> : <Maximize className="mr-2 h-3.5 w-3.5" />}
                      {isLyricsExpanded ? "Collapse" : "Expand"}
                    </Button>
                  </span>
                </TooltipTrigger>
                {isClient && isSmallScreen && (
                  <TooltipContent>
                    <p>Switch to a larger screen to use Expanded View.</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>
          </div>
          <PrintSongButton onClick={onPrintSong} />
        </div>
      </CardHeader>

      <CardContent className={cn(
          "flex-grow flex flex-col min-h-0 relative",
          !isContentExpanded && showExpansionButton && !isLyricsExpanded ? "h-[500px]" : "h-auto",
          isLyricsExpanded && "p-0"
        )}>
        {isLyricsExpanded ? (
          <div className="flex-grow flex flex-col overflow-hidden">
             <div className="flex-grow p-8 overflow-y-auto" style={{ columns: '350px', columnGap: '3rem' }}>
                {currentLinesForPage.map((line, index) => {
                    const originalIndex = currentPage * LINES_PER_PAGE + index;
                    if (!line.trim() && !showInlineTranslations) return <div key={originalIndex} className="h-8" />;
                    return (
                      <div
                        key={originalIndex}
                        data-line-index={originalIndex}
                        onClick={() => onLineSelect(originalIndex)}
                        onMouseEnter={() => {
                          if (!onLineHover) return;
                          lineHoverTimerRef.current = setTimeout(() => onLineHover(originalIndex), 200);
                        }}
                        onMouseLeave={() => {
                          if (lineHoverTimerRef.current) clearTimeout(lineHoverTimerRef.current);
                        }}
                        className={cn(
                          "p-3 rounded-xl transition-all duration-200 break-inside-avoid mb-2",
                          originalIndex === selectedLineIndex ? "bg-accent/5 ring-1 ring-accent/10 shadow-sm" : "hover:bg-muted/30",
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words text-base flex items-center gap-2 flex-wrap font-medium tracking-tight">
                          <span>{getWordSpans(line, originalIndex)}</span>
                          {lineLanguages?.[originalIndex] && showInlineTranslations && (
                            <span className="text-[10px] font-bold text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded uppercase tracking-wider">
                              {formatLanguageDisplay(lineLanguages[originalIndex], false)}
                            </span>
                          )}
                        </p>
                        {showInlineTranslations && translatedLines?.[originalIndex] && (
                          <p className="text-sm text-primary/70 italic mt-2 whitespace-pre-wrap leading-relaxed">
                            <span className="mr-2 opacity-40">↳</span>
                            {translatedLines[originalIndex]}
                          </p>
                        )}
                      </div>
                    );
                })}
              </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-4 p-4 border-t border-border/40 bg-muted/5">
                <Button variant="ghost" size="icon" onClick={() => setCurrentPage(p => Math.max(0, p - 1))} disabled={currentPage === 0} className="h-9 w-9"><ArrowLeft className="h-5 w-5" /></Button>
                <span className="text-sm font-bold tabular-nums">Page {currentPage + 1} / {totalPages}</span>
                <Button variant="ghost" size="icon" onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))} disabled={currentPage === totalPages - 1} className="h-9 w-9"><ArrowRight className="h-5 w-5" /></Button>
              </div>
            )}
          </div>
        ) : (
          <ScrollArea
            ref={scrollAreaRef}
            className="absolute inset-0 px-2"
          >
            <div className="py-6 pb-20 space-y-3">
              {lines.map((line, index) => {
                if (!line.trim() && !showInlineTranslations) {
                  return <div key={index} className="h-8" />;
                }
                const isSelected = index === selectedLineIndex;
                return (
                  <div
                    key={index}
                    data-line-index={index}
                    onClick={() => onLineSelect(index)}
                    onMouseEnter={() => {
                      if (!onLineHover) return;
                      lineHoverTimerRef.current = setTimeout(() => onLineHover(index), 200);
                    }}
                    onMouseLeave={() => {
                      if (lineHoverTimerRef.current) clearTimeout(lineHoverTimerRef.current);
                    }}
                    className={cn(
                      "p-3 rounded-xl transition-all duration-300 break-inside-avoid",
                      isSelected ? "bg-accent/5 ring-1 ring-accent/10 shadow-sm" : "hover:bg-muted/30",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words text-base flex items-center gap-2 flex-wrap font-medium tracking-tight">
                      <span>{getWordSpans(line, index)}</span>
                      {lineLanguages?.[index] && showInlineTranslations && (
                        <span className="text-[10px] font-bold text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded uppercase tracking-wider">
                          {formatLanguageDisplay(lineLanguages[index], false)}
                        </span>
                      )}
                    </p>
                    {showInlineTranslations && translatedLines?.[index] && (
                      <p className="text-base text-primary/70 italic mt-2 whitespace-pre-wrap leading-relaxed">
                        <span className="mr-2 opacity-40">↳</span>
                        {translatedLines[index]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        )}
        {!isContentExpanded && showExpansionButton && !isLyricsExpanded && (
            <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-card via-card/80 to-transparent pointer-events-none" />
        )}
      </CardContent>

      {showExpansionButton && !isLyricsExpanded && (
        <CardFooter className="flex items-center justify-center p-0 border-t border-border/20 bg-muted/5">
          <Button
            variant="link"
            onClick={() => setIsContentExpanded(!isContentExpanded)}
            className="w-full text-muted-foreground hover:text-primary text-xs h-10 font-bold uppercase tracking-widest"
          >
            {isContentExpanded ? (
              <ChevronUp className="h-4 w-4 mr-2" />
            ) : (
              <ChevronDown className="h-4 w-4 mr-2" />
            )}
            {isContentExpanded ? "Show Less" : "Show Full Lyrics"}
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
