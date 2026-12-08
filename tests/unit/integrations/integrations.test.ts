import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key-for-unit-tests-only';
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test-anon-key-for-unit-tests-only';
  process.env.NEXT_PUBLIC_APP_URL ??= 'https://app.example.com';
});

describe('integration secrets', () => {
  it('encrypts with authenticated encryption and never stores plaintext', async () => {
    const { encryptSecret, decryptSecret } = await import('@/lib/integrations/secrets');
    const c = encryptSecret('re_super_secret_key_123');
    expect(c).not.toContain('super_secret');
    expect(decryptSecret(c)).toBe('re_super_secret_key_123');
    expect(encryptSecret('same')).not.toBe(encryptSecret('same')); // random IV
  });
  it('rejects tampered ciphertext', async () => {
    const { encryptSecret, decryptSecret } = await import('@/lib/integrations/secrets');
    const parts = encryptSecret('value').split('.');
    parts[3] = Buffer.from('tampered').toString('base64');
    expect(decryptSecret(parts.join('.'))).toBeNull();
  });
});

describe('lead alerts', () => {
  it('only allows public https webhook targets', async () => {
    const { isSafeWebhookUrl } = await import('@/lib/integrations/lead-alerts');
    expect(isSafeWebhookUrl('https://hooks.slack.com/services/T/B/x')).toBe(true);
    expect(isSafeWebhookUrl('http://hooks.slack.com/x')).toBe(false);
    expect(isSafeWebhookUrl('https://localhost/x')).toBe(false);
    expect(isSafeWebhookUrl('https://127.0.0.1/x')).toBe(false);
    expect(isSafeWebhookUrl('https://10.0.0.5/x')).toBe(false);
    expect(isSafeWebhookUrl('https://192.168.1.1/x')).toBe(false);
    expect(isSafeWebhookUrl('https://169.254.169.254/latest')).toBe(false);
    expect(isSafeWebhookUrl('javascript:alert(1)')).toBe(false);
  });
  it('builds a concise alert with a link back to the platform', async () => {
    const { leadText } = await import('@/lib/integrations/lead-alerts');
    const t = leadText({ submissionId: 's', name: 'Jane Doe', phone: '662.555.0100', email: 'j@x.co', service: 'Roof Washing', address: null, message: 'x'.repeat(500), formName: 'Quick Quote', sourcePage: '/', opportunityId: 'opp-1', contactId: 'c-1', createdAt: new Date().toISOString() });
    expect(t).toContain('New lead: Jane Doe — Roof Washing');
    expect(t).toContain('https://app.example.com/admin/opportunities/opp-1');
    expect(t.length).toBeLessThan(600);
  });
});
