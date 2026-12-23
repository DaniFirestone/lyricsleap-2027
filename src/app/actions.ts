
"use server";

import { translateText as translateTextFlowFn, type TranslateTextInput, type TranslateTextOutput } from "@/ai/flows/translate-text-flow";
import { getLineWordDetails as getLineWordDetailsFlowFn, type LineWordDetailsInput, type LineWordDetailsOutput } from "@/ai/flows/get-line-word-details-flow";
import { getWordDeepDive as getWordDeepDiveFlowFn, type WordDeepDiveInput, type WordDeepDiveOutput } from "@/ai/flows/get-word-deep-dive-flow";
import { detectAndTranslateMultilingual, type DetectAndTranslateMultilingualInput, type DetectAndTranslateMultilingualOutput } from "@/ai/flows/detect-and-translate-multilingual-flow";
import { detectGrammarPatterns as detectGrammarPatternsFlowFn, type GrammarPatternsInput, type GrammarPatternsOutput } from "@/ai/flows/detect-grammar-patterns-flow";
import { generateExamples as generateExamplesFlowFn, type GenerateExamplesInput, type GenerateExamplesOutput } from "@/ai/flows/generate-examples-flow";
import { vocabularyTriage as vocabularyTriageFlowFn, type VocabularyTriageInput, type VocabularyTriageOutput } from "@/ai/flows/vocabulary-triage-flow";
import type { AnalyzeSongChunkInput, AnalyzeSongChunkOutput } from "@/ai/flows/analyze-song-chunk-flow";
import { cachedAnalyzeSongChunk } from "@/ai/cached-song-analysis";
import { aiErrorMessage } from "@/ai/client";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { withCache, CACHE_TTL } from "@/lib/ai-cache";
import { findReadableSong, saveSuggestion } from "@/lib/library/library-store";
import { SuggestionSchema, type OpenSong } from "@/lib/library/library-song";
import { adminFirestore } from "@/lib/admin-auth";

// Cached flow wrappers
const cachedTranslateText = withCache('translateText', CACHE_TTL.translation, translateTextFlowFn);
const cachedLineWordDetails = withCache('lineWordDetails', CACHE_TTL.wordDetails, getLineWordDetailsFlowFn);
const cachedWordDeepDive = withCache('wordDeepDive', CACHE_TTL.deepDive, getWordDeepDiveFlowFn);
const cachedMultilingual = withCache('multilingual', CACHE_TTL.multilingual, detectAndTranslateMultilingual);
const cachedGrammarPatterns = withCache('grammarPatterns', CACHE_TTL.grammarPatterns, detectGrammarPatternsFlowFn);
const cachedGenerateExamples = withCache('generateExamples', CACHE_TTL.examples, generateExamplesFlowFn);
const cachedVocabularyTriage = withCache('vocabularyTriage', CACHE_TTL.vocabularyTriage, vocabularyTriageFlowFn);

interface FeedbackData {
    message: string;
    name?: string;
    email?: string;
}

export async function submitFeedback(data: FeedbackData): Promise<{ success: boolean; error?: string }> {
    try {
        // Saved to Firestore only; the admin sees new feedback as a badge in /admin.
        await addDoc(collection(db, "feedback"), {
            ...data,
            submittedAt: serverTimestamp(),
        });

        return { success: true };

    } catch (error) {
        console.error("Error submitting feedback to Firestore:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred saving to the database.";
        return { success: false, error: errorMessage };
    }
}


export async function getLineWordDetails(input: LineWordDetailsInput): Promise<LineWordDetailsOutput | { error: string }> {
    try {
      const result = await cachedLineWordDetails(input);
      return result;
    } catch (error) {
      console.error("Error fetching line word details:", error);
      return { error: aiErrorMessage(error) };
    }
}

export async function getFullTranslation(input: TranslateTextInput): Promise<TranslateTextOutput | { error: string }> {
  try {
    const result = await cachedTranslateText(input);
    return result;
  } catch (error) {
    console.error("Error fetching full translation:", error);
    return { error: aiErrorMessage(error) };
  }
}

export async function getWordDeepDive(input: WordDeepDiveInput): Promise<WordDeepDiveOutput | { error: string }> {
    try {
        const result = await cachedWordDeepDive(input);
        return result;
    } catch (error) {
        console.error("Error fetching word deep dive:", error);
        return { error: aiErrorMessage(error) };
    }
}

export async function getMultilingualTranslation(input: DetectAndTranslateMultilingualInput): Promise<DetectAndTranslateMultilingualOutput | { error: string }> {
    try {
        const result = await cachedMultilingual(input);
        return result;
    } catch (error) {
        console.error("Error detecting and translating multilingual content:", error);
        return { error: aiErrorMessage(error) };
    }
}

export async function getGrammarPatterns(input: GrammarPatternsInput): Promise<GrammarPatternsOutput | { error: string }> {
    try {
        const result = await cachedGrammarPatterns(input);
        return result;
    } catch (error) {
        console.error("Error detecting grammar patterns:", error);
        return { error: aiErrorMessage(error) };
    }
}

export async function generateWordExamples(input: GenerateExamplesInput): Promise<GenerateExamplesOutput | { error: string }> {
    try {
        const result = await cachedGenerateExamples(input);
        return result;
    } catch (error) {
        console.error("Error generating examples:", error);
        return { error: aiErrorMessage(error) };
    }
}

export async function getVocabularyTriage(input: VocabularyTriageInput): Promise<VocabularyTriageOutput | { error: string }> {
    try {
        const result = await cachedVocabularyTriage(input);
        return result;
    } catch (error) {
        console.error("Error in vocabulary triage:", error);
        return { error: aiErrorMessage(error) };
    }
}

/**
 * One chunk of the background song analysis. Cached in Firestore and shared
 * by all users, so a popular song is analyzed once.
 */
export async function analyzeSongChunk(input: AnalyzeSongChunkInput): Promise<AnalyzeSongChunkOutput | { error: string }> {
    try {
        return await cachedAnalyzeSongChunk(input);
    } catch (error) {
        console.error("Error in song analysis:", error);
        return { error: aiErrorMessage(error) };
    }
}

/**
 * A library song's lyrics, by slug. Visitors only get published songs; the
 * signed-in admin can also open drafts, which is how previews work.
 */
export async function openLibrarySong(slug: string): Promise<{ song: OpenSong } | { error: string }> {
    try {
        const song = await findReadableSong(slug);
        return song ? { song } : { error: "This song isn't available any more." };
    } catch (error) {
        console.error("Error opening library song:", error);
        return { error: "Could not open this song. Please try again." };
    }
}

/**
 * A visitor's song suggestion, saved for the admin to decide on. `website` is
 * a field people never see; only bots fill it in, and they are told it worked.
 */
export async function suggestSong(input: unknown, website: string): Promise<{ result: 'saved' | 'listed' } | { error: string }> {
    if (website) return { result: 'saved' };
    const parsed = SuggestionSchema.safeParse(input);
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    try {
        const result = await saveSuggestion(adminFirestore(), parsed.data);
        return result === 'full'
            ? { error: "We've had a lot of suggestions today. Please try again tomorrow." }
            : { result };
    } catch (error) {
        console.error("Error saving song suggestion:", error);
        return { error: "Could not send your suggestion. Please try again." };
    }
}
