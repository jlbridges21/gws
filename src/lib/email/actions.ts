'use server';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fail, ok, type ActionResult } from '@/lib/action-result';
import { emailMode } from '@/lib/env';
import { loadBusinessInfo } from './business';
import { buildMergeValues, composeEmail, ComposeError, sampleMergeValues, type EmailContent } from './compose';
import type { MergeContextKind } from './merge-fields';
import { asDoc } from './template';
import { enqueueInlineEmail } from './system-impl';

export type PreviewResult = {
  fromName: string;
  fromEmail: string;
  to: string;
  replyTo: string | null;
  subject: string;
  preheader: string;
  html: string;
  sample: boolean;
  contactName?: string | null;
};

const MERGE_KINDS = new Set<MergeContextKind>(['automation_form', 'automation', 'internal_notification', 'system']);

function cleanContent(c: EmailContent): EmailContent {
  return {
    subject: String(c.subject ?? '').slice(0, 300),
    preheader: c.preheader ? String(c.preheader).slice(0, 300) : null,
    doc: asDoc(c.doc),
    senderName: c.senderName ? String(c.senderName).slice(0, 100) : null,
    replyTo: c.replyTo ? String(c.replyTo).slice(0, 200) : null,
    replyToCustomer: !!c.replyToCustomer,
    category: c.category === 'promotional' ? 'promotional' : 'transactional',
  };
}

/** Render a preview through the exact same pipeline used for sending (sample data or a real contact). */
export async function previewEmailAction(input: { content: EmailContent; mergeKind: MergeContextKind; contactId?: string | null; to?: string | null }): Promise<ActionResult<PreviewResult>> {
  await assertMember();
  if (!MERGE_KINDS.has(input.mergeKind)) return fail('Unknown email type.');
  const db = await createClient();
  const info = await loadBusinessInfo(db);
  const content = cleanContent(input.content);
  let values: Record<string, string>;
  let to = input.to?.trim() || 'jordan@example.com';
  let contactName: string | null = null;
  if (input.contactId) {
    const { data: c } = await db.from('contacts').select('id, full_name, email').eq('id', input.contactId).maybeSingle();
    if (!c) return fail('That contact could not be found.');
    const [{ data: opp }, { data: sub }] = await Promise.all([
      db.from('opportunities').select('id').eq('contact_id', c.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      db.from('form_submissions').select('id').eq('contact_id', c.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    values = await buildMergeValues(db, { contactId: c.id, opportunityId: opp?.id ?? null, submissionId: sub?.id ?? null }, info, input.mergeKind);
    if (input.mergeKind !== 'internal_notification') to = c.email ?? '(no email address)';
    contactName = c.full_name;
  } else {
    values = sampleMergeValues(info, input.mergeKind);
  }
  try {
    const e = composeEmail({ content, values, info, to, kind: input.mergeKind, sample: true });
    return ok({ fromName: e.fromName, fromEmail: info.senderEmail ?? '(sender email not set)', to, replyTo: e.replyTo, subject: e.subject, preheader: e.preheader, html: e.html, sample: !input.contactId, contactName });
  } catch (err) {
    if (!(err instanceof ComposeError)) console.error('[email] preview failed:', err instanceof Error ? err.message.slice(0, 300) : 'unknown');
    return fail(err instanceof ComposeError ? err.message : 'The preview couldn’t be rendered.');
  }
}

export type ContactHit = { id: string; name: string; email: string | null };

export async function searchContactsAction(q: string): Promise<ContactHit[]> {
  await assertMember();
  const db = await createClient();
  const term = q.trim().replace(/[%_,()]/g, ' ').slice(0, 80);
  let query = db.from('contacts').select('id, full_name, first_name, last_name, email').is('anonymized_at', null).order('last_activity_at', { ascending: false }).limit(10);
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone_normalized.ilike.%${term.replace(/\D/g, '') || term}%`);
  const { data } = await query;
  return (data ?? []).map((c) => ({ id: c.id, name: c.full_name || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || 'Unnamed contact', email: c.email }));
}

export type TestSendResult = { jobId: string; status: string; reason: string | null; to: string };

/** Send a test (always transactional, "[Test] " subject) to an active team member, via the queue. */
export async function sendTestEmailAction(input: { content: EmailContent; mergeKind: MergeContextKind; memberId: string; formKey?: string | null }): Promise<ActionResult<TestSendResult>> {
  const member = await assertMember();
  if (!MERGE_KINDS.has(input.mergeKind)) return fail('Unknown email type.');
  const db = await createClient();
  const { data: to } = await db.from('team_members').select('id, email, full_name').eq('id', input.memberId).eq('status', 'active').maybeSingle();
  if (!to) return fail('Test emails can only be sent to active team members.');
  const content = cleanContent(input.content);
  if (!content.subject.trim()) return fail('Add a subject before sending a test.');
  try {
    const r = await enqueueInlineEmail({
      to: to.email,
      toName: to.full_name,
      kind: 'test',
      createdBy: member.id,
      formKey: input.formKey ?? null,
      context: { mergeKind: input.mergeKind, values: 'sample', content: { ...content, subject: `[Test] ${content.subject}` } },
    });
    return ok({ ...r, to: to.email });
  } catch {
    return fail('The test email couldn’t be queued. Please try again.');
  }
}

export type SnapshotView = {
  job: {
    id: string;
    status: string;
    kind: string;
    category: string;
    statusReason: string | null;
    lastError: string | null;
    providerMessageId: string | null;
    scheduledFor: string;
    sentAt: string | null;
    deliveredAt: string | null;
    toEmail: string;
  };
  message: {
    fromName: string;
    fromEmail: string;
    toEmail: string;
    replyTo: string | null;
    subject: string;
    preheader: string | null;
    html: string;
    createdAt: string;
    templateVersion: { version: number; templateName: string } | null;
  } | null;
  deliveryMode: 'live' | 'sandbox' | 'log';
};

/** Load the immutable snapshot (exact content submitted to the provider) for a job. */
export async function getSentEmailAction(jobId: string): Promise<ActionResult<SnapshotView>> {
  await assertMember();
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return fail('Email not found.');
  const db = await createClient();
  const [{ data: job }, { data: msg }] = await Promise.all([
    db.from('email_jobs').select('id, status, kind, category, status_reason, last_error, provider_message_id, scheduled_for, sent_at, delivered_at, to_email').eq('id', jobId).maybeSingle(),
    db.from('email_messages').select('from_name, from_email, to_email, reply_to, subject, preheader, html, created_at, template_version_id').eq('job_id', jobId).maybeSingle(),
  ]);
  if (!job) return fail('Email not found.');
  let templateVersion: { version: number; templateName: string } | null = null;
  if (msg?.template_version_id) {
    const { data: tv } = await db.from('email_template_versions').select('version, template_id').eq('id', msg.template_version_id).maybeSingle();
    if (tv) {
      const { data: t } = await db.from('email_templates').select('name').eq('id', tv.template_id).maybeSingle();
      templateVersion = { version: tv.version, templateName: t?.name ?? 'Template' };
    }
  }
  return ok({
    job: {
      id: job.id,
      status: job.status,
      kind: job.kind,
      category: job.category,
      statusReason: job.status_reason,
      lastError: job.last_error,
      providerMessageId: job.provider_message_id,
      scheduledFor: job.scheduled_for,
      sentAt: job.sent_at,
      deliveredAt: job.delivered_at,
      toEmail: job.to_email,
    },
    message: msg
      ? { fromName: msg.from_name, fromEmail: msg.from_email, toEmail: msg.to_email, replyTo: msg.reply_to, subject: msg.subject, preheader: msg.preheader, html: msg.html, createdAt: msg.created_at, templateVersion }
      : null,
    deliveryMode: emailMode(),
  });
}
