"use client";

import { cn } from "@/lib/utils";
import { segmentLine } from '@/lib/song-tokenize';
import { Skeleton } from "@/components/ui/skeleton";
import { useRef, useState, MouseEvent, useEffect, useMemo } from "react";
import { Button } from "../ui/button";
import { Pencil, User, Loader2, Languages, Maximize, Minimize } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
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
  /** Omit to hide the pencil (sample songs already have a title and artist). */
  onEditDetails?: () => void;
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
  /** Detailed view: word popovers show the part of speech and load examples right away. */
  detailed?: boolean;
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
  detailed = false,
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
  const prefetchedExamplesRef = useRef<Set<string>>(new Set());
  const hoverIntentTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lineHoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [isSmallScreen, setIsSmallScreen] = useState(false);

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
                  "cursor-pointer hover:bg-primary/[0.08] rounded px-1 -mx-1 py-0.5 transition-colors duration-200 inline-block font-medium",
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
                  detailed={detailed}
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

  // One renderer for both layouts. Lyrics flow with the page (no inner scroll
  // box or "show full lyrics" fold); Expand only spreads them into columns.
  const renderLine = (line: string, index: number) => {
    if (!line.trim() && !showInlineTranslations) return <div key={index} className="h-6" />;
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
          "px-3 py-2 rounded-xl transition-colors duration-200 break-inside-avoid",
          isSelected ? "bg-accent/5 ring-1 ring-accent/10" : "hover:bg-muted/30",
        )}
      >
        <p className="whitespace-pre-wrap break-words text-base leading-relaxed font-medium tracking-tight">
          {getWordSpans(line, index)}
          {lineLanguages?.[index] && showInlineTranslations && (
            <span className="ml-2 align-middle text-[10px] font-bold text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded uppercase tracking-wider">
              {formatLanguageDisplay(lineLanguages[index], false)}
            </span>
          )}
        </p>
        {showInlineTranslations && translatedLines?.[index] && (
          <p className="text-sm text-primary/70 italic mt-1 whitespace-pre-wrap leading-relaxed">
            <span className="mr-2 opacity-40">↳</span>
            {translatedLines[index]}
          </p>
        )}
      </div>
    );
  };

  return (
    <Card className="border-muted flex flex-col relative" ref={containerRef}>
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
          {onEditDetails && (
            <Button variant="ghost" size="icon" onClick={onEditDetails} aria-label="Edit title and artist" className="h-9 w-9 hover:bg-primary/10">
              <Pencil className="h-4 w-4" />
            </Button>
          )}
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

      <CardContent
        className={cn("py-4 px-2", isLyricsExpanded && "px-6")}
        style={isLyricsExpanded ? { columns: '320px', columnGap: '2.5rem' } : undefined}
      >
        {lines.map(renderLine)}
      </CardContent>
    </Card>
  );
}
