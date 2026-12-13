"use client";

import { useState } from 'react';
import { getLineWordDetails, getVocabularyTriage } from '@/app/actions';
import type { ExplanationItem, Flashcard, ProficiencyLevel, WordDetails } from '@/types/lyricsleap';
import { useToast } from '@/hooks/use-toast';
import { getCachedAnalysis } from '@/lib/line-analysis-cache';
import { buildPrintHash } from '@/lib/url-state';
import { analytics } from '@/lib/analytics';
import { makeFlashcard, findLineIndexForTerm } from '@/lib/flashcards';
import { eqIgnoreCase } from '@/lib/utils';

interface DeckContext {
  lines: string[];
  originalText: string;
  currentLanguage: string;
  contentTitle: string;
  contentArtist?: string;
  proficiencyLevel?: ProficiencyLevel;
  selectedLineIndex: number | null;
  selectedLineTranslation: string | null;
  lineWordDetails: WordDetails[] | null;
}

/**
 * The flashcard deck and the "Build my deck" sorter: cards, add/remove,
 * the sorter's word list, and printing.
 */
export function useFlashcardDeck({
  lines,
  originalText,
  currentLanguage,
  contentTitle,
  contentArtist,
  proficiencyLevel,
  selectedLineIndex,
  selectedLineTranslation,
  lineWordDetails,
}: DeckContext) {
  const { toast } = useToast();
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [showTriageModal, setShowTriageModal] = useState<boolean>(false);
  const [isLoadingTriage, setIsLoadingTriage] = useState<boolean>(false);
  const [triageVocabulary, setTriageVocabulary] = useState<string[] | null>(null);
  const [triageVocabularyDetails, setTriageVocabularyDetails] = useState<WordDetails[] | null>(null);
  /** Slang/idiom notes from the song analysis shown first in Build my deck, by lowercase term. */
  const [triageNotes, setTriageNotes] = useState<Map<string, ExplanationItem>>(new Map());
  const [isCreatingFlashcards, setIsLoadingCreatingFlashcards] = useState<boolean>(false);

  const handleAddToFlashcards = (item: ExplanationItem) => {
    const newFlashcard = makeFlashcard({
      term: item.term,
      explanation: item.explanation,
      usageExamples: item.usageExamples,
    });
    if (flashcards.find(fc => eqIgnoreCase(fc.term, item.term))) {
      toast({ title: "Already Added", description: `"${item.term}" is already in your flashcards.`});
      return;
    }

    analytics.featureUsed('manual_flashcard_add', {
      word: item.term,
      song_title: contentTitle
    });

    setFlashcards(prev => [...prev, newFlashcard]);
  };
  
  const handleQuickAddToFlashcards = async (term: string) => {
    if (flashcards.find(fc => eqIgnoreCase(fc.term, term))) {
        toast({ title: "Already Added", description: `"${term}" is already in your flashcards.` });
        return;
    }

    const loaded = lineWordDetails?.find(d => eqIgnoreCase(d.word, term));
    const line = selectedLineIndex !== null ? lines[selectedLineIndex] : undefined;
    const cardFor = (details?: WordDetails) => makeFlashcard({
      term,
      translation: details?.translation,
      rootWord: details?.rootWord,
      line,
      lineTranslation: selectedLineTranslation,
    });

    const newFlashcard = cardFor(loaded);
    setFlashcards(prev => [...prev, newFlashcard]);

    if (loaded) return;

    const result = await getLineWordDetails({ terms: [term], language: currentLanguage, context: line });
    const details = 'error' in result ? null : result.details?.[0];
    if (details) {
        const filled = cardFor(details);
        setFlashcards(prev => prev.map(fc =>
            fc.id === newFlashcard.id ? { ...filled, id: fc.id } : fc
        ));
    }
  };


  const handleRemoveFlashcard = (id: string) => {
    setFlashcards(prev => prev.filter(card => card.id !== id));
  };

  /** Add/remove buttons show "In your deck" instead of a toast; clicking again removes the card. */
  const deckTerms = new Set(flashcards.map(fc => fc.term.toLowerCase()));
  const handleRemoveFlashcardByTerm = (term: string) => {
    setFlashcards(prev => prev.filter(card => !eqIgnoreCase(card.term, term)));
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

  /** Slang, idioms and references the song analysis already found, one per term. */
  const collectSongNotes = (): ExplanationItem[] => {
    const seen = new Set<string>();
    const notes: ExplanationItem[] = [];
    for (const line of new Set(lines)) {
      if (!line.trim()) continue;
      for (const note of getCachedAnalysis(line, currentLanguage)?.explanation?.explanations ?? []) {
        const key = note.term.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        notes.push(note);
      }
    }
    return notes;
  };

  /** Lyric line (and its translation) where a term first appears, for the card's example. */
  const lineContextFor = (term: string) => {
    const i = findLineIndexForTerm(lines, term);
    if (i === -1) return {};
    return { line: lines[i], lineTranslation: getCachedAnalysis(lines[i], currentLanguage)?.lineTranslation ?? null };
  };

  // "Build my deck": one sorter (know / don't know) over the song's slang and
  // idioms first (free, from the song analysis), then its key vocabulary.
  const handleBuildDeck = async () => {
    if (!originalText.trim()) return;

    analytics.featureUsed('build_deck', { song_title: contentTitle });

    const inDeck = new Set(flashcards.map(fc => fc.term.toLowerCase()));
    const notes = collectSongNotes().filter(n => !inDeck.has(n.term.toLowerCase()));
    setTriageNotes(new Map(notes.map(n => [n.term.toLowerCase(), n])));

    setIsLoadingTriage(true);
    setTriageVocabulary(null);
    setTriageVocabularyDetails(null);
    setShowTriageModal(true);

    const triageResult = await getVocabularyTriage({ text: originalText, language: currentLanguage, count: 40, proficiencyLevel });
    const words = 'error' in triageResult ? [] : triageResult.items;
    if ('error' in triageResult && notes.length === 0) {
        toast({ title: "Vocabulary Error", description: triageResult.error, variant: "destructive" });
        setShowTriageModal(false);
        setIsLoadingTriage(false);
        return;
    }

    const noteTerms = new Set(notes.map(n => n.term.toLowerCase()));
    const uniqueWords = words
      .filter(item => !inDeck.has(item.term.toLowerCase()) && !noteTerms.has(item.term.toLowerCase()))
      .filter((item, idx, arr) => arr.findIndex(i => eqIgnoreCase(i.term, item.term)) === idx)
      .sort((a, b) => a.term.localeCompare(b.term));

    setTriageVocabulary([...notes.map(n => n.term), ...uniqueWords.map(item => item.term)]);
    setTriageVocabularyDetails(uniqueWords.map(item => ({
      word: item.term,
      translation: item.translation,
      rootWord: item.rootWord,
      partOfSpeech: item.partOfSpeech,
      alternateMeanings: item.alternateMeanings,
    })));

    analytics.aiCost('vocabulary_triage', 0.005, {
        text_length: originalText.length,
        vocab_count: uniqueWords.length,
        note_count: notes.length,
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

    setShowTriageModal(false);
    setIsLoadingCreatingFlashcards(true);

    const wordsToFetchDetailsFor: string[] = [];
    const newFlashcards: Flashcard[] = [];

    wordsToAdd.forEach(term => {
      const note = triageNotes.get(term.toLowerCase());
      if (note) {
        newFlashcards.push(makeFlashcard({ term, explanation: note.explanation, usageExamples: note.usageExamples, ...lineContextFor(term) }));
        return;
      }
      const detail = triageVocabularyDetails?.find(d => d.word === term);
      if (detail) {
        newFlashcards.push(makeFlashcard({ term, translation: detail.translation, rootWord: detail.rootWord, ...lineContextFor(term) }));
      } else {
        wordsToFetchDetailsFor.push(term);
      }
    });

    for (let i = 0; i < wordsToFetchDetailsFor.length; i += 10) {
      const batch = wordsToFetchDetailsFor.slice(i, i + 10);
      const result = await getLineWordDetails({ terms: batch, language: currentLanguage });
      if ('error' in result) continue;
      result.details.forEach((details, index) => {
        if (!details) return;
        const term = batch[index];
        newFlashcards.push(makeFlashcard({ term, translation: details.translation, rootWord: details.rootWord, ...lineContextFor(term) }));
      });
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

  return {
    flashcards,
    setFlashcards,
    deckTerms,
    isCreatingFlashcards,
    handleAddToFlashcards,
    handleQuickAddToFlashcards,
    handleRemoveFlashcard,
    handleRemoveFlashcardByTerm,
    handlePrintFlashcards,
    handleBuildDeck,
    handleCreateFlashcardsFromTriage,
    triage: {
      isOpen: showTriageModal,
      close: () => setShowTriageModal(false),
      isLoading: isLoadingTriage,
      vocabulary: triageVocabulary,
      vocabularyDetails: triageVocabularyDetails,
      notes: triageNotes,
      reset: () => setTriageVocabulary(null),
    },
  };
}
