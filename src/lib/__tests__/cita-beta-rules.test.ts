import { describe, expect, it } from 'vitest';
import { accountRequestMessage, betaDocId, checkAccountRequest, parseBetaEmails } from '@/lib/cita-beta-rules';

describe('palabra cita beta rules', () => {
  it('reads the beta list, including * for everyone', () => {
    expect(parseBetaEmails(undefined)).toEqual([]);
    expect(parseBetaEmails(' A@x.com, nope ,*,b@y.org ')).toEqual(['a@x.com', '*', 'b@y.org']);
  });

  it('checks an account request', () => {
    expect(checkAccountRequest(null)).toMatchObject({ ok: false });
    expect(checkAccountRequest({ email: 'not an email' })).toMatchObject({ ok: false });
    expect(checkAccountRequest({ email: ' Ana@Example.COM ', name: ' Ana ', note: '' })).toEqual({
      ok: true,
      value: { email: 'ana@example.com', name: 'Ana', note: '' },
    });
    expect(checkAccountRequest({ email: 'a@b.co', note: 'x'.repeat(1001) })).toMatchObject({ ok: false });
    expect(checkAccountRequest({ email: 'a@b.co', name: 'n'.repeat(300) })).toMatchObject({ ok: true, value: { name: 'n'.repeat(100) } });
  });

  it('builds the message and doc id', () => {
    expect(accountRequestMessage('')).toBe('Asked for a palabra cita account.');
    expect(accountRequestMessage('hola')).toBe('Asked for a palabra cita account.\n\nhola');
    expect(betaDocId(' Ana@Example.com')).toBe('ana%40example.com');
  });
});
