'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/lib/supabase/database.types';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { logActivity } from '@/lib/activity';
import { enqueueInlineEmail } from '@/lib/email/system-impl';
import { systemDoc } from '@/lib/email/render';
import { processJobsNow } from '@/lib/email/queue';
import type { TestSendResult } from '@/lib/email/actions';

const optionalEmail = z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email address.').max(254)]);

const senderSchema = z.object({
  senderName: z.string().trim().min(1, 'Enter a sender name.').max(100).refine((s) => !/[<>"@\r\n]/.test(s), 'Use a plain name without symbols like < > or @.'),
  senderEmail: optionalEmail,
  defaultReplyTo: optionalEmail,
  mailingAddress: z.string().trim().max(300),
});

export async function saveSenderSettingsAction(input: z.input<typeof senderSchema>): Promise<ActionResult> {
  const member = await assertMember();
  const p = senderSchema.safeParse(input);
  if (!p.success) {
    const fe: Record<string, string> = {};
    p.error.issues.forEach((i) => (fe[String(i.path[0])] ??= i.message));
    return fail('Please fix the highlighted fields.', fe);
  }
  const db = await createClient();
  const { error } = await db
    .from('business_settings')
    .update({ sender_name: p.data.senderName, sender_email: p.data.senderEmail || null, default_reply_to: p.data.defaultReplyTo || null, mailing_address: p.data.mailingAddress || null, updated_by: member.id })
    .eq('id', 1);
  if (error) return fail(friendlyDbError(error));
  await logActivity(db, { type: 'settings.email', summary: 'Updated email sender settings', actorId: member.id });
  revalidatePath('/admin/settings/email');
  return ok(undefined, 'Email settings saved.');
}

export async function setSendingEnabledAction(enabled: boolean): Promise<ActionResult> {
  const member = await assertMember();
  const db = await createClient();
  if (enabled) {
    const { data } = await db.from('business_settings').select('sender_email').eq('id', 1).single();
    if (!data?.sender_email) return fail('Set a verified sender email first.');
  }
  const { error } = await db.from('business_settings').update({ email_sending_enabled: enabled, updated_by: member.id }).eq('id', 1);
  if (error) return fail(friendlyDbError(error));
  await logActivity(db, { type: 'settings.email_sending', summary: enabled ? 'Turned email sending on' : 'Turned email sending off', actorId: member.id });
  revalidatePath('/admin/settings/email');
  return ok(undefined, enabled ? 'Email sending is on.' : 'Email sending is off. New emails will be marked “Suppressed”.');
}

export async function sendSettingsTestAction(): Promise<ActionResult<TestSendResult>> {
  const member = await assertMember();
  try {
    const r = await enqueueInlineEmail({
      to: member.email,
      toName: member.fullName,
      kind: 'test',
      createdBy: member.id,
      context: {
        mergeKind: 'system',
        values: 'sample',
        content: {
          subject: '[Test] Email delivery check',
          preheader: 'If you can read this, email delivery works.',
          category: 'transactional',
          doc: systemDoc({ heading: 'Email delivery works', paragraphs: ['This is a test email from the Garrett Webb Solutions platform, sent to check the sender settings.', 'No action is needed.'] }),
        },
      },
    });
    return ok({ ...r, to: member.email });
  } catch {
    return fail('The test email couldn’t be queued.');
  }
}

export async function addSuppressionAction(email: string, scope: 'all' | 'promotional', note: string): Promise<ActionResult> {
  const member = await assertMember();
  const e = z.string().trim().toLowerCase().email().safeParse(email);
  if (!e.success) return fail('Enter a valid email address.', { email: 'Enter a valid email address.' });
  if (scope !== 'all' && scope !== 'promotional') return fail('Choose what to block.');
  const db = await createClient();
  const { data: c } = await db.from('contacts').select('id').eq('email_normalized', e.data).limit(1).maybeSingle();
  const { error } = await db.from('email_suppressions').insert({ email_normalized: e.data, scope, reason: 'manual', note: note.trim().slice(0, 300) || null, contact_id: c?.id ?? null, created_by: member.id });
  if (error) return fail(error.code === '23505' ? 'That address is already on the list for this type of email.' : friendlyDbError(error));
  await logActivity(db, { type: 'email.suppression_added', summary: `Stopped ${scope === 'all' ? 'all' : 'promotional'} emails to an address`, contactId: c?.id ?? null, actorId: member.id });
  revalidatePath('/admin/settings/email');
  return ok(undefined, 'Address added to the do-not-email list.');
}

export async function removeSuppressionAction(id: string): Promise<ActionResult> {
  const member = await assertMember();
  const db = await createClient();
  const { data: s } = await db.from('email_suppressions').select('id, contact_id, scope, reason').eq('id', id).maybeSingle();
  if (!s) return fail('Not found.');
  const { error } = await db.from('email_suppressions').delete().eq('id', id);
  if (error) return fail(friendlyDbError(error));
  await logActivity(db, { type: 'email.suppression_removed', summary: `Removed an address from the do-not-email list (${s.reason})`, contactId: s.contact_id, actorId: member.id });
  revalidatePath('/admin/settings/email');
  return ok(undefined, 'Removed from the list.');
}

/** Retry = a NEW job (new idempotency key) that references the old one. Never resends the same job. */
export async function retryJobAction(jobId: string): Promise<ActionResult<{ jobId: string; status: string }>> {
  const member = await assertMember();
  const db = await createClient();
  const { data: j } = await db.from('email_jobs').select('*').eq('id', jobId).maybeSingle();
  if (!j) return fail('Email not found.');
  if (!['failed', 'unconfirmed'].includes(j.status)) return fail('Only failed or unconfirmed emails can be retried.');
  const { data: existing } = await db.from('email_jobs').select('id').contains('context', { retryOf: j.id }).in('status', ['scheduled', 'processing', 'sent', 'delivered']).limit(1);
  if (existing?.length) return fail('This email has already been retried.');
  const ctx = { ...((j.context ?? {}) as Record<string, unknown>), retryOf: j.id };
  const { data: created, error } = await db
    .from('email_jobs')
    .insert({
      kind: j.kind,
      idempotency_key: `retry:${j.id}:${Date.now()}`,
      category: j.category,
      to_email: j.to_email,
      to_name: j.to_name,
      template_version_id: j.template_version_id,
      context: ctx as Json,
      contact_id: j.contact_id,
      opportunity_id: j.opportunity_id,
      submission_id: j.submission_id,
      automation_id: j.automation_id,
      step_index: j.step_index,
      form_key: j.form_key,
      created_by: member.id,
    })
    .select('id')
    .single();
  if (error || !created) return fail(friendlyDbError(error));
  await logActivity(db, { type: 'email.retried', summary: `Retried an email to ${j.to_email}`, entityType: 'email_job', entityId: created.id, contactId: j.contact_id, opportunityId: j.opportunity_id, actorId: member.id, details: { retryOf: j.id } });
  const [r] = await processJobsNow([created.id]);
  revalidatePath('/admin/settings/email/history');
  return ok({ jobId: created.id, status: r?.status ?? 'scheduled' }, r ? `Retry ${r.status === 'sent' ? 'sent' : r.status}${r.reason ? ` — ${r.reason}` : ''}` : 'Retry scheduled.');
}

export async function cancelJobAction(jobId: string): Promise<ActionResult> {
  const member = await assertMember();
  const db = await createClient();
  const { data, error } = await db
    .from('email_jobs')
    .update({ status: 'canceled', status_reason: `Canceled by ${member.fullName || member.email}` })
    .eq('id', jobId)
    .eq('status', 'scheduled')
    .select('id, to_email, contact_id, opportunity_id')
    .maybeSingle();
  if (error) return fail(friendlyDbError(error));
  if (!data) return fail('This email is no longer scheduled (it may have just been sent).');
  await logActivity(db, { type: 'email.canceled', summary: `Canceled a scheduled email to ${data.to_email}`, entityType: 'email_job', entityId: data.id, contactId: data.contact_id, opportunityId: data.opportunity_id, actorId: member.id });
  revalidatePath('/admin/settings/email/history');
  return ok(undefined, 'Scheduled email canceled.');
}
