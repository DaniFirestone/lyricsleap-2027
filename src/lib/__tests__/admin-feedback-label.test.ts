import { describe, expect, it } from 'vitest';
import { badgeLabel } from '@/lib/admin-feedback-label';

describe('badgeLabel', () => {
  it('shows nothing when there is no new feedback', () => {
    expect(badgeLabel(0)).toBeNull();
    expect(badgeLabel(-1)).toBeNull();
    expect(badgeLabel(Number.NaN)).toBeNull();
  });

  it('shows the count up to 99', () => {
    expect(badgeLabel(1)).toBe('1');
    expect(badgeLabel(99)).toBe('99');
  });

  it('caps at 99+', () => {
    expect(badgeLabel(100)).toBe('99+');
  });
});
