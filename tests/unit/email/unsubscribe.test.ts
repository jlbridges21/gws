import { describe, expect, it } from 'vitest';
import { signUnsubscribeToken, tokenMatchesEmail, verifyUnsubscribeToken } from '@/lib/email/unsubscribe';

const SECRET = 'test-secret-0123456789abcdef';
const ID = '3f2b8c1e-9a4d-4e7f-8b1a-2c3d4e5f6a7b';

describe('unsubscribe tokens', () => {
  it('round-trips and contains no plain personal data', () => {
    const t = signUnsubscribeToken(ID, 'Jordan@Example.com', SECRET);
    expect(t).not.toMatch(/jordan|example/i);
    expect(t).not.toContain(ID);
    const p = verifyUnsubscribeToken(t, SECRET);
    expect(p?.contactId).toBe(ID);
    expect(tokenMatchesEmail(p!, 'jordan@example.com', SECRET)).toBe(true);
    expect(tokenMatchesEmail(p!, 'someone@else.com', SECRET)).toBe(false);
  });

  it('rejects tampered tokens and wrong secrets', () => {
    const t = signUnsubscribeToken(ID, 'a@b.co', SECRET);
    const parts = t.split('.');
    const otherId = Buffer.from('00000000000000000000000000000001', 'hex').toString('base64url');
    expect(verifyUnsubscribeToken([parts[0], otherId, parts[2], parts[3]].join('.'), SECRET)).toBeNull();
    expect(verifyUnsubscribeToken([parts[0], parts[1], parts[2], parts[3].slice(0, -1) + (parts[3].endsWith('A') ? 'B' : 'A')].join('.'), SECRET)).toBeNull();
    expect(verifyUnsubscribeToken(t, 'another-secret-0123456789')).toBeNull();
    expect(verifyUnsubscribeToken('garbage', SECRET)).toBeNull();
    expect(verifyUnsubscribeToken('', SECRET)).toBeNull();
  });
});
