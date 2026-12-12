import { describe, expect, it } from 'vitest';
import { eqIgnoreCase } from '@/lib/utils';

describe('eqIgnoreCase', () => {
  it('returns true for strings that differ only in case', () => {
    expect(eqIgnoreCase('Hello', 'hello')).toBe(true);
    expect(eqIgnoreCase('WORLD', 'world')).toBe(true);
    expect(eqIgnoreCase('MiXeD', 'mixed')).toBe(true);
  });

  it('returns false for genuinely different strings', () => {
    expect(eqIgnoreCase('a', 'b')).toBe(false);
  });

  it('returns false when either argument is null', () => {
    expect(eqIgnoreCase(null, 'x')).toBe(false);
    expect(eqIgnoreCase('x', null)).toBe(false);
  });

  it('returns false when either argument is undefined', () => {
    expect(eqIgnoreCase(undefined, 'x')).toBe(false);
    expect(eqIgnoreCase('x', undefined)).toBe(false);
  });

  it('returns false when both arguments are null', () => {
    expect(eqIgnoreCase(null, null)).toBe(false);
  });

  it('returns false for empty strings (falsy)', () => {
    expect(eqIgnoreCase('', '')).toBe(false);
    expect(eqIgnoreCase('', 'x')).toBe(false);
  });
});
