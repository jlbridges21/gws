import 'server-only';
import type { BusinessInfo } from './business';
import { ComposeError, type ComposedEmail, type EmailJob } from './compose';
import type { EmailProvider } from './provider';

export type Snapshot = {
  from_name: string;
  from_email: string;
  to_email: string;
  reply_to: string | null;
  subject: string;
  html: string;
  text_body: string;
  headers: Record<string, string>;
};

export type FinishStatus = 'sent' | 'retry' | 'failed' | 'suppressed' | 'canceled';

/** Data access used by the sender (Supabase in production, in-memory in unit tests). */
export interface SenderStore {
  business(): Promise<BusinessInfo>;
  enrollmentStatus(enrollmentId: string): Promise<string | null>;
  contactState(contactId: string): Promise<{ archived: boolean; anonymized: boolean } | null>;
  suppressionScopes(email: string): Promise<string[]>;
  isTeamEmail(email: string): Promise<boolean>;
  findSnapshot(jobId: string): Promise<Snapshot | null>;
  /** Insert the immutable snapshot; if one already exists (concurrent worker), return the existing one. */
  saveSnapshot(job: EmailJob, email: ComposedEmail): Promise<Snapshot>;
  compose(job: EmailJob, info: BusinessInfo): Promise<ComposedEmail>;
  finish(jobId: string, status: FinishStatus, providerId: string | null, error: string | null, retryAt: Date | null): Promise<void>;
}

export type SenderDeps = {
  store: SenderStore;
  /** Lazily provided so log/sandbox-suppressed jobs never construct the provider client. */
  provider: () => EmailProvider | null;
  mode: 'live' | 'sandbox' | 'log';
  sandboxAllowlist?: string[];
  now?: () => Date;
};

export type ProcessResult = { jobId: string; status: FinishStatus; reason?: string | null; providerId?: string | null };

export const MSG = {
  disabled: 'Email sending is turned off in Settings',
  noSender: 'Set a verified sender email in Settings → Email',
  log: 'Test environment: email not sent (log mode)',
  sandbox: 'Sandbox mode: only team members and allow-listed addresses receive email',
  suppressedAll: 'This address is on the do-not-email list',
  unsubscribed: 'Recipient unsubscribed from promotional emails',
  enrollment: 'The automation enrollment is no longer active',
  archived: 'Contact archived',
  anonymized: 'Contact’s personal data was removed',
  noProvider: 'Email provider isn’t configured (missing API key)',
} as const;

/** 1m, 5m, 30m, 2h, 6h… based on the attempt number that just failed. */
export function backoffMs(attempt: number) {
  const steps = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000];
  return steps[Math.min(Math.max(attempt, 1), steps.length) - 1];
}

const norm = (e: string) => e.trim().toLowerCase();

/**
 * Process one CLAIMED job (status 'processing'):
 *  1. re-check eligibility right before sending
 *  2. render once and store the immutable snapshot BEFORE calling the provider (retries reuse it)
 *  3. respect delivery mode (log / sandbox / live)
 *  4. send with idempotency key `email-job/<id>` and finish the job
 */
export async function processJob(job: EmailJob, deps: SenderDeps): Promise<ProcessResult> {
  const { store } = deps;
  const now = deps.now ?? (() => new Date());
  const done = async (status: FinishStatus, reason: string | null, providerId: string | null = null, retryAt: Date | null = null): Promise<ProcessResult> => {
    await store.finish(job.id, status, providerId, reason, retryAt);
    return { jobId: job.id, status, reason, providerId };
  };

  try {
    if (job.status !== 'processing') return { jobId: job.id, status: 'canceled', reason: 'Job was not claimed' };

    // 1. Eligibility (re-checked at send time, never trusted from scheduling time)
    if (job.enrollment_id) {
      const st = await store.enrollmentStatus(job.enrollment_id);
      if (st !== 'active') return done('canceled', MSG.enrollment);
    }
    if (job.kind === 'automation' && job.contact_id) {
      const c = await store.contactState(job.contact_id);
      if (!c || c.anonymized) return done('canceled', MSG.anonymized);
      if (c.archived) return done('canceled', MSG.archived);
    }
    const scopes = await store.suppressionScopes(norm(job.to_email));
    if (scopes.includes('all')) return done('suppressed', MSG.suppressedAll);
    if (job.category === 'promotional' && scopes.includes('promotional')) return done('suppressed', MSG.unsubscribed);

    const info = await store.business();
    if (!info.sendingEnabled) return done('suppressed', MSG.disabled);
    if (!info.senderEmail) return done('failed', MSG.noSender);

    // 2. Snapshot (exactly once per job)
    let snap = await store.findSnapshot(job.id);
    if (!snap) {
      let composed: ComposedEmail;
      try {
        composed = await store.compose(job, info);
      } catch (e) {
        if (e instanceof ComposeError) return done('failed', e.message);
        throw e;
      }
      snap = await store.saveSnapshot(job, composed);
    }

    // 3. Delivery mode
    if (deps.mode === 'log') return done('suppressed', MSG.log);
    if (deps.mode === 'sandbox') {
      const allow = (deps.sandboxAllowlist ?? []).map(norm);
      if (!allow.includes(norm(snap.to_email)) && !(await store.isTeamEmail(snap.to_email))) return done('suppressed', MSG.sandbox);
    }
    const provider = deps.provider();
    if (!provider) return done('failed', MSG.noProvider);

    // 4. Send
    const res = await provider.send(
      {
        from: `${snap.from_name} <${snap.from_email}>`,
        to: snap.to_email,
        replyTo: snap.reply_to,
        subject: snap.subject,
        html: snap.html,
        text: snap.text_body,
        headers: snap.headers,
      },
      `email-job/${job.id}`,
    );
    if (res.ok) return done('sent', null, res.id);
    if (res.retryable) return done('retry', res.error, null, new Date(now().getTime() + backoffMs(job.attempts)));
    return done('failed', res.error);
  } catch (e) {
    // Unexpected error (database hiccup etc.): try again later. Log without personal data.
    console.error('[email] job', job.id, 'error:', e instanceof Error ? e.message.slice(0, 300) : 'unknown');
    try {
      return await done('retry', 'Temporary error while preparing the email', null, new Date(now().getTime() + backoffMs(job.attempts)));
    } catch {
      return { jobId: job.id, status: 'retry', reason: 'Temporary error' };
    }
  }
}
