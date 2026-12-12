
"use server";

import { culturalContextExplanation, type CulturalContextExplanationInput, type CulturalContextExplanationOutput } from "@/ai/flows/cultural-context-explanation";
import { suggestFlashcards as suggestFlashcardsFlowFn, type SuggestFlashcardsInput, type SuggestFlashcardsOutput } from "@/ai/flows/suggest-flashcards-flow";
import { translateText as translateTextFlowFn, type TranslateTextInput, type TranslateTextOutput } from "@/ai/flows/translate-text-flow";
import { getLineWordDetails as getLineWordDetailsFlowFn, type LineWordDetailsInput, type LineWordDetailsOutput } from "@/ai/flows/get-line-word-details-flow";
import { extractVocabulary as extractVocabularyFlowFn, type ExtractVocabularyInput, type ExtractVocabularyOutput } from "@/ai/flows/extract-vocabulary-flow";
import { getFlashcardDetails as getFlashcardDetailsFlowFn, type FlashcardDetailsInput, type FlashcardDetailsOutput } from "@/ai/flows/get-flashcard-details-flow";
import { getWordDeepDive as getWordDeepDiveFlowFn, type WordDeepDiveInput, type WordDeepDiveOutput } from "@/ai/flows/get-word-deep-dive-flow";
import { detectAndTranslateMultilingual, type DetectAndTranslateMultilingualInput, type DetectAndTranslateMultilingualOutput } from "@/ai/flows/detect-and-translate-multilingual-flow";
import { detectGrammarPatterns as detectGrammarPatternsFlowFn, type GrammarPatternsInput, type GrammarPatternsOutput } from "@/ai/flows/detect-grammar-patterns-flow";
import { generateExamples as generateExamplesFlowFn, type GenerateExamplesInput, type GenerateExamplesOutput } from "@/ai/flows/generate-examples-flow";
import { vocabularyTriage as vocabularyTriageFlowFn, type VocabularyTriageInput, type VocabularyTriageOutput } from "@/ai/flows/vocabulary-triage-flow";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Resend } from 'resend';
import { withCache, CACHE_TTL } from "@/lib/ai-cache";

// Cached flow wrappers
const cachedCulturalContext = withCache('culturalContext', CACHE_TTL.culturalContext, culturalContextExplanation);
const cachedSuggestFlashcards = withCache('suggestFlashcards', CACHE_TTL.flashcardSuggestions, suggestFlashcardsFlowFn);
const cachedTranslateText = withCache('translateText', CACHE_TTL.translation, translateTextFlowFn);
const cachedLineWordDetails = withCache('lineWordDetails', CACHE_TTL.wordDetails, getLineWordDetailsFlowFn);
const cachedExtractVocabulary = withCache('extractVocabulary', CACHE_TTL.vocabularyTriage, extractVocabularyFlowFn);
const cachedFlashcardDetails = withCache('flashcardDetails', CACHE_TTL.flashcardDetails, getFlashcardDetailsFlowFn);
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
        // 1. Save to Firestore immediately.
        await addDoc(collection(db, "feedback"), {
            ...data,
            submittedAt: serverTimestamp(),
        });
        
        // The primary action (saving to DB) was successful.
        // Now, attempt to send the email in the background without making the user wait.
        if (process.env.RESEND_API_KEY && process.env.FEEDBACK_EMAIL_TO) {
            try {
                const resend = new Resend(process.env.RESEND_API_KEY);
                await resend.emails.send({
                    from: 'lyricsleapfeedback@daniellefirestone.com',
                    to: process.env.FEEDBACK_EMAIL_TO,
                    subject: 'New Feedback from LyricsLeap!',
                    html: `
                        <h1>New Feedback Received</h1>
                        <p><strong>Name:</strong> ${data.name || 'Not provided'}</p>
                        <p><strong>Email:</strong> ${data.email || 'Not provided'}</p>
                        <hr>
                        <p><strong>Message:</strong></p>
                        <p>${data.message}</p>
                    `,
                });
            } catch (emailError) {
                // If email fails, just log it. The user doesn't need to know.
                console.error("Resend email failed to send:", emailError);
            }
        }
        
        // Return success since the data was saved to the database.
        return { success: true };

    } catch (error) {
        // This will only catch errors from Firestore now.
        console.error("Error submitting feedback to Firestore:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred saving to the database.";
        return { success: false, error: errorMessage };
    }
}


export async function getCulturalContext(input: CulturalContextExplanationInput): Promise<CulturalContextExplanationOutput | { error: string }> {
  try {
    const result = await cachedCulturalContext(input);
    return result;
  } catch (error) {
    console.error("Error fetching cultural context:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
    return { error: `Failed to fetch cultural explanations: ${errorMessage}.` };
  }
}

export async function getSuggestedFlashcards(input: SuggestFlashcardsInput): Promise<SuggestFlashcardsOutput | { error: string }> {
  try {
    const result = await cachedSuggestFlashcards(input);
    return result;
  } catch (error) {
    console.error("Error fetching suggested flashcards:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
    return { error: `Failed to fetch flashcard suggestions: ${errorMessage}.` };
  }
}

export async function getLineWordDetails(input: LineWordDetailsInput): Promise<LineWordDetailsOutput | { error: string }> {
    try {
      const result = await cachedLineWordDetails(input);
      return result;
    } catch (error) {
      console.error("Error fetching line word details:", error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { error: `Failed to fetch line word details: ${errorMessage}.` };
    }
}

export async function getFullTranslation(input: TranslateTextInput): Promise<TranslateTextOutput | { error: string }> {
  try {
    const result = await cachedTranslateText(input);
    return result;
  } catch (error) {
    console.error("Error fetching full translation:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return { error: `Failed to fetch full translation: ${errorMessage}.` };
  }
}

export async function getVocabulary(input: ExtractVocabularyInput): Promise<ExtractVocabularyOutput | { error: string }> {
  try {
    const result = await cachedExtractVocabulary(input);
    return result;
  } catch (error) {
    console.error("Error extracting vocabulary:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
    return { error: `Failed to extract vocabulary: ${errorMessage}.` };
  }
}

export async function getFlashcardDetails(input: FlashcardDetailsInput): Promise<FlashcardDetailsOutput | { error: string }> {
    try {
        const result = await cachedFlashcardDetails(input);
        return result;
    } catch (error) {
        console.error("Error enriching flashcard:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        return { error: `Failed to enrich flashcard: ${errorMessage}.` };
    }
}

export async function getWordDeepDive(input: WordDeepDiveInput): Promise<WordDeepDiveOutput | { error: string }> {
    try {
        const result = await cachedWordDeepDive(input);
        return result;
    } catch (error) {
        console.error("Error fetching word deep dive:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        return { error: `Failed to fetch deep dive for word: ${errorMessage}.` };
    }
}

export async function getMultilingualTranslation(input: DetectAndTranslateMultilingualInput): Promise<DetectAndTranslateMultilingualOutput | { error: string }> {
    try {
        const result = await cachedMultilingual(input);
        return result;
    } catch (error) {
        console.error("Error detecting and translating multilingual content:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        return { error: `Failed to detect languages and translate: ${errorMessage}.` };
    }
}

export async function getGrammarPatterns(input: GrammarPatternsInput): Promise<GrammarPatternsOutput | { error: string }> {
    try {
        const result = await cachedGrammarPatterns(input);
        return result;
    } catch (error) {
        console.error("Error detecting grammar patterns:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        return { error: `Failed to detect grammar patterns: ${errorMessage}.` };
    }
}

export async function generateWordExamples(input: GenerateExamplesInput): Promise<GenerateExamplesOutput | { error: string }> {
    try {
        const result = await cachedGenerateExamples(input);
        return result;
    } catch (error) {
        console.error("Error generating examples:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        return { error: `Failed to generate examples: ${errorMessage}.` };
    }
}

export async function getVocabularyTriage(input: VocabularyTriageInput): Promise<VocabularyTriageOutput | { error: string }> {
    try {
        const result = await cachedVocabularyTriage(input);
        return result;
    } catch (error) {
        console.error("Error in vocabulary triage:", error);
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
        return { error: `Failed to extract vocabulary: ${errorMessage}.` };
    }
}
