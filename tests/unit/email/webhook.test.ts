import { describe, expect, it, vi } from 'vitest';
import { Webhook } from 'svix';
import { handleResendWebhook } from '@/lib/email/webhook';

const SECRET = 'whsec_' + Buffer.from('a-very-secret-signing-key-123456').toString('base64');

function signed(body: string, id = 'msg_1') {
  const ts = new Date();
  const sig = new Webhook(SECRET).sign(id, ts, body);
  const h = new Map([['svix-id', id], ['svix-timestamp', String(Math.floor(ts.getTime() / 1000))], ['svix-signature', sig]]);
  return { get: (k: string) => h.get(k) ?? null };
}

const body = JSON.stringify({ type: 'email.delivered', created_at: '2026-12-08T10:00:00.000Z', data: { email_id: 'em_123', to: ['x@example.com'] } });

describe('Resend webhook handler', () => {
  it('applies verified events with the svix id as the event id', async () => {
    const apply = vi.fn().mockResolvedValue('applied');
    const r = await handleResendWebhook(body, signed(body), SECRET, apply);
    expect(r.status).toBe(200);
    expect(apply).toHaveBeenCalledWith(expect.objectContaining({ eventId: 'msg_1', type: 'email.delivered', providerId: 'em_123', occurredAt: '2026-12-08T10:00:00.000Z' }));
  });

  it('rejects a bad signature without processing', async () => {
    const apply = vi.fn();
    const h = signed(body);
    const tampered = body.replace('em_123', 'em_999');
    const r = await handleResendWebhook(tampered, h, SECRET, apply);
    expect(r.status).toBe(401);
    expect(apply).not.toHaveBeenCalled();
  });

  it('rejects missing headers and missing secret', async () => {
    const apply = vi.fn();
    expect((await handleResendWebhook(body, { get: () => null }, SECRET, apply)).status).toBe(400);
    expect((await handleResendWebhook(body, signed(body), undefined, apply)).status).toBe(503);
    expect(apply).not.toHaveBeenCalled();
  });

  it('ignores events we do not track (opens/clicks, domain events)', async () => {
    const apply = vi.fn();
    const b = JSON.stringify({ type: 'email.opened', data: { email_id: 'em_1' } });
    const r = await handleResendWebhook(b, signed(b), SECRET, apply);
    expect(r.status).toBe(200);
    expect(apply).not.toHaveBeenCalled();
  });
});
