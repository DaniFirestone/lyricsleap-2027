import { describe, expect, it } from 'vitest';
import { buildWidgetSummary, dateKey, lastDates } from '@/lib/admin-widget-summary';

// 21:07 on Dec 22 in Los Angeles, already Dec 23 in UTC.
const NOW = Date.parse('2026-12-23T05:07:00Z');
const HOUR = 60 * 60 * 1000;

describe('widget dates', () => {
  it('uses the admin time zone, not UTC', () => {
    expect(dateKey(NOW)).toBe('2026-12-22');
  });

  it('lists consecutive dates across a clock change', () => {
    // US clocks go back on Nov 1 2026.
    expect(lastDates(Date.parse('2026-11-02T20:00:00Z'), 4)).toEqual([
      '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02',
    ]);
  });
});

describe('buildWidgetSummary', () => {
  it('counts feedback per day and only today\'s AI errors', () => {
    const summary = buildWidgetSummary({
      now: NOW,
      newFeedback: 2,
      songsWaiting: 4,
      feedbackTimes: [NOW - HOUR, NOW - 2 * HOUR, NOW - 24 * HOUR, NOW - 60 * 24 * HOUR],
      aiErrorTimes: [NOW - HOUR, NOW - 23 * HOUR],
    });
    expect(summary.newFeedback).toBe(2);
    expect(summary.songsWaiting).toBe(4);
    expect(summary.aiErrorsToday).toBe(1);
    expect(summary.days).toHaveLength(28);
    expect(summary.days.slice(-2)).toEqual([
      { date: '2026-12-21', feedback: 1 },
      { date: '2026-12-22', feedback: 2 },
    ]);
    expect(summary.days.reduce((n, d) => n + d.feedback, 0)).toBe(3);
  });

  it('returns only counts and dates', () => {
    const summary = buildWidgetSummary({ now: NOW, newFeedback: 0, songsWaiting: 0, feedbackTimes: [], aiErrorTimes: [] });
    expect(Object.keys(summary).sort()).toEqual(['aiErrorsToday', 'days', 'newFeedback', 'songsWaiting']);
  });
});
