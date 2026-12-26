"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { ContentUploader } from '@/components/lyricsleap/ContentUploader';
import { InteractiveTextView } from '@/components/lyricsleap/InteractiveTextView';
import { ExplanationPanel } from '@/components/lyricsleap/ExplanationPanel';
import { FlashcardDeck } from '@/components/lyricsleap/FlashcardDeck';
import { EditDetailsModal } from '@/components/lyricsleap/EditDetailsModal';
import { VocabularyTriageModal } from '@/components/lyricsleap/VocabularyTriageModal';
import { WordDeepDivePanel } from '@/components/lyricsleap/WordDeepDivePanel';
import { getFullTranslation, getMultilingualTranslation, getWordDeepDive, analyzeSongChunk } from '@/app/actions';
import { planSong, planSongAnalysis, chunkRequest, buildLineAnalysis, type LineAnalysis } from '@/lib/song-analysis';
import { SongAnalysisRunner } from '@/lib/song-analysis-runner';
import type { AIExplanation, Flashcard, WordDetails, WordDeepDive } from '@/types/lyricsleap';
import { useToast } from "@/hooks/use-toast";
import { getCachedAnalysis, setCachedAnalysis, clearAnalysisCache } from '@/lib/line-analysis-cache';
import { readSession, writeSession } from '@/lib/session-storage';
import { isPanelName, buildContentShareHash, readContentShareHash, buildDeckShareHash, readDeckShareHash, buildPrintHash, SHARE_URL_SOFT_CAP } from '@/lib/url-state';
import { SAMPLE_SONGS_BY_SLUG, getSampleSongByLyrics, getSampleSongSlugByLyrics } from '@/lib/sample-song-slugs';
import { splitWords } from '@/lib/song-tokenize';
import { buildSongPrint, PRINT_PREPARING_HASH } from '@/lib/print-song';
import type { OpenSong, SongListing } from '@/lib/library/library-song';
import { analytics } from '@/lib/analytics';
import { useFlashcardDeck } from '@/hooks/use-flashcard-deck';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Terminal } from "lucide-react";
import { useTheme } from '@/contexts/ThemeContext';
import { usePreferences, type ViewMode } from '@/contexts/PreferencesContext';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn, eqIgnoreCase } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { isMultilingual } from '@/lib/language-utils';
import { hasMultipleMeanings } from '@/lib/spanish-multi-meaning-words';
import dynamic from 'next/dynamic';

const FeedbackForm = dynamic(
  () => import("@/components/lyricsleap/FeedbackForm").then(m => m.FeedbackForm),
  { loading: () => <Skeleton className="h-48 w-full" />, ssr: false }
);


interface HomePageClientProps {
  /** Songs published from /admin/songs, for the start screen. */
  librarySongs?: SongListing[];
  /** The library song a /?song=<slug> link points to. */
  linkedSong?: OpenSong | null;
}

export default function HomePageClient({ librarySongs, linkedSong }: HomePageClientProps) {
  const { setTheme } = useTheme();
  const {
    preferredLanguage,
    setPreferredLanguage,
    viewMode,
    setViewMode,
    rememberSession,
    isHydrated: prefsHydrated,
  } = usePreferences();
  const [originalText, setOriginalText] = useState<string>("");
  const [lines, setLines] = useState<string[]>([]);
  const [currentLanguage, setCurrentLanguage] = useState<string>("Spanish");
  const [contentTitle, setContentTitle] = useState<string>("Imported Content");
  const [contentArtist, setContentArtist] = useState<string | undefined>(undefined);
  const [contentLanguages, setContentLanguages] = useState<string | undefined>(undefined);
  /** Set when a library song is open; built-in songs are recognized by their lyrics. */
  const [librarySlug, setLibrarySlug] = useState<string | undefined>(undefined);
  const songSlug = librarySlug ?? getSampleSongSlugByLyrics(originalText) ?? undefined;

  const [selectedLineIndex, setSelectedLineIndex] = useState<number | null>(null);
  const [selectedWord, setSelectedWord] = useState<{ word: string; lineIndex: number; wordIndex: number } | null>(null);
  
  const [aiExplanation, setAiExplanation] = useState<AIExplanation | null>(null);
  const [isLoadingExplanation, setIsLoadingExplanation] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [lineWordDetails, setLineWordDetails] = useState<WordDetails[] | null>(null);
  const [isLoadingLineWordDetails, setIsLoadingLineWordDetails] = useState<boolean>(false);
  
  const [selectedLineTranslation, setSelectedLineTranslation] = useState<string | null>(null);
  const [isLoadingLineTranslation, setIsLoadingLineTranslation] = useState<boolean>(false);


  const { toast } = useToast();

  const [fullTranslationLines, setFullTranslationLines] = useState<string[] | null>(null);
  const [isLoadingFullTranslation, setIsLoadingFullTranslation] = useState<boolean>(false);
  const [showTranslationSpinner, setShowTranslationSpinner] = useState<boolean>(false);
  const [showInlineTranslations, setShowInlineTranslations] = useState<boolean>(false);
  const [fullTranslationFetched, setFullTranslationFetched] = useState(false);

  // For deep dive (3rd panel)
  const [activeDeepDiveWord, setActiveDeepDiveWord] = useState<string | null>(null);
  const [deepDiveData, setDeepDiveData] = useState<WordDeepDive | null>(null);
  const [isLoadingDeepDive, setIsLoadingDeepDive] = useState(false);

  // For multilingual detection
  const [lineLanguages, setLineLanguages] = useState<string[] | null>(null);
  const [isLoadingMultilingualTranslation, setIsLoadingMultilingualTranslation] = useState<boolean>(false);
  const [useMultilingualMode, setUseMultilingualMode] = useState<boolean>(false);

  const [showEditDetailsModal, setShowEditDetailsModal] = useState(false);

  const {
    flashcards, sessionCards, setFlashcards, sessionCardCount, songKey, deckTerms, isCreatingFlashcards,
    handleAddToFlashcards, handleQuickAddToFlashcards, handleRemoveFlashcard, handleRemoveFlashcardByTerm,
    handleBuildDeck, handleCreateFlashcardsFromTriage, triage,
  } = useFlashcardDeck({
    lines, originalText, currentLanguage, contentTitle, contentArtist, songSlug,
    selectedLineIndex, selectedLineTranslation, lineWordDetails,
  });

  // For restart confirmation
  const [showRestartConfirm, setShowRestartConfirm] = useState<boolean>(false);

  // For Full-Screen Lyrics View
  const [isLyricsExpanded, setIsLyricsExpanded] = useState(false);

  // Word-by-Word "other meanings" highlight; the word popover follows it too.
  const [revealPolysemyToggle, setRevealPolysemy] = useState(false);
  // Simple view hides the toggle, so the highlight only shows in Detailed.
  const detailedView = viewMode === 'detailed';
  const revealPolysemy = detailedView && revealPolysemyToggle;
  const handleViewModeChange = useCallback((mode: ViewMode) => {
    if (mode === viewMode) return;
    setViewMode(mode);
    analytics.featureUsed('view_mode_change', { mode });
  }, [viewMode, setViewMode]);

  // Refs for rate limiting and debounce
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const prefetchTimerRef = useRef<NodeJS.Timeout | null>(null);
  /** Background analysis of the loaded song; line clicks read its results from the line cache. */
  const songAnalysisRef = useRef<SongAnalysisRunner | null>(null);
  useEffect(() => () => songAnalysisRef.current?.cancel(), []);
  const prefetchedDeepDiveRef = useRef<Set<string>>(new Set());
  const deepDiveDataCacheRef = useRef<Map<string, WordDeepDive>>(new Map());
  
  const userActiveRef = useRef(false);
  const userActiveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const markUserActive = useCallback(() => {
    userActiveRef.current = true;
    if (userActiveTimerRef.current) clearTimeout(userActiveTimerRef.current);
    userActiveTimerRef.current = setTimeout(() => {
      userActiveRef.current = false;
    }, 2500);
  }, []);

  const [fastFillWordDetails, setFastFillWordDetails] = useState<Map<string, WordDetails>>(new Map());
  const recordFastFillDetails = useCallback((details: WordDetails[]) => {
    if (!details.length) return;
    setFastFillWordDetails(prev => {
      const next = new Map(prev);
      for (const d of details) {
        if (currentLanguage === 'Spanish' && hasMultipleMeanings(d.word)) continue;
        next.set(d.word.toLowerCase(), d);
      }
      return next;
    });
  }, [currentLanguage]);
  const activeSelectionIdRef = useRef<number>(0);
  
  const router = useRouter();
  const searchParams = useSearchParams();

  const [year, setYear] = useState<number | null>(null);
  const [isClient, setIsClient] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setYear(new Date().getFullYear());
    setIsClient(true);

    const urlParams = new URLSearchParams(window.location.search);
    const hasSongSlug = !!urlParams.get('song');
    const sharedContent = readContentShareHash(window.location.hash);
    const sharedDeck = readDeckShareHash(window.location.hash);

    if (sharedDeck) {
      const imported: Flashcard[] = sharedDeck.cards.map((c, i) => ({
        id: `imported-${Date.now()}-${i}`,
        term: c.term,
        translation: c.translation,
        explanation: c.explanation,
        usageExamples: c.usageExamples,
        isEnriched: !!c.translation,
      }));
      setFlashcards(prev => {
        const existing = new Set(prev.map(f => f.term.toLowerCase()));
        const additions = imported.filter(c => !existing.has(c.term.toLowerCase()));
        return [...prev, ...additions];
      });
      toast({
        title: `Imported ${imported.length} flashcards`,
        description: 'Added to your deck. Duplicates were skipped.',
      });
      analytics.featureUsed('import_deck_link', { count: imported.length });
    }

    if (sharedContent) {
      handleContentSubmit(
        sharedContent.text,
        sharedContent.language,
        sharedContent.title,
        sharedContent.artist,
        sharedContent.languages,
      );
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (sharedDeck) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (hasSongSlug) {
      // Share links (/s/<slug> redirects to /?song=<slug>) open that built-in or library song.
      const song = SAMPLE_SONGS_BY_SLUG[urlParams.get('song')!];
      if (song) handleContentSubmit(song.lyrics, song.language, song.title, song.artist, song.languages);
      else if (linkedSong) handleLoadSampleSong(linkedSong);
      else toast({ title: "This song isn't available", description: 'It may have been taken down. Pick another one below.' });
    } else {
      const snap = readSession();
      if (snap) {
        handleContentSubmit(snap.originalText, snap.currentLanguage, snap.contentTitle, snap.contentArtist, snap.contentLanguages, snap.librarySlug, true);
        setFlashcards(snap.sessionCards ?? []);
        setLineLanguages(snap.lineLanguages ?? null);
        setUseMultilingualMode(!!snap.useMultilingualMode);
        if (snap.fullTranslationLines) {
          setFullTranslationLines(snap.fullTranslationLines);
          setFullTranslationFetched(true);
          setShowInlineTranslations(!!snap.showInlineTranslations);
        }
      }
    }
    setIsHydrated(true);
  }, [router, toast]);

  // Keeps the open song through a reload or a visit to another page, and between
  // visits when "Remember my song" is on. Waits until the saved song has been read.
  useEffect(() => {
    if (!prefsHydrated || !isHydrated) return;
    writeSession({
      originalText, contentTitle, contentArtist, contentLanguages, currentLanguage, librarySlug,
      sessionCards, fullTranslationLines, lineLanguages, showInlineTranslations, useMultilingualMode,
    }, { persistAcrossTabs: rememberSession });
  }, [
    prefsHydrated, isHydrated, rememberSession, originalText, contentTitle, contentArtist, contentLanguages,
    currentLanguage, librarySlug, sessionCards, fullTranslationLines, lineLanguages, showInlineTranslations,
    useMultilingualMode,
  ]);

  useEffect(() => {
    if (!prefsHydrated || !isHydrated) return;
    if (originalText) return;
    setCurrentLanguage(preferredLanguage);
  }, [prefsHydrated, isHydrated]);

  useEffect(() => {
    if (!prefsHydrated) return;
    if (currentLanguage && currentLanguage !== preferredLanguage) {
      setPreferredLanguage(currentLanguage);
    }
  }, [currentLanguage, prefsHydrated, preferredLanguage, setPreferredLanguage]);

  const showLearnReviewSections = !!originalText;

  const handleContentSubmit = async (text: string, language: string, title?: string, artist?: string, languages?: string, slug?: string, restored = false) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (prefetchTimerRef.current) {
      clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }

    const { lines: newLines, songText, chunks } = planSong(text, language);
    let finalTitle = title;
    let finalArtist = artist;
    if (!title) {
      const matchedSong = getSampleSongByLyrics(text);
      if (matchedSong) {
        finalTitle = matchedSong.title;
        finalArtist = matchedSong.artist;
      } else {
        finalTitle = "Imported Content";
        finalArtist = undefined;
      }
    }

    if (!restored) clearAnalysisCache();

    // A ?song= link names the song it opened; drop it once another song replaces that one,
    // or a reload would bring the old song back.
    if (isHydrated && new URLSearchParams(window.location.search).has('song')) {
      window.history.replaceState(null, '', window.location.pathname);
    }

    // Analyze the whole song in the background, top first. Each analyzed line
    // lands in the line cache, so clicking it fills the panel instantly.
    songAnalysisRef.current?.cancel();
    songAnalysisRef.current = null;
    if (newLines.some(l => l.trim())) {
      const analysisStarted = Date.now();
      songAnalysisRef.current = new SongAnalysisRunner({
        chunks,
        language,
        analyze: async (chunk) => {
          const res = await analyzeSongChunk(
            chunkRequest(chunk, { language, artist: finalArtist, songText }),
          );
          if ('error' in res) throw new Error(res.error);
          return res.lines;
        },
        onLine: (line, analysis) => {
          setCachedAnalysis(line.text, language, analysis.translation, analysis.explanation, analysis.wordDetails);
          recordFastFillDetails(analysis.wordDetails);
        },
        onDone: ({ analyzed, failed }) => {
          analytics.featureUsed('song_analysis_done', {
            song_title: finalTitle,
            analyzed_lines: analyzed,
            failed_lines: failed,
            duration_ms: Date.now() - analysisStarted,
          });
        },
      }).start();
    }

    setOriginalText(text);
    setLibrarySlug(slug);
    setCurrentLanguage(language);

    if (title) {
        setContentTitle(title);
        setContentArtist(artist);
        setContentLanguages(languages);
    } else {
        setContentTitle(finalTitle!);
        setContentArtist(finalArtist);
        if (!finalTitle || finalTitle === "Imported Content") setContentLanguages(undefined);
    }

    setLines(newLines);
    setSelectedLineIndex(null);
    setSelectedWord(null);
    setAiExplanation(null);
    setLineWordDetails(null);
    setSelectedLineTranslation(null);
    setFlashcards([]);
    setAiError(null);
    setFullTranslationLines(null);
    triage.reset();
    setShowInlineTranslations(false);
    setFullTranslationFetched(false);
    setShowTranslationSpinner(false);
    setIsLyricsExpanded(false);
    setActiveDeepDiveWord(null);
    setDeepDiveData(null);


    if (text.trim() && !restored) {
      const contentType = finalTitle && finalArtist ? 'sample' : (title ? 'upload' : 'paste');
      analytics.songLoaded(
        finalTitle || 'Unknown',
        finalArtist || 'Unknown',
        language,
        contentType
      );
    }
  };

  // Neighbors of a clicked line: make sure the song analysis covers them.
  // No per-line calls; the analysis (or its server cache) fills them in.
  const prefetchAdjacentLines = useCallback((currentIndex: number) => {
    const analysis = songAnalysisRef.current;
    if (!analysis || !lines.length) return;
    for (const idx of [currentIndex + 1, currentIndex - 1, currentIndex + 2, currentIndex - 2]) {
      const lineText = lines[idx];
      if (!lineText?.trim() || getCachedAnalysis(lineText, currentLanguage)) continue;
      if (!analysis.isPending(idx)) analysis.reanalyze(idx);
    }
  }, [lines, currentLanguage]);

  const fetchInsightsForLine = useCallback(async (lineIndex: number) => {
    if (lineIndex === null || !lines[lineIndex] || !lines[lineIndex].trim()) {
        setAiExplanation(null);
        setLineWordDetails(null);
        setSelectedLineTranslation(null);
        return;
    };

    const lineText = lines[lineIndex];
    const wordsInLine = splitWords(lineText);
    const selectionId = ++activeSelectionIdRef.current;

    const cachedData = getCachedAnalysis(lineText, currentLanguage);
    if (cachedData) {
      setSelectedLineTranslation(cachedData.lineTranslation);
      setAiExplanation(cachedData.explanation);
      setLineWordDetails(cachedData.lineWordDetails);
      if (cachedData.lineWordDetails) recordFastFillDetails(cachedData.lineWordDetails);
      setIsLoadingExplanation(false);
      setIsLoadingLineWordDetails(false);
      setIsLoadingLineTranslation(!cachedData.lineTranslation);
      setAiError(null);
      if (!cachedData.lineTranslation) {
        getFullTranslation({ lines: [lineText], sourceLanguage: currentLanguage, targetLanguage: 'English' })
          .then(result => {
            if (selectionId !== activeSelectionIdRef.current) return;
            if (!('error' in result)) {
              const translation = result.translatedLines[0] || null;
              setSelectedLineTranslation(translation);
              setCachedAnalysis(lineText, currentLanguage, translation, cachedData.explanation, cachedData.lineWordDetails);
            }
          })
          .finally(() => {
            if (selectionId !== activeSelectionIdRef.current) return;
            setIsLoadingLineTranslation(false);
          });
      }
      return;
    }

    setIsLoadingExplanation(true);
    setIsLoadingLineWordDetails(true);
    setIsLoadingLineTranslation(true);
    setAiError(null);

    // The background song analysis covers this line: move it to the front and
    // wait briefly (skeletons show meanwhile) instead of firing 3 more calls.
    const analysis = songAnalysisRef.current;
    // Failed or expired from the session cache: queue its chunk again (the
    // server answers repeats from its shared cache).
    if (analysis && !analysis.isPending(lineIndex)) analysis.reanalyze(lineIndex);
    if (analysis?.isPending(lineIndex)) {
      analysis.prioritize(lineIndex);
      const ready = await analysis.waitFor(lineIndex, 12_000);
      if (selectionId !== activeSelectionIdRef.current) return;
      const analyzed = ready ? getCachedAnalysis(lineText, currentLanguage) : null;
      if (analyzed) {
        setSelectedLineTranslation(analyzed.lineTranslation);
        setAiExplanation(analyzed.explanation);
        setLineWordDetails(analyzed.lineWordDetails);
        setIsLoadingExplanation(false);
        setIsLoadingLineWordDetails(false);
        setIsLoadingLineTranslation(false);
        return;
      }
      // Not ready in time or failed: fall back to the per-line calls below.
    }

    // Fallback: analyze just this line, with the same flow as the song
    // analysis so its answer matches the rest of the song.
    const [chunk] = planSongAnalysis([lineText], currentLanguage);
    const planned = chunk?.lines[0];
    let analyzed: LineAnalysis | null = null;
    let error: string | null = null;
    if (planned) {
      const res = await analyzeSongChunk(
        chunkRequest(chunk, { language: currentLanguage, artist: contentArtist, songText: lines.join('\n') }),
      );
      if ('error' in res) error = res.error;
      else analyzed = buildLineAnalysis(planned, res.lines.find(l => l.lineNumber === planned.lineNumber), currentLanguage, { allowPartial: true });
    }
    if (selectionId !== activeSelectionIdRef.current) return;
    if (analyzed) {
      setCachedAnalysis(lineText, currentLanguage, analyzed.translation, analyzed.explanation, analyzed.wordDetails);
      recordFastFillDetails(analyzed.wordDetails);
      setSelectedLineTranslation(analyzed.translation);
      setAiExplanation(analyzed.explanation);
      setLineWordDetails(analyzed.wordDetails);
    } else {
      setAiError(error ?? "Couldn't analyze this line. Try clicking it again.");
    }
    setIsLoadingExplanation(false);
    setIsLoadingLineWordDetails(false);
    setIsLoadingLineTranslation(false);
  }, [lines, currentLanguage, contentArtist, recordFastFillDetails]);

  // Hovered lines jump the song analysis queue. No per-line calls.
  const handleLineHover = useCallback((index: number) => {
    const lineText = lines[index];
    const analysis = songAnalysisRef.current;
    if (!analysis || !lineText?.trim() || getCachedAnalysis(lineText, currentLanguage)) return;
    if (analysis.isPending(index)) analysis.prioritize(index);
    else analysis.reanalyze(index);
  }, [lines, currentLanguage]);

  const handleLineSelect = useCallback((index: number) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (prefetchTimerRef.current) clearTimeout(prefetchTimerRef.current);
    markUserActive();

    if (selectedWord && selectedWord.lineIndex === index) return;
    if (index === selectedLineIndex && !selectedWord) return;

    setSelectedLineIndex(index);
    setSelectedWord(null);
    setActiveDeepDiveWord(null);
    setDeepDiveData(null);

    analytics.featureUsed('line_click', { song_title: contentTitle, line_index: index });
    fetchInsightsForLine(index);

    prefetchTimerRef.current = setTimeout(() => {
        prefetchAdjacentLines(index);
    }, 600);
  }, [selectedWord, selectedLineIndex, contentTitle, fetchInsightsForLine, prefetchAdjacentLines, markUserActive]);
  
  const handleWordSelect = useCallback((lineIndex: number, word: string, wordIndex: number) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (prefetchTimerRef.current) clearTimeout(prefetchTimerRef.current);
    markUserActive();

    const cleanedWord = word.replace(/^[.,!?;:"'()`-]+|[.,!?;:"'()`-]+$/g, '').trim();
    if (!cleanedWord) return;

    setSelectedWord({ word: cleanedWord, lineIndex, wordIndex });

    const isLineContextLoading = isLoadingExplanation || isLoadingLineWordDetails || isLoadingLineTranslation;
    if (lineIndex !== selectedLineIndex || !isLineContextLoading) {
      setSelectedLineIndex(lineIndex);
      if (lineIndex !== selectedLineIndex) {
        fetchInsightsForLine(lineIndex);
      }
    }
  }, [selectedLineIndex, fetchInsightsForLine, isLoadingExplanation, isLoadingLineWordDetails, isLoadingLineTranslation, markUserActive]);

  useEffect(() => {
    if (!selectedWord || selectedLineIndex === null) return;
    const contextLine = lines[selectedLineIndex] || '';
    if (!contextLine) return;
    const key = `${selectedWord.word.toLowerCase()}|${currentLanguage}|${contextLine}`;
    if (prefetchedDeepDiveRef.current.has(key)) return;
    if (prefetchedDeepDiveRef.current.size >= 200) {
      prefetchedDeepDiveRef.current.clear();
    }
    prefetchedDeepDiveRef.current.add(key);
    getWordDeepDive({
      term: selectedWord.word,
      language: currentLanguage,
      context: contextLine,
    }).catch(() => {
      prefetchedDeepDiveRef.current.delete(key);
    });
  }, [selectedWord, selectedLineIndex, lines, currentLanguage]);

  const handleDeepDive = async (word: string) => {
    if (activeDeepDiveWord === word) {
      setActiveDeepDiveWord(null);
      setDeepDiveData(null);
      return;
    }

    const contextLine = selectedLineIndex !== null ? lines[selectedLineIndex] : '';
    const cacheKey = `${word.toLowerCase()}|${currentLanguage}|${contextLine}`;
    const cached = deepDiveDataCacheRef.current.get(cacheKey);

    setActiveDeepDiveWord(word);

    if (cached) {
      setDeepDiveData(cached);
      setIsLoadingDeepDive(false);
      return;
    }

    setIsLoadingDeepDive(true);
    setDeepDiveData(null);

    try {
      const result = await getWordDeepDive({
        term: word,
        language: currentLanguage,
        context: contextLine,
      });

      if (!('error' in result)) {
        deepDiveDataCacheRef.current.set(cacheKey, result);
        setDeepDiveData(result);
      }
    } catch (error) {
      console.error('Deep dive error:', error);
    } finally {
      setIsLoadingDeepDive(false);
    }
  };

  useEffect(() => {
    // A Word-by-Word chip opens the same popover as clicking the word in the lyrics.
    // Chips list only the analyzed words, so find the word's position in the line itself.
    const handleWordBadgeClick = (e: Event) => {
      const customEvent = e as CustomEvent<{ word: string }>;
      if (selectedLineIndex === null) return;
      const words = splitWords(lines[selectedLineIndex] ?? '');
      const wordIndex = words.findIndex(w => eqIgnoreCase(w, customEvent.detail.word));
      if (wordIndex === -1) return;
      handleWordSelect(selectedLineIndex, words[wordIndex], wordIndex);
    };

    const handleWordDeepDiveEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ word: string }>;
      handleDeepDive(customEvent.detail.word);
    };

    document.addEventListener('wordBadgeClick', handleWordBadgeClick);
    document.addEventListener('wordDeepDive', handleWordDeepDiveEvent);
    return () => {
      document.removeEventListener('wordBadgeClick', handleWordBadgeClick);
      document.removeEventListener('wordDeepDive', handleWordDeepDiveEvent);
    };
  }, [selectedLineIndex, lines, handleWordSelect, handleDeepDive]);
  
  /**
   * The whole song's translation, read from the song analysis (line cache).
   * Only lines the analysis hasn't covered are sent to the translate flow.
   */
  const buildFullTranslation = async (): Promise<string[] | { error: string }> => {
    const out: (string | null)[] = lines.map(l => (l.trim() ? getCachedAnalysis(l, currentLanguage)?.lineTranslation ?? null : ''));
    const missing = out.flatMap((t, i) => (t === null ? [i] : []));
    if (missing.length > 0) {
      const result = await getFullTranslation({ lines: missing.map(i => lines[i]), sourceLanguage: currentLanguage, targetLanguage: 'English' });
      if ('error' in result) return result;
      missing.forEach((idx, k) => { out[idx] = result.translatedLines[k] ?? ''; });
    }
    return out as string[];
  };

  const handlePrintSong = async () => {
    if (!originalText.trim()) {
      toast({ title: "No Text", description: "Please provide some text to print.", variant: "destructive" });
      return;
    }

    analytics.printAction('lyrics', contentTitle, {
      language: currentLanguage
    });

    const showBlocked = () => toast({ title: "Couldn't open the print page", description: "Your browser blocked the new tab. Allow pop-ups for this site, then press Print again.", variant: "destructive" });

    let finalTranslatedLines = fullTranslationLines;
    let printWindow: Window | null = null;
    if (!finalTranslatedLines) {
      // Open the tab during the click: browsers block one opened after waiting for the translation.
      printWindow = window.open(`/print-song${PRINT_PREPARING_HASH}`, '_blank');
      if (!printWindow) {
        showBlocked();
        return;
      }
      setIsLoadingFullTranslation(true);
      setShowTranslationSpinner(true);
      const result = await buildFullTranslation().catch(() => ({ error: 'Could not translate the song. Please try again.' }));
      setIsLoadingFullTranslation(false);
      setShowTranslationSpinner(false);

      if ('error' in result) {
        printWindow.close();
        toast({ title: "Translation Error", description: result.error, variant: "destructive" });
        return;
      }
      finalTranslatedLines = result;
      setFullTranslationLines(result);
    }

    const printData = buildSongPrint({
      lines,
      translatedLines: finalTranslatedLines,
      language: currentLanguage,
      title: contentTitle,
      artist: contentArtist,
      notesFor: line => getCachedAnalysis(line, currentLanguage)?.explanation?.explanations ?? [],
      cards: flashcards,
    });
    const url = `/print-song${buildPrintHash(printData)}`;

    if (printWindow) {
      // If the reader closed the waiting tab, they changed their mind.
      if (!printWindow.closed) printWindow.location.replace(url);
    } else if (!window.open(url, '_blank')) {
      showBlocked();
    }
  };

  const handleToggleInlineTranslations = async (show: boolean) => {
    setShowInlineTranslations(show);
    if (show && !fullTranslationFetched) {
      analytics.featureUsed('toggle_inline_translations', { song_title: contentTitle, state: 'on' });
      setIsLoadingFullTranslation(true);
      setShowTranslationSpinner(true);
      setFullTranslationFetched(true);
      const result = await buildFullTranslation();
      if ('error' in result) {
          toast({ title: "Translation Error", description: result.error, variant: "destructive" });
          setFullTranslationLines(null);
          setFullTranslationFetched(false);
      } else {
          setFullTranslationLines(result);
      }
      setIsLoadingFullTranslation(false);
      setShowTranslationSpinner(false);
    }
  };

  const handleToggleMultilingualMode = async (enable: boolean) => {
    setUseMultilingualMode(enable);
    if (enable && (!fullTranslationLines || !lineLanguages)) {
      analytics.featureUsed('multilingual_translation', { song_title: contentTitle });
      setIsLoadingMultilingualTranslation(true);
      setShowTranslationSpinner(true);
      const result = await getMultilingualTranslation({ lines, knownLanguages: contentLanguages });
      setIsLoadingMultilingualTranslation(false);
      setShowTranslationSpinner(false);

      if ('error' in result) {
        toast({ title: "Detection Error", description: result.error, variant: "destructive" });
      } else {
        setFullTranslationLines(result.lineResults.map(r => r.translation));
        setLineLanguages(result.lineResults.map(r => r.detectedLanguage));
        setFullTranslationFetched(true);
      }
    }
  };

  const handleLoadSampleSong = (song: { lyrics: string; language: string; title: string; artist: string; languages?: string; slug?: string }) => {
    handleContentSubmit(song.lyrics, song.language, song.title, song.artist, song.languages, song.slug);
  };

  const handleSaveDetails = (newTitle: string, newArtist?: string) => {
    setContentTitle(newTitle);
    setContentArtist(newArtist);
    setShowEditDetailsModal(false);
  };

  // Citas are kept across songs; only session-only cards would be lost.
  const triggerRestart = () => {
    if (sessionCardCount > 0) {
        setShowRestartConfirm(true);
    } else {
        handleRestart();
    }
  }

  const handleRestart = () => {
    setTheme('default');
    handleContentSubmit("", currentLanguage, "", "");
  }

  const copyShareLink = async (
    shareUrl: string,
    opts: {
      tooLongTitle: string;
      tooLongDescription: string;
      successTitle: string;
      successDescription: string;
      analyticsEvent: string;
      analyticsProps?: Record<string, unknown>;
    },
  ) => {
    if (shareUrl.length > SHARE_URL_SOFT_CAP) {
      toast({ title: opts.tooLongTitle, description: opts.tooLongDescription, variant: 'destructive' });
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: opts.successTitle, description: opts.successDescription });
      analytics.featureUsed(opts.analyticsEvent, opts.analyticsProps ?? {});
    } catch {
      toast({ title: 'Could not copy link', description: shareUrl });
    }
  };

  const handleShareDeck = async () => {
    if (flashcards.length === 0) return;
    const hash = buildDeckShareHash({
      cards: flashcards.map(f => ({
        term: f.term,
        translation: f.translation,
        explanation: f.explanation,
        usageExamples: f.usageExamples,
      })),
    });
    await copyShareLink(`${window.location.origin}/${hash}`, {
      tooLongTitle: 'Deck too large to share as a link',
      tooLongDescription: 'Your deck has more cards than will fit in a link. Remove some cards and try again.',
      successTitle: 'Deck link copied',
      successDescription: `Paste it anywhere to share ${flashcards.length} flashcards.`,
      analyticsEvent: 'share_deck_link',
      analyticsProps: { count: flashcards.length },
    });
  };

  const handleShareContent = async () => {
    if (!originalText.trim()) return;
    const shareUrl = songSlug
      ? `${window.location.origin}/?song=${encodeURIComponent(songSlug)}`
      : `${window.location.origin}/${buildContentShareHash({
          text: originalText,
          title: contentTitle,
          artist: contentArtist,
          language: currentLanguage,
          languages: contentLanguages,
        })}`;
    await copyShareLink(shareUrl, {
      tooLongTitle: 'Content too long to share as a link',
      tooLongDescription: 'This song is too long to fit in a URL. Try Print & Save as PDF instead.',
      successTitle: 'Share link copied',
      successDescription: 'Paste it anywhere — anyone who opens it loads the same content.',
      analyticsEvent: 'share_content_link',
      analyticsProps: { is_sample: !!songSlug },
    });
  };

  const isSampleSong = !!songSlug;

  // Below xl the insights panel is under the lyrics; track whether it's on screen
  // so the bottom bar only shows while it isn't.
  const insightsRef = useRef<HTMLDivElement>(null);
  const [insightsInView, setInsightsInView] = useState(false);
  useEffect(() => {
    const el = insightsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInsightsInView(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [showLearnReviewSections, isLyricsExpanded]);

  const handleToggleLyricsExpanded = () => {
    setIsLyricsExpanded(prev => !prev);
  };

  return (
    <div className="flex flex-col min-h-screen bg-background relative overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-lg focus:shadow-lg"
      >
        Skip to main content
      </a>


      <div className="relative z-10 flex flex-col min-h-screen">
      <LyricsLeapHeader
        onRestart={showLearnReviewSections ? triggerRestart : undefined}
        onShare={showLearnReviewSections ? handleShareContent : undefined}
      />
      <main
        id="main-content"
        className={cn(
          "flex-grow container mx-auto p-4 flex flex-col",
          !isLyricsExpanded && "xl:grid xl:grid-cols-12 xl:gap-6"
        )}
        role="main"
      >
        
        {showLearnReviewSections ? (
           <>
            <div className={cn("flex flex-col min-w-0", isLyricsExpanded ? "xl:col-span-12" : "xl:col-span-7")}>
              <InteractiveTextView
                lines={lines}
                selectedLineIndex={selectedLineIndex}
                selectedWord={selectedWord}
                onLineSelect={handleLineSelect}
                onLineHover={handleLineHover}
                onWordSelect={handleWordSelect}
                onWordDeselect={() => setSelectedWord(null)}
                title={contentTitle}
                artist={contentArtist}
                languages={contentLanguages}
                onEditDetails={isSampleSong ? undefined : () => setShowEditDetailsModal(true)}
                showInlineTranslations={showInlineTranslations}
                onToggleInlineTranslations={handleToggleInlineTranslations}
                translatedLines={fullTranslationLines}
                lineLanguages={lineLanguages}
                isLoadingFullTranslation={isLoadingFullTranslation || isLoadingMultilingualTranslation}
                showTranslationSpinner={showTranslationSpinner}
                onPrintSong={handlePrintSong}
                isLyricsExpanded={isLyricsExpanded}
                onToggleLyricsExpanded={handleToggleLyricsExpanded}
                onQuickAddToFlashcards={handleQuickAddToFlashcards}
                deckTerms={deckTerms}
                onRemoveFromFlashcards={handleRemoveFlashcardByTerm}
                revealPolysemy={revealPolysemy}
                detailed={detailedView}
                isMultilingual={isMultilingual(contentLanguages)}
                useMultilingualMode={useMultilingualMode}
                onToggleMultilingualMode={handleToggleMultilingualMode}
                lineWordDetails={lineWordDetails}
                isLoadingLineWordDetails={isLoadingLineWordDetails}
                language={currentLanguage}
                fastFillWordDetails={fastFillWordDetails}
              />
            </div>
            
            {!isLyricsExpanded && (
              <>
                {/* Insights stay in view while the lyrics scroll with the page. */}
                <div
                  ref={insightsRef}
                  className="xl:col-span-5 flex flex-col gap-6 mt-6 xl:mt-0 xl:sticky xl:top-4 xl:self-start xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto scroll-mt-4 [&>*]:shrink-0"
                >
                  <ExplanationPanel
                    selectedLineText={selectedLineIndex !== null ? lines[selectedLineIndex] : null}
                    lineTranslation={selectedLineTranslation}
                    isLoadingLineTranslation={isLoadingLineTranslation}
                    explanation={aiExplanation}
                    isLoadingExplanation={isLoadingExplanation}
                    onAddToFlashcards={handleAddToFlashcards}
                    deckTerms={deckTerms}
                    onRemoveFromFlashcards={handleRemoveFlashcardByTerm}
                    revealPolysemy={revealPolysemy}
                    onToggleRevealPolysemy={() => setRevealPolysemy(v => !v)}
                    selectedWord={selectedWord}
                    lineWordDetails={lineWordDetails}
                    isLoadingLineWordDetails={isLoadingLineWordDetails}
                    language={currentLanguage}
                    originalText={originalText}
                    viewMode={viewMode}
                    onViewModeChange={handleViewModeChange}
                  />

                  <FlashcardDeck
                    flashcards={flashcards}
                    onRemoveFlashcard={handleRemoveFlashcard}
                    isCreating={isCreatingFlashcards}
                    onShareDeck={handleShareDeck}
                    onBuildDeck={handleBuildDeck}
                    reviewHref={songKey ? `/cita/review?song=${encodeURIComponent(songKey)}` : undefined}
                    isLoadingBuildDeck={triage.isLoading}
                    hasContent={!!originalText.trim()}
                  />
                </div>

              </>
            )}
          </>
        ) : (
          <div className="w-full lg:col-span-12 flex flex-col justify-start pt-8 flex-grow">
            <div className="max-w-2xl mx-auto w-full">
              <ContentUploader 
                onContentSubmit={handleContentSubmit}
                onLoadSampleSong={handleLoadSampleSong}
                librarySongs={librarySongs}
                currentLanguage={currentLanguage}
                onLanguageChange={setCurrentLanguage}
              />
              {aiError && ( 
                <Alert variant="destructive" className="my-6">
                  <Terminal className="h-4 w-4" />
                  <AlertTitle>Error</AlertTitle>
                  <AlertDescription>{aiError}</AlertDescription>
                </Alert>
              )}
            </div>
            
          </div>
        )}

      </main>
      {showLearnReviewSections && (
        <WordDeepDivePanel
          word={activeDeepDiveWord}
          data={deepDiveData}
          isLoading={isLoadingDeepDive}
          onClose={() => setActiveDeepDiveWord(null)}
        />
      )}

      {/* Phones and tablets: the insights panel sits below the lyrics, so show the
          tapped line's translation right here with a jump to the full notes. */}
      {showLearnReviewSections && !isLyricsExpanded && selectedLineIndex !== null && lines[selectedLineIndex]?.trim() && !insightsInView && (
        <div className="xl:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="container mx-auto flex items-center gap-3">
            <p className="flex-1 min-w-0 text-sm text-primary/90 italic truncate">
              {selectedLineTranslation ?? (isLoadingLineTranslation ? 'Translating…' : lines[selectedLineIndex])}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={() => insightsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              Line notes
            </Button>
          </div>
        </div>
      )}

      <footer className="text-center p-6 border-t border-border/50 backdrop-blur-sm text-sm text-muted-foreground mt-auto">
        <div className="flex items-center justify-center gap-4">
          {isClient && <span>LyricsLeap &copy; {year}</span>}
          <span>·</span>
          <a href="/about" className="text-primary hover:text-primary/80 transition-colors">About &amp; Feedback</a>
          {librarySlug && (
            <>
              <span>·</span>
              <a href={`/about?report=${librarySlug}#feedback`} className="text-primary hover:text-primary/80 transition-colors">Report this song</a>
            </>
          )}
        </div>
      </footer>
      </div>

      <VocabularyTriageModal
        isOpen={triage.isOpen}
        onClose={triage.close}
        vocabulary={triage.vocabulary}
        onCreateFlashcards={handleCreateFlashcardsFromTriage}
        isLoading={triage.isLoading}
        language={currentLanguage}
        originalText={originalText}
        vocabularyDetails={triage.vocabularyDetails}
        notes={triage.notes}
        contextFor={triage.contextFor}
      />
      <EditDetailsModal
        isOpen={showEditDetailsModal}
        onClose={() => setShowEditDetailsModal(false)}
        currentTitle={contentTitle}
        currentArtist={contentArtist}
        onSave={handleSaveDetails}
      />
      
       <AlertDialog open={showRestartConfirm} onOpenChange={setShowRestartConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to start over?</AlertDialogTitle>
            <AlertDialogDescription>
              This will clear the current song and {sessionCardCount} flashcard{sessionCardCount === 1 ? '' : 's'} that aren&apos;t saved to palabra cita. Your citas stay saved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRestart}>Yes, Start Over</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
