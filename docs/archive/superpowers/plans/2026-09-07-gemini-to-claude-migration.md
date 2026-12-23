# Gemini → Claude Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all Genkit + Gemini AI infrastructure with the Anthropic SDK (Claude Sonnet 4.6), keeping every exported function signature unchanged.

**Architecture:** A single `callClaude<T>` helper in `src/ai/client.ts` wraps `client.messages.parse()` with `zodOutputFormat`. All 11 flow files drop Genkit imports, keep their Zod schemas unchanged, and convert Handlebars prompt templates to TypeScript template literals. `actions.ts` and all callers are untouched.

**Tech Stack:** `@anthropic-ai/sdk`, `zod` (already installed), Next.js 15 server actions

**Spec:** `docs/superpowers/specs/2026-09-07-gemini-to-claude-migration-design.md`

## Global Constraints

- Model: `claude-sonnet-4-6` (exact string — no date suffix)
- All 11 exported function names and signatures must remain identical
- `src/app/actions.ts` must not be modified
- `ANTHROPIC_API_KEY` replaces `GEMINI_API_KEY` in env files
- `npm run typecheck` must pass with zero errors at end of Task 5

---

### Task 1: Install Anthropic SDK, remove Genkit packages

**Files:**
- Modify: `package.json`

**Interfaces:**
- Produces: `@anthropic-ai/sdk` available as a dependency; genkit packages removed

- [ ] **Step 1: Remove Genkit packages**

```bash
npm uninstall genkit @genkit-ai/googleai @genkit-ai/next
npm uninstall --save-dev genkit-cli
```

- [ ] **Step 2: Install Anthropic SDK**

```bash
npm install @anthropic-ai/sdk
```

- [ ] **Step 3: Remove genkit scripts from package.json**

Open `package.json`. Find the `"scripts"` section and remove these two lines:
```json
"genkit:dev": "genkit start -- tsx src/ai/dev.ts",
"genkit:watch": "tsx --watch src/ai/dev.ts"
```

- [ ] **Step 4: Verify package.json has no remaining genkit references**

```bash
grep -i genkit package.json
```

Expected: no output.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: swap genkit+gemini for @anthropic-ai/sdk"
```

---

### Task 2: Create `src/ai/client.ts`

**Files:**
- Create: `src/ai/client.ts`
- Delete: `src/ai/genkit.ts`, `src/ai/dev.ts` *(do both deletions in this task so genkit imports stop resolving)*

**Interfaces:**
- Produces:
  - `callClaude<T>(systemPrompt: string, userPrompt: string, schema: z.ZodType<T>, maxTokens?: number): Promise<T>`
  - `MODEL: string` — `'claude-sonnet-4-6'`

- [ ] **Step 1: Create `src/ai/client.ts`**

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from environment

export const MODEL = 'claude-sonnet-4-6';

export async function callClaude<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>,
  maxTokens = 2048,
): Promise<T> {
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
    output_config: { format: zodOutputFormat(schema) },
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error(
      `Claude output truncated — increase maxTokens (currently ${maxTokens})`,
    );
  }
  if (!response.parsed_output) {
    throw new Error(
      `Claude returned no parsed output (stop_reason: ${response.stop_reason})`,
    );
  }

  return response.parsed_output;
}
```

- [ ] **Step 2: Delete `src/ai/genkit.ts` and `src/ai/dev.ts`**

```bash
rm src/ai/genkit.ts src/ai/dev.ts
```

- [ ] **Step 3: Check typecheck — expect errors only from flow files still importing genkit**

```bash
npm run typecheck 2>&1 | grep "error TS" | head -20
```

Expected: errors in `src/ai/flows/*.ts` (they still import `@/ai/genkit` and `z` from `genkit`). No errors should come from `src/ai/client.ts`.

- [ ] **Step 4: Commit**

```bash
git add src/ai/client.ts
git rm src/ai/genkit.ts src/ai/dev.ts
git commit -m "feat: add callClaude helper, remove genkit infrastructure"
```

---

### Task 3: Migrate 6 simple flows

These flows use a static system persona and straightforward template conversion. Replace each file in full — schemas are identical, only imports and the function body change.

**Files:**
- Modify: `src/ai/flows/translate-text-flow.ts`
- Modify: `src/ai/flows/get-line-word-details-flow.ts`
- Modify: `src/ai/flows/detect-grammar-patterns-flow.ts`
- Modify: `src/ai/flows/extract-vocabulary-flow.ts`
- Modify: `src/ai/flows/get-flashcard-details-flow.ts`
- Modify: `src/ai/flows/generate-examples-flow.ts`

**Interfaces:**
- Consumes: `callClaude` from `@/ai/client`
- Produces: All six exported functions with identical signatures to before

- [ ] **Step 1: Replace `src/ai/flows/translate-text-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { TRANSLATOR_PERSONA } from '@/ai/system-prompts';

const TranslateTextInputSchema = z.object({
  text: z.string().optional().describe('The multi-line text to translate (deprecated, use lines instead).'),
  lines: z.array(z.string()).optional().describe('Array of text lines to translate.'),
  sourceLanguage: z.string().describe('The language of the input text (e.g., Spanish).'),
  targetLanguage: z.string().describe('The language to translate the text into (e.g., English).'),
});
export type TranslateTextInput = z.infer<typeof TranslateTextInputSchema>;

const TranslateTextOutputSchema = z.object({
  translatedLines: z.array(z.string()).describe('An array of translated lines, corresponding to the input lines.'),
});
export type TranslateTextOutput = z.infer<typeof TranslateTextOutputSchema>;

export async function translateText(input: TranslateTextInput): Promise<TranslateTextOutput> {
  const lines = input.lines ?? (input.text ? [input.text] : []);
  return callClaude(
    TRANSLATOR_PERSONA,
    `Translate the following lines from ${input.sourceLanguage} to ${input.targetLanguage} on a line-by-line basis.
The output must be an array of strings with the exact same number of elements as the input.
Each string is the translation of the corresponding line. If an input line is empty or whitespace, the translated line must also be an empty string.

Input Lines (${input.sourceLanguage}):
${lines.map((line, i) => `Line ${i}: ${line}`).join('\n')}`,
    TranslateTextOutputSchema,
  );
}
```

- [ ] **Step 2: Replace `src/ai/flows/get-line-word-details-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';
import { CONJUGATION_VALUES, PERSON_VALUES } from '@/lib/grammar-labels';

const AlternateMeaningSchema = z.object({
  meaning: z.string().describe('A brief alternate English meaning (1-3 words).'),
  partOfSpeech: z.string().optional().describe('Part of speech for this meaning, if different.'),
  notes: z.string().optional().describe('Brief note on when this meaning applies, e.g. "with accent: sí"'),
});

const POS = z.enum([
  'noun', 'verb', 'adjective', 'adverb', 'pronoun',
  'preposition', 'conjunction', 'article', 'determiner', 'interjection',
]);
const CONJUGATION = z.enum(CONJUGATION_VALUES);
const PERSON = z.enum(PERSON_VALUES);

const WordDetailSchema = z.object({
  word: z.string().describe('The word or phrase from the input terms array.'),
  translation: z.string().describe('The English translation of the word or phrase. Be extremely concise: 1-3 words MAX. No punctuation.'),
  standardForm: z.string().optional().describe('Standard spelling when the surface word is slang or colloquial. Omit if the word is already standard.'),
  rootWord: z.string().optional().describe('The infinitive/lemma of the word, if different from the surface word.'),
  partOfSpeech: POS.or(z.string()).optional().describe('Part of speech. Prefer the enum values.'),
  conjugation: CONJUGATION.or(z.string()).optional().describe('For verb forms only. Prefer the enum values. Omit for non-verbs and standalone infinitives.'),
  person: PERSON.optional().describe('Person/number for finite verb forms. Omit for past_participle, gerund, and infinitive.'),
  alternateMeanings: z.array(AlternateMeaningSchema).optional().describe('Other common meanings of this word beyond the contextual translation.'),
});

const LineWordDetailsInputSchema = z.object({
  terms: z.array(z.string()).describe('The words or phrases for which to get details.'),
  language: z.string().describe('The language of the text (e.g., Spanish).'),
  context: z.string().optional().describe('The original text from which the terms were extracted, providing context.'),
});
export type LineWordDetailsInput = z.infer<typeof LineWordDetailsInputSchema>;

const LineWordDetailsOutputSchema = z.object({
  details: z.array(WordDetailSchema.nullable()).describe('An array of detail objects, one for each term in the input. The order must be the same as the input terms array. If details for a term cannot be found, return null for that item.'),
});
export type LineWordDetailsOutput = z.infer<typeof LineWordDetailsOutputSchema>;

export async function getLineWordDetails(input: LineWordDetailsInput): Promise<LineWordDetailsOutput> {
  const contextLine = input.context ? `\nContext: "${input.context}"` : '';
  return callClaude(
    WORD_ANALYST_PERSONA,
    `For each ${input.language} term return:
- 'word', 'translation' (1-3 words, no punctuation, fits context)
- 'partOfSpeech' (enum), 'rootWord' (if different), 'standardForm' (slang only)
- 'conjugation' + 'person' for finite verbs; past_participle/gerund/infinitive need no person
${contextLine}
Terms: ${input.terms.join(', ')}
Language: ${input.language}`,
    LineWordDetailsOutputSchema,
  );
}
```

- [ ] **Step 3: Replace `src/ai/flows/detect-grammar-patterns-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const GrammarPatternSchema = z.object({
  patternName: z.string().describe('The name of the grammar pattern (e.g., "Subjunctive Mood")'),
  explanation: z.string().describe('Why this pattern is used in this context, written for language learners'),
  example: z.string().describe('The part of the original text that demonstrates this pattern'),
  learnerTip: z.string().optional().describe('Practical advice for learners on when/how to use this pattern'),
});

const GrammarPatternsInputSchema = z.object({
  text: z.string().describe('The line or text to analyze for grammar patterns'),
  language: z.string().describe('The language of the text (e.g., Spanish, French)'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type GrammarPatternsInput = z.infer<typeof GrammarPatternsInputSchema>;

const GrammarPatternsOutputSchema = z.object({
  patterns: z.array(GrammarPatternSchema).describe('Array of interesting grammar patterns found. If no interesting patterns, return empty array.'),
});
export type GrammarPatternsOutput = z.infer<typeof GrammarPatternsOutputSchema>;

export async function detectGrammarPatterns(input: GrammarPatternsInput): Promise<GrammarPatternsOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  return callClaude(
    system,
    `Analyze this ${input.language} text for interesting grammar patterns that would help a language learner understand the structure better.

Text: "${input.text}"

Focus on patterns that are:
- Non-obvious to beginners (skip basic subject-verb agreement)
- Educationally valuable (mood, tense, aspect, word order, idiomatic constructions)
- Relevant to this specific text (don't invent patterns that aren't there)

For each pattern you identify:
1. Name it clearly (e.g., "Subjunctive in doubt expressions", "Reflexive verb usage")
2. Explain WHY it's used in this context (not just what it is)
3. Extract the specific example from the text that shows it
4. Give a practical tip for when learners should use this pattern

Important:
- If the text uses basic, straightforward grammar, return an empty array
- Maximum 3 patterns per text (quality over quantity)
- Be conversational and helpful, not academic`,
    GrammarPatternsOutputSchema,
  );
}
```

- [ ] **Step 4: Replace `src/ai/flows/extract-vocabulary-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';

const ExtractVocabularyInputSchema = z.object({
  text: z.string().describe('The full input text to analyze for key vocabulary.'),
  language: z.string().describe('The language of the input text (e.g., Spanish).'),
  count: z.number().optional().describe('Approximate number of vocabulary words to extract (default: 25).'),
});
export type ExtractVocabularyInput = z.infer<typeof ExtractVocabularyInputSchema>;

const ExtractVocabularyOutputSchema = z.object({
  vocabulary: z.array(z.string()).describe('List of key vocabulary words from the text. Return only the words/phrases themselves.'),
});
export type ExtractVocabularyOutput = z.infer<typeof ExtractVocabularyOutputSchema>;

export async function extractVocabulary(input: ExtractVocabularyInput): Promise<ExtractVocabularyOutput> {
  const count = input.count ?? 25;
  return callClaude(
    WORD_ANALYST_PERSONA,
    `Analyze the following text in ${input.language} and identify approximately ${count} key vocabulary words that would be most beneficial for a language learner to study.

Strongly prioritize single words. Only select multi-word phrases if they are common idioms that cannot be understood from their individual parts. Prioritize terms that are common, useful for conversation, or culturally significant. Do NOT include definitions or examples, only the terms themselves.

If the provided text is too short or does not contain meaningful terms for study, return an empty array for the "vocabulary" field.

Text to Analyze:
${input.text}`,
    ExtractVocabularyOutputSchema,
  );
}
```

- [ ] **Step 5: Replace `src/ai/flows/get-flashcard-details-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';

const FlashcardDetailsInputSchema = z.object({
  term: z.string().describe('The word or phrase on the flashcard.'),
  language: z.string().describe('The language of the term (e.g., Spanish).'),
  context: z.string().optional().describe('The original text from which the term was extracted, providing context.'),
});
export type FlashcardDetailsInput = z.infer<typeof FlashcardDetailsInputSchema>;

const FlashcardDetailsOutputSchema = z.object({
  rootWord: z.string().optional().describe('The root form or lemma of the term, if applicable.'),
  usageExamples: z.array(z.string()).describe('Three diverse and high-quality example sentences using the term in the specified language.'),
});
export type FlashcardDetailsOutput = z.infer<typeof FlashcardDetailsOutputSchema>;

export async function getFlashcardDetails(input: FlashcardDetailsInput): Promise<FlashcardDetailsOutput> {
  const contextLine = input.context ? `\nThe original context for the term was: "${input.context}"` : '';
  return callClaude(
    WORD_ANALYST_PERSONA,
    `For the '${input.language}' term '${input.term}', provide the following details:
1. The 'rootWord' (lemma or base form). If the term is already a root word or doesn't have one, omit this field.
2. Three distinct, high-quality 'usageExamples' that showcase how the word is used in different, common situations.
${contextLine}
Term: ${input.term}
Language: ${input.language}`,
    FlashcardDetailsOutputSchema,
  );
}
```

- [ ] **Step 6: Replace `src/ai/flows/generate-examples-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA } from '@/ai/system-prompts';

const GenerateExamplesInputSchema = z.object({
  term: z.string().describe('The word or phrase to generate examples for'),
  language: z.string().describe('The language of the term (e.g., Spanish)'),
  context: z.string().optional().describe('The original sentence or text from which the term was extracted'),
  count: z.number().optional().describe('Number of examples to generate (default: 6)'),
});
export type GenerateExamplesInput = z.infer<typeof GenerateExamplesInputSchema>;

const GenerateExamplesOutputSchema = z.object({
  examples: z.array(z.string()).describe('Array of example sentences. Each must be in the format: "language sentence (English translation)"'),
});
export type GenerateExamplesOutput = z.infer<typeof GenerateExamplesOutputSchema>;

export async function generateExamples(input: GenerateExamplesInput): Promise<GenerateExamplesOutput> {
  const count = input.count ?? 6;
  const contextLine = input.context ? `\nOriginal context: "${input.context}"` : '';
  return callClaude(
    WORD_ANALYST_PERSONA,
    `Generate ${count} varied example sentences using the ${input.language} word "${input.term}".
${contextLine}

Create diverse examples showing different uses:
1. Formal and informal contexts
2. Different tenses (past, present, future)
3. Affirmative and negative statements
4. Questions and declarative sentences
5. Different grammatical constructions (if applicable)
6. Various real-life situations where this word would be used

Each example must be in the format: "${input.language} sentence (English translation)"

Make the examples practical and useful for language learners. Show the word in natural, conversational contexts.`,
    GenerateExamplesOutputSchema,
  );
}
```

- [ ] **Step 7: Run typecheck — expect errors only from the 5 remaining unmigrated flows**

```bash
npm run typecheck 2>&1 | grep "error TS" | grep -v "flows/"
```

Expected: no errors outside of `src/ai/flows/` (the 5 complex flows still import genkit).

- [ ] **Step 8: Commit**

```bash
git add src/ai/flows/translate-text-flow.ts \
        src/ai/flows/get-line-word-details-flow.ts \
        src/ai/flows/detect-grammar-patterns-flow.ts \
        src/ai/flows/extract-vocabulary-flow.ts \
        src/ai/flows/get-flashcard-details-flow.ts \
        src/ai/flows/generate-examples-flow.ts
git commit -m "feat: migrate 6 simple flows to Anthropic SDK"
```

---

### Task 4: Migrate 5 complex flows

These flows have dynamic system prompts (built from input.proficiencyLevel), previously used GEMINI_PRO, or need `maxTokens: 4096`.

**Files:**
- Modify: `src/ai/flows/cultural-context-explanation.ts`
- Modify: `src/ai/flows/get-word-deep-dive-flow.ts`
- Modify: `src/ai/flows/suggest-flashcards-flow.ts`
- Modify: `src/ai/flows/vocabulary-triage-flow.ts`
- Modify: `src/ai/flows/detect-and-translate-multilingual-flow.ts`

**Interfaces:**
- Consumes: `callClaude` from `@/ai/client`, `getProficiencyInstruction` from `@/ai/system-prompts`
- Produces: All five exported functions with identical signatures to before

- [ ] **Step 1: Replace `src/ai/flows/cultural-context-explanation.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const CulturalContextExplanationInputSchema = z.object({
  text: z.string().describe('The input text to analyze for cultural context, slang, and idioms.'),
  language: z.string().describe('The language of the input text (e.g., Spanish).'),
  region: z.string().optional().describe('An optional region to focus on for slang and cultural context (e.g., "Puerto Rico").'),
  artist: z.string().optional().describe('The artist or creator of the content, for cultural context.'),
  genre: z.string().optional().describe('The genre of the content (e.g., "reggaeton", "K-pop", "chanson").'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type CulturalContextExplanationInput = z.infer<typeof CulturalContextExplanationInputSchema>;

const CulturalContextExplanationOutputSchema = z.object({
  explanations: z.array(
    z.object({
      term: z.string().describe('The slang or idiom.'),
      explanation: z.string().describe('Explanation of the term, including cultural context.'),
      usageExamples: z.array(z.string()).describe("Example sentences using the term. Format: 'Original sentence (English translation)'"),
    })
  ).describe('List of explanations for identified slang and idioms.'),
});
export type CulturalContextExplanationOutput = z.infer<typeof CulturalContextExplanationOutputSchema>;

export async function culturalContextExplanation(
  input: CulturalContextExplanationInput
): Promise<CulturalContextExplanationOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const meta = [
    input.artist ? `Artist: ${input.artist}` : '',
    input.genre ? `Genre: ${input.genre}` : '',
  ].filter(Boolean).join('\n');
  const regionGuidelines = input.region
    ? `2.  **Regional Focus**: Pay special attention to slang from **${input.region}**.
3.  **Prioritize Slang Meaning**: Explain the idiomatic, street-level meaning — not just the literal root.`
    : '';
  return callClaude(
    system,
    `Analyze this '${input.language}' text for slang, idioms, and culturally specific expressions.

${meta}

GUIDELINES:
1.  **Identify Key Terms**: Find words or phrases a learner wouldn't understand from a dictionary. Include modern slang, regionalisms, and cultural references.
${regionGuidelines}
4.  **Be Thorough**: Better to include a borderline term than miss an important one.
5.  **Explain Clearly**: For each term, explain its meaning and cultural context. Explain *why* it's slang and what it implies.
6.  **Provide Examples**: Format each as: 'Original sentence (English translation)'.
7.  **Empty Array for Literal Text**: If a line contains no slang or idioms, return an empty array.

Text to Analyze:
${input.text}`,
    CulturalContextExplanationOutputSchema,
    4096,
  );
}
```

- [ ] **Step 2: Replace `src/ai/flows/get-word-deep-dive-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const WordDeepDiveInputSchema = z.object({
  term: z.string().describe('The word or phrase to analyze.'),
  language: z.string().describe('The language of the term (e.g., Spanish).'),
  context: z.string().optional().describe('The original sentence or text from which the term was extracted, providing context.'),
  artist: z.string().optional().describe('The artist or creator of the content, for cultural context.'),
  genre: z.string().optional().describe('The genre of the content (e.g., "reggaeton", "K-pop").'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type WordDeepDiveInput = z.infer<typeof WordDeepDiveInputSchema>;

const WordDeepDiveOutputSchema = z.object({
  etymology: z.string().optional().describe('The origin and history of the word.'),
  partOfSpeech: z.string().optional().describe("The part of speech of the word (e.g., 'verb', 'noun', 'adjective')."),
  rootWord: z.string().optional().describe('The root form or lemma of the term, if applicable.'),
  nuances: z.string().optional().describe('Explanation of subtle differences in meaning, connotation, or usage.'),
  commonMistakes: z.string().optional().describe('Common mistakes language learners make when using this word, and how to avoid them.'),
  synonyms: z.array(z.string()).optional().describe('A list of synonyms for the term.'),
  antonyms: z.array(z.string()).optional().describe('A list of antonyms for the term.'),
  usageExamples: z.array(z.string()).optional().describe("Example sentences. Format each as: 'Original sentence (English translation)'"),
  analysis: z.string().optional().describe('Free-form analysis — additional insights, cultural context, or explanations.'),
});
export type WordDeepDiveOutput = z.infer<typeof WordDeepDiveOutputSchema>;

export async function getWordDeepDive(input: WordDeepDiveInput): Promise<WordDeepDiveOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const meta = [
    input.artist ? `Artist: ${input.artist}` : '',
    input.genre ? `Genre: ${input.genre}` : '',
    input.context ? `Context: "${input.context}"` : '',
  ].filter(Boolean).join('\n');
  return callClaude(
    system,
    `Provide an in-depth analysis of the ${input.language} word "${input.term}".

${meta}

Provide whatever information is most useful for a language learner:
- What does this word really mean? (nuances, connotations, feelings it conveys)
- Where does it come from? (etymology — only if interesting/relevant)
- How is it used? (examples in different contexts — IMPORTANT: provide 5-8 varied examples)
- What should learners watch out for? (common mistakes)
- Similar/opposite words? (synonyms/antonyms)
- Grammar details (part of speech, root form)

CRITICAL: For usage examples, provide diverse contexts:
- Formal and informal situations
- Different tenses (past, present, future)
- Positive and negative statements
- Questions and declarations
- Different registers (casual conversation, professional, literary)

Format each example as: "${input.language} sentence (English translation)"

Be conversational and helpful. Focus on what's most interesting and useful about this word. If something isn't relevant, leave it out.

Put any general insights or cultural context in the 'analysis' field.`,
    WordDeepDiveOutputSchema,
    4096,
  );
}
```

- [ ] **Step 3: Replace `src/ai/flows/suggest-flashcards-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { CULTURAL_LINGUIST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const FlashcardSuggestionSchema = z.object({
  term: z.string().describe('The suggested term or phrase for the flashcard.'),
  explanation: z.string().describe('A concise explanation of the term or phrase in English.'),
  usageExamples: z.array(z.string()).optional().describe("Example sentences. Format: 'Original sentence (English translation)'"),
});

const SuggestFlashcardsInputSchema = z.object({
  text: z.string().describe('The full input text to analyze for flashcard suggestions.'),
  language: z.string().describe('The language of the input text (e.g., Spanish).'),
  count: z.number().optional().describe('Approximate number of flashcards to suggest (default: 10).'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type SuggestFlashcardsInput = z.infer<typeof SuggestFlashcardsInputSchema>;

const SuggestFlashcardsOutputSchema = z.object({
  suggestions: z.array(FlashcardSuggestionSchema).describe('List of suggested flashcards.'),
});
export type SuggestFlashcardsOutput = z.infer<typeof SuggestFlashcardsOutputSchema>;

export async function suggestFlashcards(input: SuggestFlashcardsInput): Promise<SuggestFlashcardsOutput> {
  const system = CULTURAL_LINGUIST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const count = input.count ?? 10;
  return callClaude(
    system,
    `Analyze the following text in ${input.language} and identify approximately ${count} key terms that would be most beneficial for a language learner to study.

When selecting terms, strongly prefer single words. Only choose multi-word phrases if they are common idioms that cannot be understood from their individual words. For each suggestion, provide the term, a concise explanation, and optionally usage examples where each example is a single string like 'Sentence (Translation)'.

If the provided text is too short or does not contain meaningful terms for study, return an empty array for the "suggestions" field.

Text to Analyze:
${input.text}`,
    SuggestFlashcardsOutputSchema,
    4096,
  );
}
```

- [ ] **Step 4: Replace `src/ai/flows/vocabulary-triage-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { WORD_ANALYST_PERSONA, getProficiencyInstruction } from '@/ai/system-prompts';

const AlternateMeaningSchema = z.object({
  meaning: z.string().describe('A brief alternate English meaning (1-3 words).'),
  partOfSpeech: z.string().optional().describe('Part of speech for this meaning, if different.'),
  notes: z.string().optional().describe('Brief note on when this meaning applies.'),
});

const VocabularyTriageItemSchema = z.object({
  term: z.string().describe('The vocabulary word or phrase.'),
  translation: z.string().describe('Concise English translation (1-3 words).'),
  rootWord: z.string().optional().describe('The root form or lemma, if applicable.'),
  partOfSpeech: z.string().optional().describe('Part of speech (e.g., "verb", "noun").'),
  alternateMeanings: z.array(AlternateMeaningSchema).optional().describe('Other common meanings beyond the contextual translation. Only include if genuinely polysemous.'),
});

const VocabularyTriageInputSchema = z.object({
  text: z.string().describe('The full text to analyze for vocabulary.'),
  language: z.string().describe('The language of the text (e.g., Spanish).'),
  count: z.number().optional().describe('Approximate number of vocabulary items to extract (default: 30).'),
  proficiencyLevel: z.string().optional().describe('Learner proficiency level: beginner, intermediate, or advanced.'),
});
export type VocabularyTriageInput = z.infer<typeof VocabularyTriageInputSchema>;

const VocabularyTriageOutputSchema = z.object({
  items: z.array(VocabularyTriageItemSchema).describe('Array of vocabulary items with details.'),
});
export type VocabularyTriageOutput = z.infer<typeof VocabularyTriageOutputSchema>;

export async function vocabularyTriage(input: VocabularyTriageInput): Promise<VocabularyTriageOutput> {
  const system = WORD_ANALYST_PERSONA + getProficiencyInstruction(input.proficiencyLevel);
  const count = input.count ?? 30;
  return callClaude(
    system,
    `Extract approximately ${count} key vocabulary words from this ${input.language} text that would be most beneficial for a language learner to study.

For each word, provide:
1. The 'term' (strongly prefer single words; only use phrases for inseparable idioms)
2. A concise English 'translation' (1-3 words, no punctuation)
3. The 'rootWord' (lemma/base form), if applicable
4. The 'partOfSpeech' (verb, noun, adjective, etc.)
5. If the word has other common meanings beyond the contextual one, include them in 'alternateMeanings'. Only genuinely useful alternatives.

Prioritize terms that are common, useful for conversation, or culturally significant.

Text to Analyze:
${input.text}`,
    VocabularyTriageOutputSchema,
    4096,
  );
}
```

- [ ] **Step 5: Replace `src/ai/flows/detect-and-translate-multilingual-flow.ts`**

```typescript
'use server';
import { z } from 'zod';
import { callClaude } from '@/ai/client';
import { TRANSLATOR_PERSONA } from '@/ai/system-prompts';

const DetectAndTranslateMultilingualInputSchema = z.object({
  lines: z.array(z.string()).describe('Array of text lines that may be in different languages.'),
  knownLanguages: z.string().optional().describe('Comma-separated list of languages that appear in the text (e.g., "Spanish, English, Japanese").'),
});
export type DetectAndTranslateMultilingualInput = z.infer<typeof DetectAndTranslateMultilingualInputSchema>;

const LineResultSchema = z.object({
  originalLine: z.string().describe('The original line text.'),
  detectedLanguage: z.string().describe('ISO 639-1 language code (e.g., "es", "en", "ja", "it", "de", "ca", "uk", "ar", "scn", "fr", "zh", "he", "pt", "la").'),
  detectedLanguageName: z.string().describe('Full language name (e.g., "Spanish", "English", "Japanese").'),
  translation: z.string().describe('English translation of the line. If already in English, return the original text.'),
});

const DetectAndTranslateMultilingualOutputSchema = z.object({
  lineResults: z.array(LineResultSchema).describe('Array of results for each line, including detected language and translation.'),
});
export type DetectAndTranslateMultilingualOutput = z.infer<typeof DetectAndTranslateMultilingualOutputSchema>;

export async function detectAndTranslateMultilingual(
  input: DetectAndTranslateMultilingualInput
): Promise<DetectAndTranslateMultilingualOutput> {
  const knownLanguagesLine = input.knownLanguages
    ? `\nThe text is known to contain the following languages: ${input.knownLanguages}`
    : '';
  return callClaude(
    TRANSLATOR_PERSONA,
    `Analyze this multilingual text (likely song lyrics) where different lines may be in different languages.
${knownLanguagesLine}

For each line:
1. Detect the language (provide ISO 639-1 code like "es", "en", "ja", "it", "de", "ca", "uk", "ar", "scn", "fr", "zh", "he", "pt", "la")
2. Provide the full language name
3. Translate the line to English (if already English, return the original text)

Input Lines:
${input.lines.map((line, i) => `Line ${i}: ${line}`).join('\n')}`,
    DetectAndTranslateMultilingualOutputSchema,
  );
}
```

- [ ] **Step 6: Run typecheck — expect zero errors**

```bash
npm run typecheck
```

Expected: no output (zero errors). If errors appear, they are in the files just modified — fix before proceeding.

- [ ] **Step 7: Commit**

```bash
git add src/ai/flows/cultural-context-explanation.ts \
        src/ai/flows/get-word-deep-dive-flow.ts \
        src/ai/flows/suggest-flashcards-flow.ts \
        src/ai/flows/vocabulary-triage-flow.ts \
        src/ai/flows/detect-and-translate-multilingual-flow.ts
git commit -m "feat: migrate 5 complex flows to Anthropic SDK"
```

---

### Task 5: Update env vars, clean up webpack, smoke test

**Files:**
- Modify: `.env`
- Modify: `.env.local`
- Modify: `next.config.ts` (conditional — only if fallbacks are Genkit-only)

**Interfaces:**
- Produces: working app with `ANTHROPIC_API_KEY` configured; typecheck passes; smoke test passes

- [ ] **Step 1: Update `.env`**

Replace `GEMINI_API_KEY=<value>` with your Anthropic API key:
```
ANTHROPIC_API_KEY=sk-ant-...
```

Also comment out or delete the old `GEMINI_API_KEY` line.

- [ ] **Step 2: Update `.env.local`**

Same replacement — remove `GEMINI_API_KEY`, add `ANTHROPIC_API_KEY=sk-ant-...`.

- [ ] **Step 3: Check `next.config.ts` webpack fallbacks**

Open `next.config.ts` and look for:
```typescript
config.resolve.fallback = {
  ...config.resolve.fallback,
  fs: false,
  net: false,
  tls: false,
};
```

Start the dev server and check for build errors:
```bash
npm run dev
```

If the server starts without errors, remove the webpack fallback block — it was added for Genkit and is no longer needed. If removing it causes a build error, leave it in place and note the dependency.

- [ ] **Step 4: Final typecheck**

```bash
npm run typecheck
```

Expected: zero errors.

- [ ] **Step 5: Smoke test**

With `npm run dev` running:
1. Open the app, load a sample song (e.g. Safaera)
2. Click any line — translation, cultural context, and word badges must all populate
3. Click a word badge — popover must show translation and POS
4. Click "Deep Dive" on a word — deep dive panel must populate
5. Open "Suggest Flashcards" modal — suggestions must appear
6. Open "Vocabulary Triage" — items must appear

If any section shows `{ error: ... }` in the UI, check the terminal for the error message. A `max_tokens` error means the flow needs a higher `maxTokens` value; a parse error means the Zod schema needs inspection.

- [ ] **Step 6: Add `ANTHROPIC_API_KEY` to Firebase App Hosting**

```bash
firebase apphosting:secrets:set ANTHROPIC_API_KEY
```

Enter your key when prompted. This makes it available in the deployed environment.

- [ ] **Step 7: Commit**

```bash
git add .env .env.local next.config.ts
git commit -m "chore: switch env vars to ANTHROPIC_API_KEY, clean up webpack fallbacks"
```
