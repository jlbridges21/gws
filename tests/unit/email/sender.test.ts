import { beforeEach, describe, expect, it, vi } from 'vitest';
import { processJob, MSG, backoffMs, type SenderStore, type Snapshot } from '@/lib/email/sender';
import type { BusinessInfo } from '@/lib/email/business';
import type { ComposedEmail, EmailJob } from '@/lib/email/compose';
import { ComposeError } from '@/lib/email/compose';
import type { EmailProvider } from '@/lib/email/provider';
import { classifyProviderError } from '@/lib/email/provider';

const info: BusinessInfo = {
  name: 'Garrett Webb Solutions', phone: '662.584.6019', phoneDigits: '6625846019', email: 'info@example.com', website: 'https://example.com', reviewUrl: 'https://g.page/r/test/review',
  timezone: 'America/Chicago', senderName: 'Garrett Webb Solutions', senderEmail: 'notifications@example.com', defaultReplyTo: null, mailingAddress: null, sendingEnabled: true,
};

const job = (over: Partial<EmailJob> = {}): EmailJob => ({
  id: '11111111-1111-1111-1111-111111111111', kind: 'automation', idempotency_key: 'k', status: 'processing', category: 'transactional', to_email: 'Customer@Example.com', to_name: null,
  scheduled_for: new Date().toISOString(), attempts: 1, max_attempts: 5, locked_until: null, first_attempt_at: null, last_error: null, status_reason: null,
  template_version_id: null, context: {}, contact_id: 'c1', opportunity_id: null, submission_id: null, enrollment_id: 'e1', automation_id: 'a1', step_index: 0, form_key: null,
  provider_message_id: null, sent_at: null, delivered_at: null, created_at: '', updated_at: '', created_by: null, ...over,
} as EmailJob);

function makeStore(over: Partial<{ enrollment: string | null; contact: { archived: boolean; anonymized: boolean } | null; scopes: string[]; team: string[]; info: Partial<BusinessInfo>; composeError: string }> = {}) {
  const finished: { status: string; providerId: string | null; error: string | null; retryAt: Date | null }[] = [];
  const snapshots = new Map<string, Snapshot>();
  let composeCalls = 0;
  const store: SenderStore = {
    business: async () => ({ ...info, ...over.info }),
    enrollmentStatus: async () => ('enrollment' in over ? over.enrollment! : 'active'),
    contactState: async () => ('contact' in over ? over.contact! : { archived: false, anonymized: false }),
    suppressionScopes: async () => over.scopes ?? [],
    isTeamEmail: async (e) => (over.team ?? []).includes(e.toLowerCase()),
    findSnapshot: async (id) => snapshots.get(id) ?? null,
    saveSnapshot: async (j, c: ComposedEmail) => {
      const s: Snapshot = { from_name: c.fromName, from_email: c.fromEmail, to_email: c.to, reply_to: c.replyTo, subject: c.subject, html: c.html, text_body: c.text, headers: c.headers };
      if (!snapshots.has(j.id)) snapshots.set(j.id, s);
      return snapshots.get(j.id)!;
    },
    compose: async (j, i) => {
      composeCalls++;
      if (over.composeError) throw new ComposeError(over.composeError);
      return { fromName: i.senderName, fromEmail: i.senderEmail!, to: j.to_email, replyTo: null, subject: `Subject ${composeCalls}`, preheader: '', html: '<p>hi</p>', text: 'hi', headers: {}, mergeContext: {}, templateVersionId: null };
    },
    finish: async (_id, status, providerId, error, retryAt) => void finished.push({ status, providerId, error, retryAt }),
  };
  return { store, finished, snapshots, composeCalls: () => composeCalls };
}

function provider(result: Awaited<ReturnType<EmailProvider['send']>> = { ok: true, id: 'em_1' }) {
  const send = vi.fn().mockResolvedValue(result);
  return { send, factory: vi.fn(() => ({ send }) as EmailProvider) };
}

describe('processJob', () => {
  let p: ReturnType<typeof provider>;
  beforeEach(() => {
    p = provider();
  });

  it('sends in live mode with idempotency key email-job/<id> and stores the snapshot first', async () => {
    const s = makeStore();
    const r = await processJob(job(), { store: s.store, provider: p.factory, mode: 'live' });
    expect(r.status).toBe('sent');
    expect(p.send).toHaveBeenCalledTimes(1);
    expect(p.send.mock.calls[0][1]).toBe('email-job/11111111-1111-1111-1111-111111111111');
    expect(p.send.mock.calls[0][0].from).toBe('Garrett Webb Solutions <notifications@example.com>');
    expect(s.snapshots.size).toBe(1);
    expect(s.finished[0]).toMatchObject({ status: 'sent', providerId: 'em_1' });
  });

  it('never sends canceled enrollments / archived contacts', async () => {
    for (const over of [{ enrollment: 'canceled' }, { enrollment: null }, { contact: { archived: true, anonymized: false } }, { contact: null }]) {
      const s = makeStore(over);
      const r = await processJob(job(), { store: s.store, provider: p.factory, mode: 'live' });
      expect(r.status).toBe('canceled');
      expect(s.snapshots.size).toBe(0);
    }
    expect(p.send).not.toHaveBeenCalled();
    expect(p.factory).not.toHaveBeenCalled();
  });

  it('does not send to suppressed recipients', async () => {
    const all = makeStore({ scopes: ['all'] });
    expect((await processJob(job(), { store: all.store, provider: p.factory, mode: 'live' })).reason).toBe(MSG.suppressedAll);
    const promo = makeStore({ scopes: ['promotional'] });
    expect((await processJob(job({ category: 'promotional' }), { store: promo.store, provider: p.factory, mode: 'live' })).status).toBe('suppressed');
    expect(p.send).not.toHaveBeenCalled();
    // promotional-only suppression still allows transactional email
    const r = await processJob(job(), { store: makeStore({ scopes: ['promotional'] }).store, provider: p.factory, mode: 'live' });
    expect(r.status).toBe('sent');
  });

  it('log mode never calls the provider but stores the snapshot', async () => {
    const s = makeStore({ team: ['customer@example.com'] });
    const r = await processJob(job(), { store: s.store, provider: p.factory, mode: 'log' });
    expect(r).toMatchObject({ status: 'suppressed', reason: MSG.log });
    expect(s.snapshots.size).toBe(1);
    expect(p.factory).not.toHaveBeenCalled();
  });

  it('sandbox mode only delivers to team members / allowlist', async () => {
    const s = makeStore();
    expect((await processJob(job(), { store: s.store, provider: p.factory, mode: 'sandbox' })).reason).toBe(MSG.sandbox);
    expect(p.factory).not.toHaveBeenCalled();
    const team = makeStore({ team: ['customer@example.com'] });
    expect((await processJob(job(), { store: team.store, provider: p.factory, mode: 'sandbox' })).status).toBe('sent');
    const allow = makeStore();
    expect((await processJob(job(), { store: allow.store, provider: p.factory, mode: 'sandbox', sandboxAllowlist: ['CUSTOMER@example.com'] })).status).toBe('sent');
  });

  it('respects the master switch and requires a sender', async () => {
    expect((await processJob(job(), { store: makeStore({ info: { sendingEnabled: false } }).store, provider: p.factory, mode: 'live' })).reason).toBe(MSG.disabled);
    expect((await processJob(job(), { store: makeStore({ info: { senderEmail: null } }).store, provider: p.factory, mode: 'live' })).reason).toBe(MSG.noSender);
    expect(p.send).not.toHaveBeenCalled();
  });

  it('retries retryable errors with backoff, reusing the snapshot (never re-rendering)', async () => {
    const s = makeStore();
    const fail = provider({ ok: false, retryable: true, error: 'internal_server_error (500)' });
    const now = new Date('2026-12-08T00:00:00Z');
    const r1 = await processJob(job({ attempts: 1 }), { store: s.store, provider: fail.factory, mode: 'live', now: () => now });
    expect(r1.status).toBe('retry');
    expect(s.finished[0].retryAt!.getTime() - now.getTime()).toBe(60_000);
    const ok = provider();
    await processJob(job({ attempts: 2 }), { store: s.store, provider: ok.factory, mode: 'live' });
    expect(s.composeCalls()).toBe(1);
    expect(ok.send.mock.calls[0][0].subject).toBe(fail.send.mock.calls[0][0].subject);
    expect(ok.send.mock.calls[0][1]).toBe(fail.send.mock.calls[0][1]);
  });

  it('marks validation errors failed and compose problems failed', async () => {
    const bad = provider({ ok: false, retryable: false, error: 'validation_error (422): bad' });
    expect((await processJob(job(), { store: makeStore().store, provider: bad.factory, mode: 'live' })).status).toBe('failed');
    expect((await processJob(job(), { store: makeStore({ composeError: 'Template gone' }).store, provider: p.factory, mode: 'live' })).reason).toBe('Template gone');
  });

  it('backoff schedule and error classification', () => {
    expect([1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([60_000, 300_000, 1_800_000, 7_200_000, 21_600_000, 21_600_000]);
    expect(classifyProviderError({ name: 'rate_limit_exceeded', statusCode: 429 }).retryable).toBe(true);
    expect(classifyProviderError({ name: 'application_error', statusCode: null }).retryable).toBe(true);
    expect(classifyProviderError({ name: 'internal_server_error', statusCode: 500 }).retryable).toBe(true);
    expect(classifyProviderError({ name: 'validation_error', statusCode: 422, message: 'bad to: a@b.com' })).toEqual({ retryable: false, error: 'validation_error (422): bad to: [address]' });
  });
});
