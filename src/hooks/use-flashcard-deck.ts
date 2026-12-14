"use client";

import { useMemo, useState } from 'react';
import { getLineWordDetails, getVocabularyTriage } from '@/app/actions';
import type { ExplanationItem, Flashcard, WordDetails } from '@/types/lyricsleap';
import { useToast } from '@/hooks/use-toast';
import { getCachedAnalysis } from '@/lib/line-analysis-cache';
import { buildPrintHash } from '@/lib/url-state';
import { analytics } from '@/lib/analytics';
import { makeFlashcard, findLineIndexForTerm } from '@/lib/flashcards';
import { eqIgnoreCase } from '@/lib/utils';
import { updateCitas, useCitas } from '@/hooks/use-citas';
import { addSongCita, removeSongCita, replaceSongCita } from '@/lib/cita/collection';
import { answerInSentence, filledSentence } from '@/lib/cita/format';
import { songOf } from '@/lib/cita/queue';
import { locateInLine, makeSongCita, songKeyFor, type SongCitaInput, type SongInfo } from '@/lib/cita/song-cita';
import type { Sentence } from '@/lib/cita/types';
import { getSampleSongSlugByLyrics } from '@/lib/sample-song-slugs';

interface DeckContext {
  lines: string[];
  originalText: string;
  currentLanguage: string;
  contentTitle: string;
  contentArtist?: string;
  selectedLineIndex: number | null;
  selectedLineTranslation: string | null;
  lineWordDetails: WordDetails[] | null;
}

/** A song cita as a card for the deck panel, print and share links. */
function citaToFlashcard(cita: Sentence): Flashcard {
  const example = cita.translation ? `${filledSentence(cita)} (${cita.translation})` : filledSentence(cita);
  return {
    id: cita.id,
    term: answerInSentence(cita),
    translation: cita.gloss || undefined,
    explanation: !eqIgnoreCase(cita.lemma, cita.answer) ? `From ${cita.lemma}` : '',
    usageExamples: [example],
    isEnriched: true,
  };
}

/**
 * The song's cards and the "Build my deck" sorter. Every word saved from a
 * song becomes a palabra cita (its lyric line with the word blanked), kept on
 * the device across songs; the deck shows this song's citas. A word that
 * can't be found in any line, and cards from shared deck links, stay as
 * session-only cards as before.
 */
export function useFlashcardDeck({
  lines,
  originalText,
  currentLanguage,
  contentTitle,
  contentArtist,
  selectedLineIndex,
  selectedLineTranslation,
  lineWordDetails,
}: DeckContext) {
  const { toast } = useToast();
  /** Session-only cards: shared deck links, old sessions, words not found in a line. */
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const { data: citaData } = useCitas();

  const song: SongInfo | null = useMemo(() => {
    if (!originalText.trim()) return null;
    return {
      title: contentTitle || 'Untitled song',
      artist: contentArtist,
      slug: getSampleSongSlugByLyrics(originalText) ?? undefined,
      songKey: songKeyFor(originalText),
      language: currentLanguage,
    };
  }, [originalText, contentTitle, contentArtist, currentLanguage]);

  const songCitas = useMemo(
    () => (song ? citaData.songCitas.filter(c => songOf(c) === song.songKey) : []),
    [citaData.songCitas, song],
  );
  const songCitaTerms = new Set(songCitas.map(c => c.answer.toLowerCase()));
  const sessionCards = flashcards.filter(fc => !songCitaTerms.has(fc.term.toLowerCase()));
  /** What the deck panel, print and share show: this song's citas, then session-only cards. */
  const deckCards = [...songCitas.map(citaToFlashcard), ...sessionCards];
  const inDeck = (term: string) => deckCards.some(fc => eqIgnoreCase(fc.term, term));

  /** Saves a cita; returns false when the word isn't in the line, so the caller keeps a session card. */
  const saveCita = (input: Omit<SongCitaInput, 'song'>): Sentence | null => {
    if (!song) return null;
    const cita = makeSongCita({ ...input, song });
    if (!cita) return null;
    updateCitas(d => addSongCita(d, cita));
    return cita;
  };

  /** Where a term first appears in the song (the selected line first), with that line's translation. */
  const lineFor = (term: string): { line: string; lineIndex: number; lineTranslation: string | null } | null => {
    const tryIndex = (i: number) =>
      i >= 0 && i < lines.length && locateInLine(lines[i], term)
        ? { line: lines[i], lineIndex: i, lineTranslation: getCachedAnalysis(lines[i], currentLanguage)?.lineTranslation ?? null }
        : null;
    return (selectedLineIndex !== null ? tryIndex(selectedLineIndex) : null) ?? tryIndex(findLineIndexForTerm(lines, term));
  };
  const [showTriageModal, setShowTriageModal] = useState<boolean>(false);
  const [isLoadingTriage, setIsLoadingTriage] = useState<boolean>(false);
  const [triageVocabulary, setTriageVocabulary] = useState<string[] | null>(null);
  const [triageVocabularyDetails, setTriageVocabularyDetails] = useState<WordDetails[] | null>(null);
  /** Slang/idiom notes from the song analysis shown first in Build my deck, by lowercase term. */
  const [triageNotes, setTriageNotes] = useState<Map<string, ExplanationItem>>(new Map());
  const [isCreatingFlashcards, setIsLoadingCreatingFlashcards] = useState<boolean>(false);

  const handleAddToFlashcards = (item: ExplanationItem) => {
    if (inDeck(item.term)) {
      toast({ title: "Already Added", description: `"${item.term}" is already in your flashcards.`});
      return;
    }

    analytics.featureUsed('manual_flashcard_add', {
      word: item.term,
      song_title: contentTitle
    });

    const at = lineFor(item.term);
    if (at && saveCita({ term: item.term, explanation: item.explanation, ...at })) return;
    setFlashcards(prev => [...prev, makeFlashcard({
      term: item.term,
      explanation: item.explanation,
      usageExamples: item.usageExamples,
    })]);
  };

  const handleQuickAddToFlashcards = async (term: string) => {
    if (inDeck(term)) {
        toast({ title: "Already Added", description: `"${term}" is already in your flashcards.` });
        return;
    }

    const loaded = lineWordDetails?.find(d => eqIgnoreCase(d.word, term));
    const at = lineFor(term);
    const citaFrom = (details?: WordDetails) => ({
      term,
      translation: details?.translation,
      rootWord: details?.rootWord,
      partOfSpeech: details?.partOfSpeech,
      ...at!,
    });

    if (at) {
      const cita = saveCita(citaFrom(loaded));
      if (cita) {
        if (loaded) return;
        const result = await getLineWordDetails({ terms: [term], language: currentLanguage, context: at.line });
        const details = 'error' in result ? null : result.details?.[0];
        if (details && song) {
          const filled = makeSongCita({ ...citaFrom(details), song });
          if (filled) updateCitas(d => replaceSongCita(d, { ...filled, id: cita.id, createdAt: cita.createdAt }));
        }
        return;
      }
    }

    // Not found in a line: a session-only card, as before.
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
    if (songCitas.some(c => c.id === id)) updateCitas(d => removeSongCita(d, id));
    setFlashcards(prev => prev.filter(card => card.id !== id));
  };

  /** Add/remove buttons show "In your deck" instead of a toast; clicking again removes the card. */
  const deckTerms = new Set(deckCards.map(fc => fc.term.toLowerCase()));
  const handleRemoveFlashcardByTerm = (term: string) => {
    const ids = songCitas.filter(c => eqIgnoreCase(c.answer, term) || eqIgnoreCase(answerInSentence(c), term)).map(c => c.id);
    if (ids.length) updateCitas(d => ids.reduce(removeSongCita, d));
    setFlashcards(prev => prev.filter(card => !eqIgnoreCase(card.term, term)));
  };
  
  const handlePrintFlashcards = () => {
    if (deckCards.length === 0) {
      toast({ title: "No Flashcards", description: "Please add some flashcards to your deck first.", variant: "destructive" });
      return;
    }

    analytics.printAction('flashcards', contentTitle, {
      card_count: deckCards.length
    });

    const flashcardsToPrintData = {
      flashcards: deckCards,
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

    const inDeckNow = new Set(deckCards.map(fc => fc.term.toLowerCase()));
    const notes = collectSongNotes().filter(n => !inDeckNow.has(n.term.toLowerCase()));
    setTriageNotes(new Map(notes.map(n => [n.term.toLowerCase(), n])));

    setIsLoadingTriage(true);
    setTriageVocabulary(null);
    setTriageVocabularyDetails(null);
    setShowTriageModal(true);

    const triageResult = await getVocabularyTriage({ text: originalText, language: currentLanguage, count: 40 });
    const words = 'error' in triageResult ? [] : triageResult.items;
    if ('error' in triageResult && notes.length === 0) {
        toast({ title: "Vocabulary Error", description: triageResult.error, variant: "destructive" });
        setShowTriageModal(false);
        setIsLoadingTriage(false);
        return;
    }

    const noteTerms = new Set(notes.map(n => n.term.toLowerCase()));
    const uniqueWords = words
      .filter(item => !inDeckNow.has(item.term.toLowerCase()) && !noteTerms.has(item.term.toLowerCase()))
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

    const wordsToAdd = unknownWords.filter(term => !inDeck(term));

    if (wordsToAdd.length === 0) {
      toast({ title: "No New Flashcards", description: "All selected unknown words are already in your deck." });
      setShowTriageModal(false);
      return;
    }

    setShowTriageModal(false);
    setIsLoadingCreatingFlashcards(true);

    const wordsToFetchDetailsFor: string[] = [];
    const newFlashcards: Flashcard[] = [];
    let citaCount = 0;

    /** A cita when the word is in a line, else a session card. */
    const add = (term: string, fields: { translation?: string; rootWord?: string; partOfSpeech?: string; explanation?: string; usageExamples?: string[] }) => {
      const at = lineFor(term);
      if (at && saveCita({ term, ...fields, ...at })) {
        citaCount++;
        return;
      }
      newFlashcards.push(makeFlashcard({ term, ...fields, ...lineContextFor(term) }));
    };

    wordsToAdd.forEach(term => {
      const note = triageNotes.get(term.toLowerCase());
      if (note) {
        add(term, { explanation: note.explanation, usageExamples: note.usageExamples });
        return;
      }
      const detail = triageVocabularyDetails?.find(d => d.word === term);
      if (detail) {
        add(term, { translation: detail.translation, rootWord: detail.rootWord, partOfSpeech: detail.partOfSpeech });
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
        add(batch[index], { translation: details.translation, rootWord: details.rootWord, partOfSpeech: details.partOfSpeech });
      });
    }

    const successfulCount = newFlashcards.length + citaCount;
    const errorCount = wordsToAdd.length - successfulCount;

    if (successfulCount > 0) {
      if (newFlashcards.length) setFlashcards(prev => [...prev, ...newFlashcards]);
      toast({
        title: `${successfulCount} saved to palabra cita`,
        description: `They'll come up in your daily review.${errorCount > 0 ? ` ${errorCount} words failed.` : ''}`,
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
    /** This song's citas plus session-only cards. */
    flashcards: deckCards,
    /** Session-only cards; restoring a session or importing a shared deck sets these. */
    setFlashcards,
    sessionCardCount: sessionCards.length,
    songKey: song?.songKey ?? null,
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
