import type { WordDetails } from "@/types/lyricsleap";
import { eqIgnoreCase } from "@/lib/utils";

export const CONJUGATION_VALUES = [
  'present',
  'preterite',
  'imperfect',
  'future',
  'conditional',
  'present_subjunctive',
  'imperfect_subjunctive',
  'imperative',
  'gerund',
  'past_participle',
  'infinitive',
] as const;
export type Conjugation = (typeof CONJUGATION_VALUES)[number];

export const PERSON_VALUES = ['1s', '2s', '3s', '1p', '3p', 'usted', 'ustedes'] as const;
export type Person = (typeof PERSON_VALUES)[number];

export const CONJUGATION_LABELS: Record<Conjugation, string> = {
  present: "present — happening now",
  preterite: "preterite — a finished past action",
  imperfect: "imperfect — used-to / was-doing",
  future: "future — will happen",
  conditional: "conditional — would happen",
  present_subjunctive: "present subjunctive — wish / doubt / hope",
  imperfect_subjunctive: "imperfect subjunctive — past wish / doubt",
  imperative: "imperative — a command",
  gerund: "gerund — the '-ing' form",
  past_participle: "past participle — the 'has ___' form",
  infinitive: "infinitive — dictionary form",
};

export const PERSON_LABELS: Record<Person, string> = {
  '1s': "I",
  '2s': "you (informal)",
  '3s': "he / she / it",
  '1p': "we",
  '3p': "they",
  usted: "you (formal)",
  ustedes: "you-all",
};

const prettify = (key: string) => key.replace(/_/g, ' ');

export function posLabel(key: string | undefined): string | undefined {
  return key ? prettify(key) : undefined;
}

export function conjugationPhrase(
  conjugation: string | undefined,
  person: string | undefined,
): string | undefined {
  if (!conjugation) return undefined;
  const main = CONJUGATION_LABELS[conjugation as Conjugation] ?? prettify(conjugation);
  const who = person ? (PERSON_LABELS[person as Person] ?? prettify(person)) : undefined;
  return who ? `${main} · ${who}` : main;
}

/**
 * Derives the slang → standard → root display chain for a word detail. `displayWord`
 * defaults to `details.word` but can override when the surface word the user sees
 * differs from the canonical form the AI returned.
 */
export function getWordDetailChain(details: WordDetails, displayWord?: string): {
  conjPhrase: string | undefined;
  showStandard: boolean;
  showRoot: boolean;
} {
  const word = displayWord ?? details.word;
  const conjPhrase = conjugationPhrase(details.conjugation, details.person);
  const showStandard = !!details.standardForm && !eqIgnoreCase(details.standardForm, word);
  const showRoot = !!details.rootWord
    && !eqIgnoreCase(details.rootWord, word)
    && !eqIgnoreCase(details.rootWord, details.standardForm);
  return { conjPhrase, showStandard, showRoot };
}
