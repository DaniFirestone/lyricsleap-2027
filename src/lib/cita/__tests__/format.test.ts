import { describe, expect, it } from 'vitest';
import { agoLabel, answerInSentence, dueLabel, filledSentence, greetingFor, splitAtBlank, untilLabel } from '../format';
import { starter } from './helpers';

const now = new Date('2026-12-14T10:00:00Z').getTime();
const H = 3600_000;

describe('format', () => {
  it('fills and splits at the blank', () => {
    const s = { ...starter('a', 'libro', 1), text: 'El [____] es mío.', answer: 'libro' };
    expect(filledSentence(s)).toBe('El libro es mío.');
    expect(splitAtBlank(s.text)).toEqual(['El ', ' es mío.']);
    expect(splitAtBlank('no blank')).toEqual(['no blank', '']);
  });

  it('capitalizes an answer that opens the sentence', () => {
    const base = starter('a', 'el', 1);
    expect(answerInSentence({ ...base, text: '[____] libro está aquí.', answer: 'el' })).toBe('El');
    expect(answerInSentence({ ...base, text: '¿[____] sabes?', answer: 'lo' })).toBe('Lo');
    expect(answerInSentence({ ...base, text: 'Ya llegó. [____] perro también.', answer: 'el' })).toBe('El');
    expect(answerInSentence({ ...base, text: 'Veo [____] perro.', answer: 'el' })).toBe('el');
    expect(filledSentence({ ...base, text: '[____] libro.', answer: 'el' })).toBe('El libro.');
  });

  it('labels due times', () => {
    expect(dueLabel(new Date(now - H).toISOString(), now)).toBe('due now');
    expect(dueLabel(new Date(now + 5 * H).toISOString(), now)).toBe('due in 5h');
    expect(dueLabel(new Date(now + 26 * H).toISOString(), now)).toBe('due tomorrow');
    expect(dueLabel(new Date(now + 12 * 24 * H).toISOString(), now)).toBe('due in 12 days');
    expect(dueLabel(new Date(now + 95 * 24 * H).toISOString(), now)).toBe('due in 3 months');
  });

  it('labels waits and ages', () => {
    expect(untilLabel(3 * H)).toBe('in 3 hours');
    expect(untilLabel(30 * 60_000)).toBe('in less than an hour');
    expect(untilLabel(25 * H)).toBe('tomorrow');
    expect(agoLabel(new Date(now - 5 * 60_000).toISOString(), now)).toBe('5m ago');
    expect(agoLabel(new Date(now - 30 * H).toISOString(), now)).toBe('yesterday');
    expect(agoLabel(null, now)).toBe('—');
    expect(agoLabel(new Date(now - 10_000).toISOString(), now)).toBe('just now');
  });

  it('greets by time of day', () => {
    expect(greetingFor(new Date(2026, 0, 1, 8))).toBe('buenos días');
    expect(greetingFor(new Date(2026, 0, 1, 15))).toBe('buenas tardes');
    expect(greetingFor(new Date(2026, 0, 1, 21))).toBe('buenas noches');
  });
});
