import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';
import { loadBusinessInfo, type BusinessInfo } from './business';
import { composeForJob } from './compose';
import type { SenderStore, Snapshot } from './sender';

/** Generated RPC types mark every argument non-null; SQL accepts nulls. */
export const nil = null as unknown as string;

export function supabaseSenderStore(db: SupabaseClient<Database>): SenderStore {
  let info: Promise<BusinessInfo> | null = null;
  let team: Promise<Set<string>> | null = null;
  const snapCols = 'from_name, from_email, to_email, reply_to, subject, html, text_body, headers';
  const find = async (jobId: string) => {
    const { data, error } = await db.from('email_messages').select(snapCols).eq('job_id', jobId).maybeSingle();
    if (error) throw new Error(`snapshot lookup failed: ${error.message}`);
    return (data as Snapshot | null) ?? null;
  };
  return {
    business: () => (info ??= loadBusinessInfo(db)),
    async enrollmentStatus(id) {
      const { data } = await db.from('automation_enrollments').select('status').eq('id', id).maybeSingle();
      return data?.status ?? null;
    },
    async contactState(id) {
      const { data } = await db.from('contacts').select('archived_at, anonymized_at').eq('id', id).maybeSingle();
      return data ? { archived: !!data.archived_at, anonymized: !!data.anonymized_at } : null;
    },
    async suppressionScopes(email) {
      const { data, error } = await db.from('email_suppressions').select('scope').eq('email_normalized', email);
      if (error) throw new Error(`suppression lookup failed: ${error.message}`);
      return (data ?? []).map((r) => r.scope);
    },
    async isTeamEmail(email) {
      team ??= (async () => {
        const { data } = await db.from('team_members').select('email').eq('status', 'active');
        return new Set((data ?? []).map((m) => m.email.trim().toLowerCase()));
      })();
      return (await team).has(email.trim().toLowerCase());
    },
    findSnapshot: find,
    async saveSnapshot(job, c) {
      const { error } = await db.from('email_messages').insert({
        job_id: job.id,
        from_name: c.fromName,
        from_email: c.fromEmail,
        to_email: c.to,
        reply_to: c.replyTo,
        subject: c.subject,
        preheader: c.preheader || null,
        html: c.html,
        text_body: c.text,
        headers: c.headers as Json,
        merge_context: c.mergeContext as Json,
        template_version_id: c.templateVersionId,
      });
      if (error && error.code !== '23505') throw new Error(`snapshot insert failed: ${error.message}`);
      const s = await find(job.id);
      if (!s) throw new Error('snapshot missing after insert');
      return s;
    },
    compose: (job, i) => composeForJob(db, job, i),
    async finish(jobId, status, providerId, err, retryAt) {
      const { error } = await db.rpc('finish_email_job', {
        p_job_id: jobId,
        p_status: status,
        p_provider_id: providerId ?? nil,
        p_error: err ?? nil,
        p_retry_at: retryAt ? retryAt.toISOString() : nil,
      });
      if (error) throw new Error(`finish_email_job failed: ${error.message}`);
    },
  };
}
