"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { ContentUploader } from '@/components/lyricsleap/ContentUploader';
import { InteractiveTextView } from '@/components/lyricsleap/InteractiveTextView';
import { ExplanationPanel } from '@/components/lyricsleap/ExplanationPanel';
import { FlashcardDeck } from '@/components/lyricsleap/FlashcardDeck';
import { SuggestedFlashcardsModal } from '@/components/lyricsleap/SuggestedFlashcardsModal';
import { EditDetailsModal } from '@/components/lyricsleap/EditDetailsModal';
import { VocabularyTriageModal } from '@/components/lyricsleap/VocabularyTriageModal';
import { WordDeepDivePanel } from '@/components/lyricsleap/WordDeepDivePanel';
import { getCulturalContext, getSuggestedFlashcards, getFullTranslation, getLineWordDetails, getVocabulary, getMultilingualTranslation, getVocabularyTriage, getWordDeepDive } from '@/app/actions';
import type { AIExplanation, ExplanationItem, Flashcard, WordDetails, ProficiencyLevel, WordDeepDive } from '@/types/lyricsleap';
import { useToast } from "@/hooks/use-toast";
import { getCachedAnalysis, setCachedAnalysis, clearAnalysisCache } from '@/lib/line-analysis-cache';
import { readSession, writeSession } from '@/lib/session-storage';
import { isPanelName, buildContentShareHash, readContentShareHash, buildDeckShareHash, readDeckShareHash, buildPrintHash, SHARE_URL_SOFT_CAP } from '@/lib/url-state';
import { SAMPLE_SONGS_BY_SLUG, getSampleSongSlugByLyrics } from '@/lib/sample-song-slugs';
import { normalizeText, splitLines, splitWords } from '@/lib/song-tokenize';
import { analytics } from '@/lib/analytics';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Terminal, BookOpen } from "lucide-react";
import { useTheme } from '@/contexts/ThemeContext';
import { usePreferences } from '@/contexts/PreferencesContext';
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
import {
  SAMPLE_SONG_NUEVAYOL,
  SAMPLE_SONG_TITI,
  SAMPLE_SONG_SAFAERA,
  SAMPLE_SONG_YO_PERREO,
  SAMPLE_SONG_DAKITI,
  SAMPLE_SONG_CALLAITA,
  SAMPLE_SONG_MOSCOW,
  SAMPLE_SONG_MONACO,
  SAMPLE_SONG_DTMF,
  SAMPLE_SONG_BAILE,
} from '@/data/sample-songs';
import { cn, eqIgnoreCase } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { isMultilingual } from '@/lib/language-utils';
import { hasMultipleMeanings } from '@/lib/spanish-multi-meaning-words';
import dynamic from 'next/dynamic';

const FeedbackForm = dynamic(
  () => import("@/components/lyricsleap/FeedbackForm").then(m => m.FeedbackForm),
  { loading: () => <Skeleton className="h-48 w-full" />, ssr: false }
);


export default function HomePageClient() {
  const { setTheme } = useTheme();
  const {
    preferredLanguage,
    setPreferredLanguage,
    preferredProficiencyLevel,
    setPreferredProficiencyLevel,
    rememberSession,
    isHydrated: prefsHydrated,
  } = usePreferences();
  const [originalText, setOriginalText] = useState<string>("");
  const [lines, setLines] = useState<string[]>([]);
  const [currentLanguage, setCurrentLanguage] = useState<string>("Spanish");
  const [contentTitle, setContentTitle] = useState<string>("Imported Content");
  const [contentArtist, setContentArtist] = useState<string | undefined>(undefined);
  const [contentLanguages, setContentLanguages] = useState<string | undefined>(undefined);

  const [selectedLineIndex, setSelectedLineIndex] = useState<number | null>(null);
  const [selectedWord, setSelectedWord] = useState<{ word: string; lineIndex: number; wordIndex: number } | null>(null);
  
  const [aiExplanation, setAiExplanation] = useState<AIExplanation | null>(null);
  const [isLoadingExplanation, setIsLoadingExplanation] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [lineWordDetails, setLineWordDetails] = useState<WordDetails[] | null>(null);
  const [isLoadingLineWordDetails, setIsLoadingLineWordDetails] = useState<boolean>(false);
  
  const [selectedLineTranslation, setSelectedLineTranslation] = useState<string | null>(null);
  const [isLoadingLineTranslation, setIsLoadingLineTranslation] = useState<boolean>(false);

  const [showSuggestionsModal, setShowSuggestionsModal] = useState<boolean>(false);
  const [suggestedFlashcards, setSuggestedFlashcards] = useState<ExplanationItem[] | null>(null);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState<boolean>(false);

  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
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

  // For Vocabulary Triage Feature
  const [showTriageModal, setShowTriageModal] = useState<boolean>(false);
  const [isLoadingTriage, setIsLoadingTriage] = useState<boolean>(false);
  const [triageVocabulary, setTriageVocabulary] = useState<string[] | null>(null);
  const [triageVocabularyDetails, setTriageVocabularyDetails] = useState<WordDetails[] | null>(null);
  const [isCreatingFlashcards, setIsLoadingCreatingFlashcards] = useState<boolean>(false);

  // Proficiency level (subtle, backend-ready)
  const [proficiencyLevel, setProficiencyLevel] = useState<ProficiencyLevel | undefined>(undefined);

  // For text processing state
  const [isProcessingText, setIsLoadingProcessingText] = useState<boolean>(false);
  
  // For restart confirmation
  const [showRestartConfirm, setShowRestartConfirm] = useState<boolean>(false);

  // For Full-Screen Lyrics View
  const [isLyricsExpanded, setIsLyricsExpanded] = useState(false);

  // Refs for rate limiting and debounce
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const prefetchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const prefetchCacheRef = useRef<Set<number>>(new Set());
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
        { prefetchTranslation: true },
      );
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (sharedDeck) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (!hasSongSlug) {
      const snap = readSession();
      if (snap) {
        setOriginalText(snap.originalText);
        setLines(snap.lines);
        setContentTitle(snap.contentTitle);
        setContentArtist(snap.contentArtist);
        setContentLanguages(snap.contentLanguages);
        setCurrentLanguage(snap.currentLanguage);
        setProficiencyLevel(snap.proficiencyLevel);
        setFlashcards(snap.flashcards);
        setFullTranslationLines(snap.fullTranslationLines);
        setLineLanguages(snap.lineLanguages);
        setShowInlineTranslations(snap.showInlineTranslations);
        setUseMultilingualMode(snap.useMultilingualMode);
        setFullTranslationFetched(snap.fullTranslationLines !== null);
        const urlHasView = urlParams.has('line') || urlParams.has('panel');
        if (!urlHasView && snap.selectedLineIndex !== null) {
          const seed = new URLSearchParams(urlParams);
          seed.set('line', String(snap.selectedLineIndex));
          if (snap.selectedWord) seed.set('word', String(snap.selectedWord.wordIndex));
          router.replace(`/?${seed.toString()}`);
        }
      }
    }
    setIsHydrated(true);
  }, [router, toast]);

  useEffect(() => {
    if (!prefsHydrated || !isHydrated) return;
    if (originalText) return;
    setCurrentLanguage(preferredLanguage);
    if (preferredProficiencyLevel !== undefined) {
      setProficiencyLevel(preferredProficiencyLevel);
    }
  }, [prefsHydrated, isHydrated]);

  useEffect(() => {
    if (!prefsHydrated) return;
    if (currentLanguage && currentLanguage !== preferredLanguage) {
      setPreferredLanguage(currentLanguage);
    }
  }, [currentLanguage, prefsHydrated, preferredLanguage, setPreferredLanguage]);

  useEffect(() => {
    if (!prefsHydrated) return;
    if (proficiencyLevel !== preferredProficiencyLevel) {
      setPreferredProficiencyLevel(proficiencyLevel);
    }
  }, [proficiencyLevel, prefsHydrated, preferredProficiencyLevel, setPreferredProficiencyLevel]);

  const showLearnReviewSections = !!originalText;

  const handleContentSubmit = async (text: string, language: string, title?: string, artist?: string, languages?: string, options?: { prefetchTranslation?: boolean }) => {
    const { prefetchTranslation } = options || { prefetchTranslation: false };

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (prefetchTimerRef.current) {
      clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }

    const newLines = splitLines(normalizeText(text));
    let finalTitle = title;
    let finalArtist = artist;
    if (!title) {
      const sampleSongs = [
        SAMPLE_SONG_NUEVAYOL, SAMPLE_SONG_TITI, SAMPLE_SONG_SAFAERA,
        SAMPLE_SONG_YO_PERREO, SAMPLE_SONG_DAKITI, SAMPLE_SONG_CALLAITA,
        SAMPLE_SONG_MOSCOW, SAMPLE_SONG_MONACO, SAMPLE_SONG_DTMF, SAMPLE_SONG_BAILE,
      ];
      const matchedSong = sampleSongs.find(song => song.lyrics === text);
      if (matchedSong) {
        finalTitle = matchedSong.title;
        finalArtist = matchedSong.artist;
      } else {
        finalTitle = "Imported Content";
        finalArtist = undefined;
      }
    }

    clearAnalysisCache();
    prefetchCacheRef.current.clear();

    if (prefetchTranslation && newLines.some(l => l.trim())) {
      const firstIdx = newLines.findIndex(l => l.trim());
      if (firstIdx >= 0) {
        (async () => {
          const lineText = newLines[firstIdx];
          if (getCachedAnalysis(lineText, language)) return;
          try {
            const wordsInLine = splitWords(lineText);
            const [transRes, ctxRes, detRes] = await Promise.all([
              getFullTranslation({ lines: [lineText], sourceLanguage: language, targetLanguage: 'English' }),
              getCulturalContext({ text: lineText, language, artist: finalArtist, proficiencyLevel }),
              getLineWordDetails({ terms: wordsInLine, language, context: lineText }),
            ]);
            const translation = !('error' in transRes) ? transRes.translatedLines[0] || null : null;
            const explanation = !('error' in ctxRes) ? ctxRes : null;
            const details = !('error' in detRes)
              ? detRes.details.filter((d): d is WordDetails => d !== null)
              : null;
            setCachedAnalysis(lineText, language, translation, explanation, details);
            if (details) recordFastFillDetails(details);
            prefetchCacheRef.current.add(firstIdx);
          } catch (err) {
            console.debug('[line-0 race-warm failed]', err);
          }
        })();
      }
    }

    setIsLoadingProcessingText(true);
    await new Promise(resolve => setTimeout(resolve, 500));

    setOriginalText(text);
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
    setSuggestedFlashcards(null);
    setFullTranslationLines(null);
    setTriageVocabulary(null);
    setShowInlineTranslations(false);
    setFullTranslationFetched(false);
    setShowTranslationSpinner(false);
    setIsLyricsExpanded(false);
    setActiveDeepDiveWord(null);
    setDeepDiveData(null);

    if (prefetchTranslation && newLines.some(l => l.trim())) {
      (async () => {
        analytics.featureUsed('prefetch_translation', { song_title: finalTitle });
        setIsLoadingFullTranslation(true);
        setFullTranslationFetched(true);
        const result = await getFullTranslation({ lines: newLines, sourceLanguage: language, targetLanguage: "English" });
        if ('error' in result) {
            // Background prefetch: fail quietly; the user can still request the translation explicitly.
            console.warn("Full translation prefetch failed:", result.error);
            setFullTranslationLines(null);
            setFullTranslationFetched(false);
        } else {
            setFullTranslationLines(result.translatedLines);
            analytics.aiCost('full_translation_prefetch', 0.01, {
              line_count: newLines.length,
            });
        }

        setIsLoadingFullTranslation(false);

        const translatedLines = !('error' in result) ? result.translatedLines : [];
        const waitForIdle = async () => {
          while (userActiveRef.current) {
            await new Promise(r => setTimeout(r, 400));
          }
        };
        const warmLine = async (i: number) => {
          const lineText = newLines[i];
          if (!lineText || !lineText.trim()) return;
          if (getCachedAnalysis(lineText, language)) {
            prefetchCacheRef.current.add(i);
            return;
          }
          await waitForIdle();
          try {
            const wordsInLine = splitWords(lineText);
            const [contextRes, detailsRes] = await Promise.all([
              getCulturalContext({ text: lineText, language, artist: finalArtist, proficiencyLevel }),
              getLineWordDetails({ terms: wordsInLine, language, context: lineText }),
            ]);
            const explanation = 'error' in contextRes ? null : contextRes;
            const details = 'error' in detailsRes ? null : detailsRes.details.filter((d): d is WordDetails => d !== null);
            const translation = translatedLines[i] ?? null;
            setCachedAnalysis(lineText, language, translation, explanation, details);
            if (details) recordFastFillDetails(details);
            prefetchCacheRef.current.add(i);
          } catch (err) {
            console.debug(`[song-load prefetch line ${i} failed]`, err);
          }
        };

        const lineIndices = newLines.map((_, i) => i);
        const CONCURRENCY = lineIndices.length > 25 ? 3 : 2;
        (async () => {
          let cursor = 0;
          const workers = Array.from({ length: Math.min(CONCURRENCY, lineIndices.length) }, async () => {
            while (cursor < lineIndices.length) {
              const i = cursor++;
              await warmLine(i);
            }
          });
          await Promise.all(workers);
        })();
      })();
    }

    setIsLoadingProcessingText(false);

    if (text.trim()) {
      const contentType = finalTitle && finalArtist ? 'sample' : (title ? 'upload' : 'paste');
      analytics.songLoaded(
        finalTitle || 'Unknown',
        finalArtist || 'Unknown',
        language,
        contentType
      );

      toast({
        title: "Content Processed!",
        description: "Your text is now ready. Click a line to begin.",
      });
    }
  };

  const progressiveResultsRef = useRef<{
    lineText: string;
    translation: string | null;
    explanation: AIExplanation | null;
    wordDetails: WordDetails[] | null;
    completed: number;
  } | null>(null);

  const tryCacheProgressiveResults = useCallback(() => {
    const r = progressiveResultsRef.current;
    if (r && r.completed >= 3) {
      setCachedAnalysis(r.lineText, currentLanguage, r.translation, r.explanation, r.wordDetails);
      progressiveResultsRef.current = null;
    }
  }, [currentLanguage]);

  const prefetchAdjacentLines = useCallback(async (currentIndex: number) => {
    if (!lines.length) return;

    const linesToPrefetch = [
      currentIndex + 1,
      currentIndex - 1,
      currentIndex + 2,
      currentIndex - 2,
    ].filter(
      idx => idx >= 0 && idx < lines.length && !prefetchCacheRef.current.has(idx)
    );

    for (const idx of linesToPrefetch) {
      const lineText = lines[idx];
      if (!lineText || !lineText.trim()) continue;

      if (getCachedAnalysis(lineText, currentLanguage)) {
        prefetchCacheRef.current.add(idx);
        continue;
      }

      prefetchCacheRef.current.add(idx);
      const wordsInLine = splitWords(lineText);

      try {
        const [translationRes, contextRes, detailsRes] = await Promise.all([
          getFullTranslation({ lines: [lineText], sourceLanguage: currentLanguage, targetLanguage: "English" }),
          getCulturalContext({ text: lineText, language: currentLanguage, artist: contentArtist, proficiencyLevel }),
          getLineWordDetails({ terms: wordsInLine, language: currentLanguage, context: lineText }),
        ]);
        const translation = 'error' in translationRes ? null : translationRes.translatedLines[0] || null;
        const explanation = 'error' in contextRes ? null : contextRes;
        const wordDetailsArr = 'error' in detailsRes ? null : detailsRes.details.filter((d): d is WordDetails => d !== null);

        setCachedAnalysis(lineText, currentLanguage, translation, explanation, wordDetailsArr);
        if (wordDetailsArr) recordFastFillDetails(wordDetailsArr);
      } catch (err) {
        console.debug(`[prefetch fail line ${idx}]`, err);
        prefetchCacheRef.current.delete(idx);
      }
    }
  }, [lines, currentLanguage, contentArtist, proficiencyLevel, recordFastFillDetails]);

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

    progressiveResultsRef.current = {
      lineText,
      translation: null,
      explanation: null,
      wordDetails: null,
      completed: 0,
    };

    if (fullTranslationLines && fullTranslationLines[lineIndex]) {
      const translation = fullTranslationLines[lineIndex];
      setSelectedLineTranslation(translation);
      setIsLoadingLineTranslation(false);
      if (progressiveResultsRef.current?.lineText === lineText) {
        progressiveResultsRef.current.translation = translation;
        progressiveResultsRef.current.completed++;
        tryCacheProgressiveResults();
      }
    } else {
      getFullTranslation({ lines: [lineText], sourceLanguage: currentLanguage, targetLanguage: "English" })
        .then((result) => {
          if (selectionId !== activeSelectionIdRef.current) return;
          if (!('error' in result)) {
            const translation = result.translatedLines[0] || null;
            setSelectedLineTranslation(translation);
            analytics.aiCost('line_translation', 0.001, { line_count: 1 });
            if (progressiveResultsRef.current?.lineText === lineText) {
              progressiveResultsRef.current.translation = translation;
            }
          }
        })
        .finally(() => {
          if (selectionId !== activeSelectionIdRef.current) return;
          setIsLoadingLineTranslation(false);
          if (progressiveResultsRef.current?.lineText === lineText) {
            progressiveResultsRef.current.completed++;
            tryCacheProgressiveResults();
          }
        });
    }

    getCulturalContext({ text: lineText, language: currentLanguage, artist: contentArtist, proficiencyLevel })
      .then((result) => {
        if (selectionId !== activeSelectionIdRef.current) return;
        if ('error' in result) {
          setAiError(`Cultural context: ${result.error}`);
        } else {
          setAiExplanation(result);
          analytics.aiCost('cultural_context', 0.002, { line_length: lineText.length });
          if (progressiveResultsRef.current?.lineText === lineText) {
            progressiveResultsRef.current.explanation = result;
          }
        }
      })
      .catch((error) => {
        if (selectionId !== activeSelectionIdRef.current) return;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setAiError(errorMessage);
        toast({ title: "Cultural Context Error", description: errorMessage, variant: "destructive" });
      })
      .finally(() => {
        if (selectionId !== activeSelectionIdRef.current) return;
        setIsLoadingExplanation(false);
        if (progressiveResultsRef.current?.lineText === lineText) {
          progressiveResultsRef.current.completed++;
          tryCacheProgressiveResults();
        }
      });

    getLineWordDetails({ terms: wordsInLine, language: currentLanguage, context: lineText })
      .then((result) => {
        if (selectionId !== activeSelectionIdRef.current) return;
        if ('error' in result) {
          setLineWordDetails(null);
          toast({ title: "Word Detail Error", description: result.error, variant: "destructive" });
        } else {
          const details = result.details.filter((d): d is WordDetails => d !== null);
          setLineWordDetails(details);
          recordFastFillDetails(details);
          analytics.aiCost('word_details', 0.003, { word_count: wordsInLine.length });
          if (progressiveResultsRef.current?.lineText === lineText) {
            progressiveResultsRef.current.wordDetails = details;
          }
        }
      })
      .catch((error) => {
        if (selectionId !== activeSelectionIdRef.current) return;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        toast({ title: "Word Details Error", description: errorMessage, variant: "destructive" });
      })
      .finally(() => {
        if (selectionId !== activeSelectionIdRef.current) return;
        setIsLoadingLineWordDetails(false);
        if (progressiveResultsRef.current?.lineText === lineText) {
          progressiveResultsRef.current.completed++;
          tryCacheProgressiveResults();
        }
      });
  }, [lines, currentLanguage, toast, fullTranslationLines, contentArtist, proficiencyLevel, tryCacheProgressiveResults, recordFastFillDetails]);

  const handleLineHover = useCallback((index: number) => {
    if (prefetchCacheRef.current.has(index)) return;
    const lineText = lines[index];
    if (!lineText?.trim()) return;
    if (getCachedAnalysis(lineText, currentLanguage)) {
      prefetchCacheRef.current.add(index);
      return;
    }
    prefetchCacheRef.current.add(index);
    const wordsInLine = splitWords(lineText);
    Promise.all([
      getFullTranslation({ lines: [lineText], sourceLanguage: currentLanguage, targetLanguage: 'English' }),
      getCulturalContext({ text: lineText, language: currentLanguage, artist: contentArtist, proficiencyLevel }),
      getLineWordDetails({ terms: wordsInLine, language: currentLanguage, context: lineText }),
    ]).then(([translationRes, contextRes, detailsRes]) => {
      const translation = 'error' in translationRes ? null : translationRes.translatedLines[0] || null;
      const explanation = 'error' in contextRes ? null : contextRes;
      const wordDetails = 'error' in detailsRes ? null : detailsRes.details.filter((d): d is WordDetails => d !== null);
      setCachedAnalysis(lineText, currentLanguage, translation, explanation, wordDetails);
      if (wordDetails) recordFastFillDetails(wordDetails);
    }).catch(() => {
      prefetchCacheRef.current.delete(index);
    });
  }, [lines, currentLanguage, contentArtist, proficiencyLevel, recordFastFillDetails]);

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
    const key = `${selectedWord.word.toLowerCase()}|${currentLanguage}|${contextLine}|${proficiencyLevel}`;
    if (prefetchedDeepDiveRef.current.has(key)) return;
    if (prefetchedDeepDiveRef.current.size >= 200) {
      prefetchedDeepDiveRef.current.clear();
    }
    prefetchedDeepDiveRef.current.add(key);
    getWordDeepDive({
      term: selectedWord.word,
      language: currentLanguage,
      context: contextLine,
      proficiencyLevel,
    }).catch(() => {
      prefetchedDeepDiveRef.current.delete(key);
    });
  }, [selectedWord, selectedLineIndex, lines, currentLanguage, proficiencyLevel]);

  const handleDeepDive = async (word: string) => {
    if (activeDeepDiveWord === word) {
      setActiveDeepDiveWord(null);
      setDeepDiveData(null);
      return;
    }

    const contextLine = selectedLineIndex !== null ? lines[selectedLineIndex] : '';
    const cacheKey = `${word.toLowerCase()}|${currentLanguage}|${contextLine}|${proficiencyLevel}`;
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
        proficiencyLevel,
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
    const handleWordBadgeClick = (e: Event) => {
      const customEvent = e as CustomEvent<{ word: string; wordIndex: number }>;
      if (selectedLineIndex !== null) {
        handleWordSelect(selectedLineIndex, customEvent.detail.word, customEvent.detail.wordIndex);
      }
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
  }, [selectedLineIndex, handleWordSelect, handleDeepDive]);
  
  const handleAddToFlashcards = (item: ExplanationItem) => {
    const newFlashcard: Flashcard = {
      id: crypto.randomUUID(),
      term: item.term,
      explanation: item.explanation,
      usageExamples: item.usageExamples || [],
      isEnriched: false,
    };
    if (flashcards.find(fc => eqIgnoreCase(fc.term, item.term))) {
      toast({ title: "Already Added", description: `"${item.term}" is already in your flashcards.`});
      return;
    }

    analytics.featureUsed('manual_flashcard_add', {
      word: item.term,
      song_title: contentTitle
    });

    setFlashcards(prev => [...prev, newFlashcard]);
    toast({ title: "Flashcard Added!", description: `"${item.term}" added to your deck.` });
  };
  
  const handleAddToFlashcardsFromDetails = (details: WordDetails) => {
      const newFlashcard: Flashcard = {
        id: crypto.randomUUID(),
        term: details.word,
        translation: details.translation,
        explanation: `Root: ${details.rootWord || details.word}`,
        isEnriched: false,
      };

      if (flashcards.find(fc => eqIgnoreCase(fc.term, newFlashcard.term))) {
        toast({ title: "Already Added", description: `"${newFlashcard.term}" is already in your flashcards.`});
        return;
      }

      setFlashcards(prev => [...prev, newFlashcard]);
      toast({ title: "Flashcard Added!", description: `"${newFlashcard.term}" added to your deck.` });
  };

  const handleQuickAddToFlashcards = async (term: string) => {
    if (flashcards.find(fc => eqIgnoreCase(fc.term, term))) {
        toast({ title: "Already Added", description: `"${term}" is already in your flashcards.` });
        return;
    }

    const loaded = lineWordDetails?.find(d => eqIgnoreCase(d.word, term));
    const initialExplanation = loaded ? `Root: ${loaded.rootWord || loaded.word}` : 'Fetching details...';

    const newFlashcard: Flashcard = {
        id: crypto.randomUUID(),
        term: term,
        translation: loaded?.translation,
        explanation: initialExplanation,
        isEnriched: false,
    };
    setFlashcards(prev => [...prev, newFlashcard]);

    toast({
      title: "Flashcard Added!",
      description: `"${term}" added to your deck.`,
      action: <Button variant="secondary" size="sm" onClick={() => handleRemoveFlashcard(newFlashcard.id)}>Undo</Button>,
    });

    if (loaded) return;

    const result = await getLineWordDetails({ terms: [term], language: currentLanguage });
    if ('error' in result || !result.details?.[0]) {
        setFlashcards(prev => prev.map(fc => 
            fc.id === newFlashcard.id 
            ? { ...fc, explanation: 'Details could not be fetched.' } 
            : fc
        ));
    } else {
        const details = result.details[0];
        setFlashcards(prev => prev.map(fc => 
            fc.id === newFlashcard.id 
            ? { ...fc, translation: details.translation, explanation: `Root: ${details.rootWord || details.word}` } 
            : fc
        ));
    }
  };


  const handleFetchSuggestions = async () => {
    if (!originalText.trim()) return;
    setIsLoadingSuggestions(true);
    setShowSuggestionsModal(true);

    analytics.featureUsed('suggest_flashcards', { song_title: contentTitle });

    const result = await getSuggestedFlashcards({ text: originalText, language: currentLanguage, count: 15, proficiencyLevel });
    setIsLoadingSuggestions(false);
    if ('error' in result) {
      toast({ title: "Suggestions Error", description: result.error, variant: "destructive" });
    } else {
      setSuggestedFlashcards(result.suggestions);
      analytics.aiCost('suggest_flashcards', 0.005, { text_length: originalText.length });
    }
  };

  const handleAddSelectedSuggestions = (selectedItems: ExplanationItem[]) => {
    const existingTermsLower = new Set(flashcards.map(fc => fc.term.toLowerCase()));
    const newFlashcardsToAdd: Flashcard[] = [];
    selectedItems.forEach(item => {
      const termLower = item.term.toLowerCase();
      if (!existingTermsLower.has(termLower)) {
        newFlashcardsToAdd.push({
          id: crypto.randomUUID(),
          term: item.term,
          explanation: item.explanation,
          usageExamples: item.usageExamples || [],
          isEnriched: false,
        });
        existingTermsLower.add(termLower);
      }
    });
    const addedCount = newFlashcardsToAdd.length;

    if (addedCount > 0) {
      setFlashcards(prev => [...prev, ...newFlashcardsToAdd]);
    }

    if (addedCount > 0) {
      toast({ title: "Flashcards Added!", description: `${addedCount} new flashcards added to your deck.` });
    } else if (selectedItems.length > 0) {
      toast({ title: "No New Flashcards", description: "Selected items were already in your deck or no new items to add." });
    }
  };

  const handleRemoveFlashcard = (id: string) => {
    setFlashcards(prev => prev.filter(card => card.id !== id));
    toast({ title: "Flashcard Removed", variant: "default" });
  };
  
  const handlePrintSong = async () => {
    if (!originalText.trim()) {
      toast({ title: "No Text", description: "Please provide some text to print.", variant: "destructive" });
      return;
    }

    analytics.printAction('lyrics', contentTitle, {
      language: currentLanguage
    });

    let finalTranslatedLines = fullTranslationLines;
    if (!finalTranslatedLines) {
      toast({ title: "Translating...", description: "Fetching full translation before printing." });
      setIsLoadingFullTranslation(true);
      setShowTranslationSpinner(true);
      const result = await getFullTranslation({ lines, sourceLanguage: currentLanguage, targetLanguage: "English" });
      setIsLoadingFullTranslation(false);
      setShowTranslationSpinner(false);

      if ('error' in result) {
        toast({ title: "Translation Error", description: result.error, variant: "destructive" });
        return;
      }
      finalTranslatedLines = result.translatedLines;
      setFullTranslationLines(result.translatedLines);
    }

    const printData = {
      originalLines: lines,
      translatedLines: finalTranslatedLines,
      sourceLanguage: currentLanguage,
      title: contentTitle,
      artist: contentArtist,
    };

    try {
      const printWindow = window.open(`/print-song${buildPrintHash(printData)}`, '_blank');
      if (!printWindow) {
        toast({ title: "Popup Blocked?", description: "Could not open print page. Please check your browser's popup blocker settings.", variant: "destructive" });
      }
    } catch (error) {
      console.error("Failed to open print window:", error);
      toast({ title: "Error Opening Print Page", description: "Could not open print page.", variant: "destructive" });
    }
  };

  const handleToggleInlineTranslations = async (show: boolean) => {
    setShowInlineTranslations(show);
    if (show && !fullTranslationFetched) {
      analytics.featureUsed('toggle_inline_translations', { song_title: contentTitle, state: 'on' });
      setIsLoadingFullTranslation(true);
      setShowTranslationSpinner(true);
      setFullTranslationFetched(true);
      const result = await getFullTranslation({ lines, sourceLanguage: currentLanguage, targetLanguage: "English" });
      if ('error' in result) {
          toast({ title: "Translation Error", description: result.error, variant: "destructive" });
          setFullTranslationLines(null);
          setFullTranslationFetched(false);
      } else {
          setFullTranslationLines(result.translatedLines);
          analytics.aiCost('full_translation', 0.01, { line_count: lines.length });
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

  const handlePrintFlashcards = () => {
    if (flashcards.length === 0) {
      toast({ title: "No Flashcards", description: "Please add some flashcards to your deck first.", variant: "destructive" });
      return;
    }

    analytics.printAction('flashcards', contentTitle, {
      card_count: flashcards.length
    });

    const flashcardsToPrintData = {
      flashcards: flashcards,
      title: contentTitle,
      artist: contentArtist,
    };
    const printWindow = window.open(`/print-flashcards${buildPrintHash(flashcardsToPrintData)}`, '_blank');
    if (printWindow) {
      printWindow.focus();
    } else {
      toast({ title: "Popup Blocked?", description: "Could not open print page. Please check your popup blocker.", variant: "destructive"})
    }
  };

  const handleLoadSampleSong = (song: { lyrics: string; language: string; title: string; artist: string; languages?: string }) => {
    handleContentSubmit(song.lyrics, song.language, song.title, song.artist, song.languages, { prefetchTranslation: true });
  };

  const handleSaveDetails = (newTitle: string, newArtist?: string) => {
    setContentTitle(newTitle);
    setContentArtist(newArtist);
    setShowEditDetailsModal(false);
    toast({ title: "Details Updated", description: "Title and artist information saved."});
  };

  const handleFetchVocabularyForTriage = async () => {
    if (!originalText.trim()) {
        toast({ title: "No Text", description: "Please provide some text to find vocabulary.", variant: "destructive" });
        return;
    }

    analytics.featureUsed('vocabulary_triage', { song_title: contentTitle });

    setIsLoadingTriage(true);
    setTriageVocabulary(null);
    setTriageVocabularyDetails(null);
    setShowTriageModal(true);

    const triageResult = await getVocabularyTriage({ text: originalText, language: currentLanguage, count: 40, proficiencyLevel });
    if ('error' in triageResult) {
        toast({ title: "Vocabulary Error", description: triageResult.error, variant: "destructive" });
        setIsLoadingTriage(false);
        return;
    }

    const existingFlashcardTerms = new Set(flashcards.map(fc => fc.term.toLowerCase()));
    const filteredItems = triageResult.items.filter(item => !existingFlashcardTerms.has(item.term.toLowerCase()));
    const uniqueItems = filteredItems.filter((item, idx, arr) => arr.findIndex(i => eqIgnoreCase(i.term, item.term)) === idx).sort((a, b) => a.term.localeCompare(b.term));

    setTriageVocabulary(uniqueItems.map(item => item.term));

    const detailsFromTriage: WordDetails[] = uniqueItems.map(item => ({
      word: item.term,
      translation: item.translation,
      rootWord: item.rootWord,
      partOfSpeech: item.partOfSpeech,
      alternateMeanings: item.alternateMeanings,
    }));
    setTriageVocabularyDetails(detailsFromTriage);

    analytics.aiCost('vocabulary_triage', 0.005, {
        text_length: originalText.length,
        vocab_count: uniqueItems.length
    });

    setIsLoadingTriage(false);
  };
  
  const handleCreateFlashcardsFromTriage = async (unknownWords: string[]) => {
    if (unknownWords.length === 0) {
      toast({ title: "No Words to Add", description: "You've marked all words as known." });
      return;
    }
  
    const wordsToAdd = unknownWords.filter(term =>
      !flashcards.find(fc => eqIgnoreCase(fc.term, term))
    );
  
    if (wordsToAdd.length === 0) {
      toast({ title: "No New Flashcards", description: "All selected unknown words are already in your deck." });
      setShowTriageModal(false);
      return;
    }
  
    toast({ title: "Creating Flashcards...", description: `Fetching details for ${wordsToAdd.length} new words. This might take a moment.` });
    setShowTriageModal(false);
    setIsLoadingCreatingFlashcards(true);
  
    const wordsToFetchDetailsFor: string[] = [];
    const newFlashcards: Flashcard[] = [];
    
    if (triageVocabularyDetails) {
      wordsToAdd.forEach(word => {
        const detail = triageVocabularyDetails.find(d => d.word === word);
        if (detail) {
          newFlashcards.push({
            id: crypto.randomUUID(),
            term: word,
            translation: detail.translation || '',
            explanation: `Root: ${detail.rootWord || detail.word}`,
            isEnriched: false,
          });
        } else {
          wordsToFetchDetailsFor.push(word);
        }
      });
    } else {
      wordsToFetchDetailsFor.push(...wordsToAdd);
    }
    
    if (wordsToFetchDetailsFor.length > 0) {
      const batchSize = 10;
      for (let i = 0; i < wordsToFetchDetailsFor.length; i += batchSize) {
        const batch = wordsToFetchDetailsFor.slice(i, i + batchSize);
        const result = await getLineWordDetails({ terms: batch, language: currentLanguage });

        if (!('error' in result)) {
          result.details.forEach((details, index) => {
            if (details) {
              const term = batch[index];
              newFlashcards.push({
                id: crypto.randomUUID(),
                term: term,
                translation: details.translation || '',
                explanation: `Root: ${details.rootWord || details.word}`,
                isEnriched: false,
              });
            }
          });
        }
      }
    }

    const successfulCount = newFlashcards.length;
    const errorCount = wordsToAdd.length - successfulCount;
  
    if (successfulCount > 0) {
      setFlashcards(prev => [...prev, ...newFlashcards]);
      toast({
        title: "Flashcards Added!",
        description: `${successfulCount} new flashcards created. ${errorCount > 0 ? `${errorCount} words failed.` : ''}`,
      });
    } else if (errorCount > 0) {
      toast({
        title: "Flashcard Creation Failed",
        description: `Could not fetch details for any of the selected words.`,
        variant: "destructive"
      });
    }
    setIsLoadingCreatingFlashcards(false);
  };

  const triggerRestart = () => {
    if (flashcards.length > 0) {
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
      tooLongDescription: 'Your deck has more cards than will fit in a URL. Try Print Deck instead.',
      successTitle: 'Deck link copied',
      successDescription: `Paste it anywhere to share ${flashcards.length} flashcards.`,
      analyticsEvent: 'share_deck_link',
      analyticsProps: { count: flashcards.length },
    });
  };

  const handleShareContent = async () => {
    if (!originalText.trim()) return;
    const slug = getSampleSongSlugByLyrics(originalText);
    const shareUrl = slug
      ? `${window.location.origin}/?song=${encodeURIComponent(slug)}`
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
      analyticsProps: { is_sample: !!slug },
    });
  };

  const handleToggleLyricsExpanded = () => {
    setIsLyricsExpanded(prev => !prev);
  };

  return (
    <div className="flex flex-col min-h-screen bg-background relative overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-lg focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-secondary/5 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-accent/10 via-transparent to-transparent pointer-events-none" />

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
            <div className={cn("flex flex-col min-h-0", isLyricsExpanded ? "lg:col-span-12" : "xl:col-span-5")}>
              <InteractiveTextView
                lines={lines}
                selectedLineIndex={selectedLineIndex}
                selectedWord={selectedWord}
                onLineSelect={handleLineSelect}
                onLineHover={handleLineHover}
                onWordSelect={handleWordSelect}
                onWordDeselect={() => setSelectedWord(null)}
                isProcessing={isProcessingText}
                title={contentTitle}
                artist={contentArtist}
                languages={contentLanguages}
                onEditDetails={() => setShowEditDetailsModal(true)}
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
                <div className="xl:col-span-4 flex flex-col gap-6 mt-6 xl:mt-0">
                  <ExplanationPanel
                    selectedLineText={selectedLineIndex !== null ? lines[selectedLineIndex] : null}
                    lineTranslation={selectedLineTranslation}
                    isLoadingLineTranslation={isLoadingLineTranslation}
                    explanation={aiExplanation}
                    isLoadingExplanation={isLoadingExplanation}
                    onAddToFlashcards={handleAddToFlashcards}
                    onAddToFlashcardsFromDetails={handleAddToFlashcardsFromDetails}
                    selectedWord={selectedWord}
                    lineWordDetails={lineWordDetails}
                    isLoadingLineWordDetails={isLoadingLineWordDetails}
                    language={currentLanguage}
                    originalText={originalText}
                    proficiencyLevel={proficiencyLevel}
                    onProficiencyChange={setProficiencyLevel}
                  />

                  <FlashcardDeck
                    flashcards={flashcards}
                    onRemoveFlashcard={handleRemoveFlashcard}
                    language={currentLanguage}
                    originalText={originalText}
                    isCreating={isCreatingFlashcards}
                    onPrint={handlePrintFlashcards}
                    onShareDeck={handleShareDeck}
                    onFetchSuggestions={handleFetchSuggestions}
                    isLoadingSuggestions={isLoadingSuggestions}
                    onFetchVocabulary={handleFetchVocabularyForTriage}
                    isLoadingVocabulary={isLoadingTriage}
                    hasContent={!!originalText.trim()}
                  />
                </div>

                <div className="xl:col-span-3 mt-6 xl:mt-0">
                  <WordDeepDivePanel
                    word={activeDeepDiveWord}
                    data={deepDiveData}
                    isLoading={isLoadingDeepDive}
                    onClose={() => setActiveDeepDiveWord(null)}
                    lineWords={lineWordDetails}
                    onWordSelect={handleDeepDive}
                  />
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full lg:col-span-12 flex flex-col justify-start pt-8 flex-grow">
            <div className="max-w-xl mx-auto w-full">
              <ContentUploader 
                onContentSubmit={handleContentSubmit}
                onLoadSampleSong={handleLoadSampleSong}
                isLoading={isProcessingText}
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
            
            <div className="flex-grow flex items-center justify-center">
              <div className="text-center">
                <BookOpen className="mx-auto h-12 w-12 text-muted-foreground" />
                <h2 className="mt-4 text-2xl font-semibold font-headline">Ready to start?</h2>
                <p className="mt-2 text-muted-foreground">
                  Select a sample song or bring your own content.
                </p>
              </div>
            </div>
          </div>
        )}

      </main>
      <footer className="text-center p-6 border-t border-border/50 backdrop-blur-sm text-sm text-muted-foreground mt-auto">
        <div className="flex items-center justify-center gap-4">
          {isClient && <span>LyricsLeap &copy; {year}</span>}
          <span>·</span>
          <a href="/about" className="text-primary hover:text-primary/80 transition-colors">About &amp; Feedback</a>
        </div>
      </footer>
      </div>

      <SuggestedFlashcardsModal
        isOpen={showSuggestionsModal}
        onClose={() => setShowSuggestionsModal(false)}
        suggestions={suggestedFlashcards}
        onAddSelected={handleAddSelectedSuggestions}
        isLoading={isLoadingSuggestions}
        language={currentLanguage}
        existingFlashcards={flashcards}
      />
       <VocabularyTriageModal
        isOpen={showTriageModal}
        onClose={() => setShowTriageModal(false)}
        vocabulary={triageVocabulary}
        onCreateFlashcards={handleCreateFlashcardsFromTriage}
        isLoading={isLoadingTriage}
        language={currentLanguage}
        originalText={originalText}
        vocabularyDetails={triageVocabularyDetails} 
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
              This will clear the current song and your deck of {flashcards.length} flashcards. This action cannot be undone.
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
