import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { emailMode, env } from '@/lib/env';
import { resendProvider } from './provider';
import { getSecret } from '@/lib/integrations/secrets';
import { processJob, type ProcessResult, type SenderDeps } from './sender';
import { supabaseSenderStore } from './store';
import type { EmailJob } from './compose';

const LEASE_SECONDS = 120;

export function defaultSenderDeps(db = createAdminClient(), resendKey?: string): SenderDeps {
  const e = env();
  return {
    store: supabaseSenderStore(db),
    mode: emailMode(),
    sandboxAllowlist: (e.EMAIL_SANDBOX_ALLOWLIST ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    provider: () => {
      const k = resendKey ?? e.RESEND_API_KEY;
      return k ? resendProvider(k) : null;
    },
  };
}

export type QueueRunSummary = { processed: number; byStatus: Record<string, number>; stoppedForTime: boolean };

/** Claim and process due jobs in batches until the queue is empty or the time budget is used up. */
export async function processDueJobs(opts: { budgetMs?: number; batchSize?: number } = {}): Promise<QueueRunSummary> {
  const budget = opts.budgetMs ?? 50_000;
  const started = Date.now();
  const db = createAdminClient();
  const deps = defaultSenderDeps(db, await getSecret('RESEND_API_KEY'));
  const summary: QueueRunSummary = { processed: 0, byStatus: {}, stoppedForTime: false };
  while (true) {
    // Leave enough time to finish a claimed batch inside the lease.
    if (Date.now() - started > budget - 10_000) {
      summary.stoppedForTime = true;
      break;
    }
    const { data, error } = await db.rpc('claim_email_jobs', { p_limit: opts.batchSize ?? 10, p_lease_seconds: LEASE_SECONDS });
    if (error) throw new Error(`claim_email_jobs failed: ${error.message}`);
    const jobs = (data ?? []) as EmailJob[];
    if (jobs.length === 0) break;
    const results = await runLimited(jobs, 4, (j) => processJob(j, deps));
    for (const r of results) {
      summary.processed++;
      summary.byStatus[r.status] = (summary.byStatus[r.status] ?? 0) + 1;
    }
  }
  return summary;
}

/** Claim specific jobs (if due & scheduled) and process them right away. */
export async function processJobsNow(jobIds: string[]): Promise<ProcessResult[]> {
  const db = createAdminClient();
  const deps = defaultSenderDeps(db, await getSecret('RESEND_API_KEY'));
  const out: ProcessResult[] = [];
  for (const id of jobIds) {
    const { data, error } = await db.rpc('claim_email_job', { p_job_id: id, p_lease_seconds: LEASE_SECONDS });
    if (error) throw new Error(`claim_email_job failed: ${error.message}`);
    const job = (data as EmailJob[] | null)?.[0];
    if (job) out.push(await processJob(job, deps));
  }
  return out;
}

/**
 * Called (inside `after()`) right after a website form submission so notifications and
 * immediate automation emails go out without waiting for the cron. Never throws — the
 * cron worker is the durable fallback.
 */
export async function kickQueue(submissionId?: string): Promise<void> {
  try {
    if (!submissionId) {
      await processDueJobs({ budgetMs: 20_000 });
      return;
    }
    const db = createAdminClient();
    const { data } = await db
      .from('email_jobs')
      .select('id')
      .eq('submission_id', submissionId)
      .eq('status', 'scheduled')
      .lte('scheduled_for', new Date().toISOString())
      .order('created_at')
      .limit(50);
    await processJobsNow((data ?? []).map((r) => r.id));
  } catch (e) {
    console.error('[email] kickQueue failed (cron will retry):', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
  }
}

/** Process the given jobs now, or any due jobs; errors are swallowed (cron fallback). */
export async function processDueJobsSoon(jobIds?: string[]): Promise<void> {
  try {
    if (jobIds?.length) await processJobsNow(jobIds);
    else await processDueJobs({ budgetMs: 20_000 });
  } catch (e) {
    console.error('[email] processDueJobsSoon failed:', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
  }
}

async function runLimited<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}
