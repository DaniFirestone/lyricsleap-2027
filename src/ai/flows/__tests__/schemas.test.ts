import { describe, expect, it } from 'vitest';

import {
  TranslateTextInputSchema,
  TranslateTextOutputSchema,
} from '@/ai/flows/translate-text-flow';
import {
  LineWordDetailsInputSchema,
  LineWordDetailsOutputSchema,
} from '@/ai/flows/get-line-word-details-flow';
import {
  GrammarPatternsInputSchema,
  GrammarPatternsOutputSchema,
} from '@/ai/flows/detect-grammar-patterns-flow';
import {
  ExtractVocabularyInputSchema,
  ExtractVocabularyOutputSchema,
} from '@/ai/flows/extract-vocabulary-flow';
import {
  FlashcardDetailsInputSchema,
  FlashcardDetailsOutputSchema,
} from '@/ai/flows/get-flashcard-details-flow';
import {
  GenerateExamplesInputSchema,
  GenerateExamplesOutputSchema,
} from '@/ai/flows/generate-examples-flow';
import {
  CulturalContextExplanationInputSchema,
  CulturalContextExplanationOutputSchema,
} from '@/ai/flows/cultural-context-explanation';
import {
  WordDeepDiveInputSchema,
  WordDeepDiveOutputSchema,
} from '@/ai/flows/get-word-deep-dive-flow';
import {
  SuggestFlashcardsInputSchema,
  SuggestFlashcardsOutputSchema,
} from '@/ai/flows/suggest-flashcards-flow';
import {
  VocabularyTriageInputSchema,
  VocabularyTriageOutputSchema,
} from '@/ai/flows/vocabulary-triage-flow';
import {
  DetectAndTranslateMultilingualInputSchema,
  DetectAndTranslateMultilingualOutputSchema,
} from '@/ai/flows/detect-and-translate-multilingual-flow';

// ─── translate-text-flow ────────────────────────────────────────────────────

describe('TranslateTextInputSchema', () => {
  it('accepts input with lines array', () => {
    expect(TranslateTextInputSchema.safeParse({
      lines: ['Hola mundo'],
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
    }).success).toBe(true);
  });

  it('accepts input with deprecated text field', () => {
    expect(TranslateTextInputSchema.safeParse({
      text: 'Hola',
      sourceLanguage: 'Spanish',
      targetLanguage: 'English',
    }).success).toBe(true);
  });

  it('rejects input missing sourceLanguage', () => {
    expect(TranslateTextInputSchema.safeParse({
      lines: ['Hola'],
      targetLanguage: 'English',
    }).success).toBe(false);
  });
});

describe('TranslateTextOutputSchema', () => {
  it('accepts valid output', () => {
    expect(TranslateTextOutputSchema.safeParse({
      translatedLines: ['Hello world'],
    }).success).toBe(true);
  });

  it('rejects output missing translatedLines', () => {
    expect(TranslateTextOutputSchema.safeParse({}).success).toBe(false);
  });
});

// ─── get-line-word-details-flow ──────────────────────────────────────────────

describe('LineWordDetailsInputSchema', () => {
  it('accepts input with required fields', () => {
    expect(LineWordDetailsInputSchema.safeParse({
      terms: ['correr', 'rápido'],
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts input with optional context', () => {
    expect(LineWordDetailsInputSchema.safeParse({
      terms: ['correr'],
      language: 'Spanish',
      context: 'Voy a correr mañana',
    }).success).toBe(true);
  });

  it('rejects input missing language', () => {
    expect(LineWordDetailsInputSchema.safeParse({
      terms: ['correr'],
    }).success).toBe(false);
  });
});

describe('LineWordDetailsOutputSchema', () => {
  it('accepts valid output with a detail object', () => {
    expect(LineWordDetailsOutputSchema.safeParse({
      details: [{
        word: 'correr',
        translation: 'to run',
        partOfSpeech: 'verb',
        rootWord: 'correr',
        conjugation: 'infinitive',
      }],
    }).success).toBe(true);
  });

  it('accepts null entries in the details array', () => {
    expect(LineWordDetailsOutputSchema.safeParse({
      details: [null],
    }).success).toBe(true);
  });
});

// ─── detect-grammar-patterns-flow ────────────────────────────────────────────

describe('GrammarPatternsInputSchema', () => {
  it('accepts required fields', () => {
    expect(GrammarPatternsInputSchema.safeParse({
      text: 'Ojalá que llueva',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional proficiencyLevel', () => {
    expect(GrammarPatternsInputSchema.safeParse({
      text: 'Ojalá que llueva',
      language: 'Spanish',
      proficiencyLevel: 'intermediate',
    }).success).toBe(true);
  });
});

describe('GrammarPatternsOutputSchema', () => {
  it('accepts an empty patterns array', () => {
    expect(GrammarPatternsOutputSchema.safeParse({ patterns: [] }).success).toBe(true);
  });

  it('accepts patterns with all fields', () => {
    expect(GrammarPatternsOutputSchema.safeParse({
      patterns: [{
        patternName: 'Subjunctive Mood',
        explanation: 'Used to express wishes',
        example: 'Ojalá que llueva',
        learnerTip: 'Use after ojalá',
      }],
    }).success).toBe(true);
  });
});

// ─── extract-vocabulary-flow ──────────────────────────────────────────────────

describe('ExtractVocabularyInputSchema', () => {
  it('accepts required fields only', () => {
    expect(ExtractVocabularyInputSchema.safeParse({
      text: 'La vida es bella',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count', () => {
    expect(ExtractVocabularyInputSchema.safeParse({
      text: 'La vida es bella',
      language: 'Spanish',
      count: 15,
    }).success).toBe(true);
  });
});

describe('ExtractVocabularyOutputSchema', () => {
  it('accepts a list of vocabulary strings', () => {
    expect(ExtractVocabularyOutputSchema.safeParse({
      vocabulary: ['vida', 'bella'],
    }).success).toBe(true);
  });

  it('accepts an empty vocabulary array', () => {
    expect(ExtractVocabularyOutputSchema.safeParse({ vocabulary: [] }).success).toBe(true);
  });
});

// ─── get-flashcard-details-flow ───────────────────────────────────────────────

describe('FlashcardDetailsInputSchema', () => {
  it('accepts required fields only', () => {
    expect(FlashcardDetailsInputSchema.safeParse({
      term: 'lluvia',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional context', () => {
    expect(FlashcardDetailsInputSchema.safeParse({
      term: 'lluvia',
      language: 'Spanish',
      context: 'La lluvia cae fuerte',
    }).success).toBe(true);
  });
});

describe('FlashcardDetailsOutputSchema', () => {
  it('accepts valid output with usage examples', () => {
    expect(FlashcardDetailsOutputSchema.safeParse({
      usageExamples: ['Está lloviendo. (It is raining.)', 'Me gusta la lluvia. (I like rain.)'],
    }).success).toBe(true);
  });

  it('accepts optional rootWord', () => {
    expect(FlashcardDetailsOutputSchema.safeParse({
      rootWord: 'llover',
      usageExamples: ['La lluvia cae. (Rain falls.)'],
    }).success).toBe(true);
  });
});

// ─── generate-examples-flow ───────────────────────────────────────────────────

describe('GenerateExamplesInputSchema', () => {
  it('accepts required fields only', () => {
    expect(GenerateExamplesInputSchema.safeParse({
      term: 'correr',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count and context', () => {
    expect(GenerateExamplesInputSchema.safeParse({
      term: 'correr',
      language: 'Spanish',
      count: 4,
      context: 'Yo corro todos los días',
    }).success).toBe(true);
  });
});

describe('GenerateExamplesOutputSchema', () => {
  it('accepts a list of example strings', () => {
    expect(GenerateExamplesOutputSchema.safeParse({
      examples: ['Corro cada mañana. (I run every morning.)'],
    }).success).toBe(true);
  });
});

// ─── cultural-context-explanation ────────────────────────────────────────────

describe('CulturalContextExplanationInputSchema', () => {
  it('accepts required fields only', () => {
    expect(CulturalContextExplanationInputSchema.safeParse({
      text: 'Perreo intenso en la disco',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts all optional metadata fields', () => {
    expect(CulturalContextExplanationInputSchema.safeParse({
      text: 'Perreo intenso en la disco',
      language: 'Spanish',
      region: 'Puerto Rico',
      artist: 'Bad Bunny',
      genre: 'reggaeton',
      proficiencyLevel: 'beginner',
    }).success).toBe(true);
  });
});

describe('CulturalContextExplanationOutputSchema', () => {
  it('accepts an empty explanations array', () => {
    expect(CulturalContextExplanationOutputSchema.safeParse({
      explanations: [],
    }).success).toBe(true);
  });

  it('accepts explanations with usage examples', () => {
    expect(CulturalContextExplanationOutputSchema.safeParse({
      explanations: [{
        term: 'perreo',
        explanation: 'A style of reggaeton dancing',
        usageExamples: ['Vamos a perrear. (Let\'s dance.)'],
      }],
    }).success).toBe(true);
  });
});

// ─── get-word-deep-dive-flow ──────────────────────────────────────────────────

describe('WordDeepDiveInputSchema', () => {
  it('accepts required fields only', () => {
    expect(WordDeepDiveInputSchema.safeParse({
      term: 'chévere',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts all optional fields', () => {
    expect(WordDeepDiveInputSchema.safeParse({
      term: 'chévere',
      language: 'Spanish',
      context: 'Qué chévere eso',
      artist: 'Calle 13',
      genre: 'rap',
      proficiencyLevel: 'advanced',
    }).success).toBe(true);
  });
});

describe('WordDeepDiveOutputSchema', () => {
  it('accepts a sparse output (all fields optional)', () => {
    expect(WordDeepDiveOutputSchema.safeParse({}).success).toBe(true);
  });

  it('accepts a fully populated output', () => {
    expect(WordDeepDiveOutputSchema.safeParse({
      etymology: 'From Caribbean Spanish',
      partOfSpeech: 'adjective',
      rootWord: 'chévere',
      nuances: 'Broadly positive slang',
      commonMistakes: 'Not used in all Spanish-speaking countries',
      synonyms: ['genial', 'bacán'],
      antonyms: ['horrible'],
      usageExamples: ['¡Qué chévere! (How cool!)'],
      analysis: 'Common in Caribbean Spanish',
    }).success).toBe(true);
  });
});

// ─── suggest-flashcards-flow ──────────────────────────────────────────────────

describe('SuggestFlashcardsInputSchema', () => {
  it('accepts required fields', () => {
    expect(SuggestFlashcardsInputSchema.safeParse({
      text: 'La cumbia es un género musical',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count and proficiencyLevel', () => {
    expect(SuggestFlashcardsInputSchema.safeParse({
      text: 'La cumbia es un género musical',
      language: 'Spanish',
      count: 5,
      proficiencyLevel: 'beginner',
    }).success).toBe(true);
  });
});

describe('SuggestFlashcardsOutputSchema', () => {
  it('accepts an empty suggestions array', () => {
    expect(SuggestFlashcardsOutputSchema.safeParse({ suggestions: [] }).success).toBe(true);
  });

  it('accepts suggestions with optional usageExamples', () => {
    expect(SuggestFlashcardsOutputSchema.safeParse({
      suggestions: [{
        term: 'cumbia',
        explanation: 'A genre of Latin music',
        usageExamples: ['La cumbia es bailable. (Cumbia is danceable.)'],
      }],
    }).success).toBe(true);
  });

  it('accepts suggestions without usageExamples', () => {
    expect(SuggestFlashcardsOutputSchema.safeParse({
      suggestions: [{ term: 'cumbia', explanation: 'A genre of Latin music' }],
    }).success).toBe(true);
  });
});

// ─── vocabulary-triage-flow ───────────────────────────────────────────────────

describe('VocabularyTriageInputSchema', () => {
  it('accepts required fields', () => {
    expect(VocabularyTriageInputSchema.safeParse({
      text: 'El amor es la fuerza más poderosa',
      language: 'Spanish',
    }).success).toBe(true);
  });

  it('accepts optional count and proficiencyLevel', () => {
    expect(VocabularyTriageInputSchema.safeParse({
      text: 'El amor es la fuerza más poderosa',
      language: 'Spanish',
      count: 20,
      proficiencyLevel: 'intermediate',
    }).success).toBe(true);
  });
});

describe('VocabularyTriageOutputSchema', () => {
  it('accepts a valid items array', () => {
    expect(VocabularyTriageOutputSchema.safeParse({
      items: [{
        term: 'fuerza',
        translation: 'strength',
        rootWord: 'fuerza',
        partOfSpeech: 'noun',
      }],
    }).success).toBe(true);
  });

  it('accepts items with nested alternateMeanings', () => {
    expect(VocabularyTriageOutputSchema.safeParse({
      items: [{
        term: 'amor',
        translation: 'love',
        alternateMeanings: [{
          meaning: 'affection',
          partOfSpeech: 'noun',
          notes: 'broader sense',
        }],
      }],
    }).success).toBe(true);
  });

  it('accepts an empty items array', () => {
    expect(VocabularyTriageOutputSchema.safeParse({ items: [] }).success).toBe(true);
  });
});

// ─── detect-and-translate-multilingual-flow ───────────────────────────────────

describe('DetectAndTranslateMultilingualInputSchema', () => {
  it('accepts required lines array', () => {
    expect(DetectAndTranslateMultilingualInputSchema.safeParse({
      lines: ['Hola', 'Hello', 'Ciao'],
    }).success).toBe(true);
  });

  it('accepts optional knownLanguages', () => {
    expect(DetectAndTranslateMultilingualInputSchema.safeParse({
      lines: ['Hola', 'Hello'],
      knownLanguages: 'Spanish, English',
    }).success).toBe(true);
  });
});

describe('DetectAndTranslateMultilingualOutputSchema', () => {
  it('accepts valid lineResults', () => {
    expect(DetectAndTranslateMultilingualOutputSchema.safeParse({
      lineResults: [{
        originalLine: 'Hola',
        detectedLanguage: 'es',
        detectedLanguageName: 'Spanish',
        translation: 'Hello',
      }],
    }).success).toBe(true);
  });

  it('accepts an empty lineResults array', () => {
    expect(DetectAndTranslateMultilingualOutputSchema.safeParse({
      lineResults: [],
    }).success).toBe(true);
  });
});
