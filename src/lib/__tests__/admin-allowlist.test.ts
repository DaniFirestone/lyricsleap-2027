import { describe, it, expect } from 'vitest';
import { isAllowedAdmin, parseAdminEmails } from '@/lib/admin-allowlist';

describe('parseAdminEmails', () => {
  it('splits, trims and lowercases', () => {
    expect(parseAdminEmails(' A@Example.com, b@example.com ,,')).toEqual(['a@example.com', 'b@example.com']);
  });
  it('is empty when unset or junk', () => {
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails('')).toEqual([]);
    expect(parseAdminEmails('not-an-email')).toEqual([]);
  });
});

describe('isAllowedAdmin', () => {
  const list = ['admin@example.com'];
  it('admits a verified allowlisted email, case-insensitively', () => {
    expect(isAllowedAdmin({ email: 'Admin@Example.com', email_verified: true }, list)).toBe(true);
  });
  it('rejects unverified, other or missing emails', () => {
    expect(isAllowedAdmin({ email: 'admin@example.com', email_verified: false }, list)).toBe(false);
    expect(isAllowedAdmin({ email: 'admin@example.com' }, list)).toBe(false);
    expect(isAllowedAdmin({ email: 'someone@example.com', email_verified: true }, list)).toBe(false);
    expect(isAllowedAdmin({ email_verified: true }, list)).toBe(false);
    expect(isAllowedAdmin(null, list)).toBe(false);
  });
  it('admits no one when the allowlist is empty', () => {
    expect(isAllowedAdmin({ email: 'admin@example.com', email_verified: true }, [])).toBe(false);
  });
});
