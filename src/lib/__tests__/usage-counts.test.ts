import { describe, expect, it } from 'vitest';
import { topUsageRows, toUsageDay, UsageBatchSchema, usageRows } from '@/lib/usage-counts';

describe('UsageBatchSchema', () => {
  it('accepts known events and refuses made-up names, languages and huge counts', () => {
    const ok = (event: object) => UsageBatchSchema.safeParse({ events: [event] }).success;
    expect(ok({ event: 'print', count: 1 })).toBe(true);
    expect(ok({ event: 'song_opened', count: 1, song: 'titi', language: 'Spanish' })).toBe(true);
    expect(ok({ event: 'anything', count: 1 })).toBe(false);
    expect(ok({ event: 'print', count: 1000000 })).toBe(false);
    expect(ok({ event: 'own_text_opened', count: 1, language: 'my secret' })).toBe(false);
  });

  it('drops fields that are not counted, such as a title', () => {
    const parsed = UsageBatchSchema.parse({ events: [{ event: 'own_text_opened', count: 1, title: 'Private' }] });
    expect(parsed.events[0]).toEqual({ event: 'own_text_opened', count: 1 });
  });
});

describe('toUsageDay', () => {
  it('adds up events, songs and languages, and leaves out unknown songs', () => {
    const day = toUsageDay([
      { event: 'song_opened', count: 2, song: 'titi', language: 'Spanish' },
      { event: 'song_opened', count: 1, song: 'draft', language: 'Dutch' },
      { event: 'own_text_opened', count: 1, song: 'titi', language: 'Spanish' },
      { event: 'line_click', count: 5 },
      { event: 'line_click', count: 3, language: 'Korean' },
    ], (slug) => slug === 'titi');
    expect(day).toEqual({
      events: { song_opened: 2, own_text_opened: 1, line_click: 8 },
      songs: { titi: 2 },
      languages: { Spanish: 3 },
    });
  });
});

describe('usage rows', () => {
  const days = Array.from({ length: 28 }, (_, i) => (i === 27 ? { a: 1, b: 9 } : i === 20 ? { a: 10 } : i === 21 ? { a: 4 } : {}) as Record<string, number>);

  it('sums today, 7 days and 28 days', () => {
    expect(usageRows(days, ['a', 'none'])).toEqual([
      { key: 'a', today: 1, week: 5, month: 15 },
      { key: 'none', today: 0, week: 0, month: 0 },
    ]);
  });

  it('lists the most used first', () => {
    expect(topUsageRows(days).map((r) => r.key)).toEqual(['a', 'b']);
  });
});
