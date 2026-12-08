'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { logActivity } from '@/lib/activity';
import type { EmailContent } from '@/lib/email/compose';
import { checkContent, saveTemplateVersion, versionToContent } from '@/lib/email/templates';
import { enqueueInlineEmail } from '@/lib/email/system-impl';
import type { TestSendResult } from '@/lib/email/actions';

const formKeySchema = z.string().regex(/^[a-z0-9_-]{1,64}$/i);
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const revalidate = (k: string) => {
  revalidatePath('/admin/sites/forms');
  revalidatePath(`/admin/sites/forms/${k}`);
};

async function ensureSettings(db: Awaited<ReturnType<typeof createClient>>, formKey: string) {
  const { data } = await db.from('form_notification_settings').select('form_key, template_id').eq('form_key', formKey).maybeSingle();
  if (data) return data;
  const { data: t } = await db.from('email_templates').select('id').eq('key', 'internal_new_inquiry').maybeSingle();
  if (!t) throw new Error('Default notification template is missing.');
  const { data: created, error } = await db.from('form_notification_settings').insert({ form_key: formKey, enabled: false, template_id: t.id }).select('form_key, template_id').single();
  if (error || !created) throw new Error(error?.message ?? 'Could not set up notifications');
  return created;
}

export async function setNotificationsEnabledAction(formKey: string, enabled: boolean): Promise<ActionResult> {
  const member = await assertMember();
  if (!formKeySchema.safeParse(formKey).success) return fail('Unknown form.');
  const db = await createClient();
  try {
    await ensureSettings(db, formKey);
  } catch {
    return fail('Could not set up notifications for this form.');
  }
  const { error } = await db.from('form_notification_settings').update({ enabled }).eq('form_key', formKey);
  if (error) return fail(friendlyDbError(error));
  await logActivity(db, { type: 'form.notifications', summary: `${enabled ? 'Turned on' : 'Turned off'} team notifications for form “${formKey}”`, actorId: member.id });
  revalidate(formKey);
  return ok(undefined, enabled ? 'Notifications turned on.' : 'Notifications turned off.');
}

export async function addRecipientAction(formKey: string, email: string, name: string): Promise<ActionResult> {
  await assertMember();
  if (!formKeySchema.safeParse(formKey).success) return fail('Unknown form.');
  const e = emailSchema.safeParse(email);
  if (!e.success) return fail(e.error.issues[0].message, { email: e.error.issues[0].message });
  const db = await createClient();
  try {
    await ensureSettings(db, formKey);
  } catch {
    return fail('Could not set up notifications for this form.');
  }
  const { error } = await db.from('form_notification_recipients').insert({ form_key: formKey, email: e.data, name: name.trim().slice(0, 100) || null });
  if (error) return fail(error.code === '23505' ? 'That address already receives these notifications.' : friendlyDbError(error));
  revalidate(formKey);
  return ok(undefined, 'Recipient added.');
}

export async function setRecipientEnabledAction(id: string, formKey: string, enabled: boolean): Promise<ActionResult> {
  await assertMember();
  const db = await createClient();
  const { error } = await db.from('form_notification_recipients').update({ enabled }).eq('id', id);
  if (error) return fail(friendlyDbError(error));
  revalidate(formKey);
  return ok();
}

export async function deleteRecipientAction(id: string, formKey: string): Promise<ActionResult> {
  await assertMember();
  const db = await createClient();
  const { error } = await db.from('form_notification_recipients').delete().eq('id', id);
  if (error) return fail(friendlyDbError(error));
  revalidate(formKey);
  return ok(undefined, 'Recipient removed.');
}

export async function saveNotificationTemplateAction(formKey: string, content: EmailContent): Promise<ActionResult> {
  const member = await assertMember();
  if (!formKeySchema.safeParse(formKey).success) return fail('Unknown form.');
  const c: EmailContent = { ...content, category: 'transactional' };
  const issues = checkContent(c, 'internal_notification');
  if (issues.length) return fail(issues.slice(0, 5).join('\n'));
  const db = await createClient();
  try {
    const s = await ensureSettings(db, formKey);
    const r = await saveTemplateVersion(db, s.template_id, c, member.id);
    if (r.created) await logActivity(db, { type: 'email.template_saved', summary: 'Updated the team notification email', entityType: 'email_template', entityId: s.template_id, actorId: member.id });
    revalidate(formKey);
    return ok(undefined, r.created ? 'Saved. New submissions use this version.' : 'No changes to save.');
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    return fail(m.startsWith('CONFLICT: ') ? m.slice(10) : 'Could not save the email.');
  }
}

/** Sends the SAVED notification email with sample submission data to a team member (via the queue). */
export async function sendTestNotificationAction(formKey: string, memberId: string): Promise<ActionResult<TestSendResult>> {
  const member = await assertMember();
  if (!formKeySchema.safeParse(formKey).success) return fail('Unknown form.');
  const db = await createClient();
  const [{ data: to }, { data: s }] = await Promise.all([
    db.from('team_members').select('email, full_name').eq('id', memberId).eq('status', 'active').maybeSingle(),
    db.from('form_notification_settings').select('template_id').eq('form_key', formKey).maybeSingle(),
  ]);
  if (!to) return fail('Test notifications can only be sent to active team members.');
  if (!s) return fail('Set up notifications for this form first.');
  const { data: t } = await db.from('email_templates').select('current_version_id').eq('id', s.template_id).single();
  const { data: v } = t?.current_version_id ? await db.from('email_template_versions').select('*').eq('id', t.current_version_id).single() : { data: null };
  if (!v) return fail('The notification email hasn’t been written yet.');
  const content = versionToContent(v, 'transactional');
  try {
    const r = await enqueueInlineEmail({
      to: to.email,
      toName: to.full_name,
      kind: 'test',
      createdBy: member.id,
      formKey,
      templateVersionId: v.id,
      context: { mergeKind: 'internal_notification', values: 'sample', content: { ...content, subject: `[Test] ${content.subject}` } },
    });
    return ok({ ...r, to: to.email });
  } catch {
    return fail('The test couldn’t be queued. Please try again.');
  }
}
