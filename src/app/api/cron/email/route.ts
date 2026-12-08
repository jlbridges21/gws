import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { bearerMatches } from '@/lib/email/cron-auth';
import { processDueJobs } from '@/lib/email/queue';

/**
 * SCHEDULING (verified against Vercel docs, Dec 2026): Vercel Cron on the Hobby plan may run at most
 * once per day (±59 min precision; more frequent expressions fail deployment). Pro/Enterprise allow
 * once per minute. vercel.json therefore ships a deploy-safe DAILY safety-net run ("0 13 * * *").
 * Emails right after a form submission are sent immediately by kickQueue() (inside after()), but
 * delayed automation steps and retries need a per-minute trigger. Choose ONE:
 *   - Vercel Pro: change the vercel.json schedule to "* * * * *" (Vercel sends the Bearer CRON_SECRET).
 *   - Supabase pg_cron + pg_net (free), run once in the production SQL editor:
 *       select cron.schedule('gws-email-queue', '* * * * *', $$
 *         select net.http_get(
 *           url := 'https://app.garrettwebbsolutions.com/api/cron/email',
 *           headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
 *           timeout_milliseconds := 60000);
 *       $$);
 *     (store the secret first: select vault.create_secret('<CRON_SECRET>', 'cron_secret');)
 *   - cron-job.org (free): GET the URL every minute with header Authorization: Bearer <CRON_SECRET>.
 *
 * Email queue worker. Called by a scheduler with `Authorization: Bearer ${CRON_SECRET}`:
 *  - Vercel Cron (Pro: every minute; Hobby: once a day only — see vercel.json / README notes), or
 *  - an external scheduler such as Supabase pg_cron + pg_net or cron-job.org, every minute.
 * Claims due jobs in batches and processes them within a ~50s budget.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), env().CRON_SECRET)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const summary = await processDueJobs({ budgetMs: 50_000 });
    return NextResponse.json({ ok: true, ...summary });
  } catch (e) {
    console.error('[cron/email] failed:', e instanceof Error ? e.message.slice(0, 300) : 'unknown');
    return NextResponse.json({ ok: false, error: 'Queue run failed' }, { status: 500 });
  }
}

export const GET = handle;
// Some external schedulers can only POST.
export const POST = handle;
