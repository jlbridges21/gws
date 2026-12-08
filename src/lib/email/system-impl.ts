import 'server-only';
import { randomUUID } from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import type { SystemEmailInput, SystemEmailResult } from './system';
import type { InlineJobContext } from './compose';
import { systemDoc } from './render';
import { processJobsNow } from './queue';

const isEmail = (s: string) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(s.trim());

export type InlineEmailResult = { jobId: string; status: string; reason: string | null };

/** Create a job carrying its own content and process it immediately through the normal sender path. */
export async function enqueueInlineEmail(args: {
  to: string;
  toName?: string | null;
  kind: 'invitation' | 'manual' | 'test';
  context: InlineJobContext;
  createdBy?: string | null;
  templateVersionId?: string | null;
  formKey?: string | null;
}): Promise<InlineEmailResult> {
  const db = createAdminClient();
  const { data, error } = await db
    .from('email_jobs')
    .insert({
      kind: args.kind,
      idempotency_key: `${args.kind}:${randomUUID()}`,
      category: 'transactional',
      to_email: args.to.trim(),
      to_name: args.toName ?? null,
      template_version_id: args.templateVersionId ?? null,
      context: args.context as unknown as Json,
      created_by: args.createdBy ?? null,
      form_key: args.formKey ?? null,
    })
    .select('id')
    .single();
  if (error || !data) throw new Error(`Could not queue email: ${error?.message ?? 'unknown'}`);
  const [result] = await processJobsNow([data.id]);
  if (result) return { jobId: data.id, status: result.status, reason: result.reason ?? null };
  const { data: j } = await db.from('email_jobs').select('status, status_reason, last_error').eq('id', data.id).single();
  return { jobId: data.id, status: j?.status ?? 'scheduled', reason: j?.status_reason ?? j?.last_error ?? null };
}

export async function sendSystemEmailImpl(input: SystemEmailInput): Promise<SystemEmailResult> {
  if (!isEmail(input.to)) return { ok: false, error: 'That email address doesn’t look right.' };
  try {
    const r = await enqueueInlineEmail({
      to: input.to,
      kind: input.kind ?? 'manual',
      createdBy: input.createdBy ?? null,
      context: {
        mergeKind: 'system',
        values: 'sample',
        content: {
          subject: input.subject,
          preheader: input.heading ?? null,
          doc: systemDoc({ heading: input.heading, paragraphs: input.paragraphs, button: input.button }),
          category: 'transactional',
        },
      },
    });
    if (r.status === 'sent') return { ok: true, jobId: r.jobId, status: r.status };
    if (r.status === 'retry' || r.status === 'scheduled') return { ok: true, jobId: r.jobId, status: 'scheduled' };
    return { ok: false, error: r.reason ?? `Email ${r.status}` };
  } catch (e) {
    console.error('[email] system email failed:', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
    return { ok: false, error: 'The email couldn’t be queued. Please try again.' };
  }
}
