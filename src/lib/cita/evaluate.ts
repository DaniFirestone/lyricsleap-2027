import type { EvaluationCategory, InputStrictness, Sentence } from './types';

export interface EvaluateResult {
  isCorrect: boolean;
  category: EvaluationCategory;
  /** A quiet italic note under the answer, e.g. "tilde missed — you typed manana". Empty when none. */
  shortNote: string;
  /** Set when the answer matched one of the sentence's accepted alternates. */
  matchedAccepted?: string;
}

export interface EvaluateOptions {
  /** Strict counts missing accents and close typos as wrong. Default forgiving. */
  strictness?: InputStrictness;
  /** The answer was tapped from the choices, so it can't be a typo: "todo" for "todos" is a wrong pick. */
  picked?: boolean;
}

function strip(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

/**
 * Letters a typo may differ by. None for words of 3 letters or fewer, where one
 * letter makes a different word (el / en, la / lo); 1 up to 6 letters; else 2.
 */
function typoAllowance(target: string): number {
  if (target.length <= 3) return 0;
  return target.length <= 6 ? 1 : 2;
}

/**
 * Checks a typed answer on the device, with no AI call: the answer or an
 * accepted alternate, then a missing accent, then a close typo.
 */
export function evaluate(userAttempt: string, sentence: Sentence, opts: EvaluateOptions = {}): EvaluateResult {
  const strict = opts.strictness === 'strict';
  const u = userAttempt.trim();
  const target = sentence.answer;
  const candidates = [target, ...(sentence.accepted ?? [])].filter(Boolean);

  if (!u) return { isCorrect: false, category: 'wrong', shortNote: '' };

  for (const cand of candidates) {
    if (u.toLowerCase() === cand.toLowerCase()) {
      return {
        isCorrect: true,
        category: 'exact',
        shortNote: '',
        ...(cand !== target ? { matchedAccepted: cand } : {}),
      };
    }
  }

  if (opts.picked) return { isCorrect: false, category: 'wrong', shortNote: '' };

  for (const cand of candidates) {
    if (strip(u) === strip(cand)) {
      return {
        isCorrect: !strict,
        category: 'accent',
        shortNote: `tilde missed — you typed ${u}`,
      };
    }
  }

  const dist = levenshtein(strip(u), strip(target));
  if (dist <= typoAllowance(target)) {
    return { isCorrect: !strict, category: 'typo', shortNote: `close — you typed ${u}` };
  }

  return { isCorrect: false, category: 'wrong', shortNote: '' };
}
