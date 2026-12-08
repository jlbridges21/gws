'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { env } from '@/lib/env';
import { logActivity } from '@/lib/activity';
import { mergeKindForTrigger, waitError, type AutomationForm, type StoredStep } from '@/lib/email/automation';
import { checkContent, saveTemplateVersion } from '@/lib/email/templates';
import { asDoc, stableStringify } from '@/lib/email/template';

const uuid = z.string().uuid();

const contentSchema = z.object({
  subject: z.string().max(300),
  preheader: z.string().max(300).nullish(),
  doc: z.unknown(),
  senderName: z.string().max(100).nullish(),
  replyTo: z.string().max(200).nullish(),
  replyToCustomer: z.boolean().optional(),
  category: z.enum(['transactional', 'promotional']),
});

const formSchema = z.object({
  id: uuid,
  name: z.string().trim().min(1, 'Give the automation a name.').max(120),
  triggerType: z.enum(['form_submitted', 'stage_entered', 'manual']),
  triggerFormKey: z.string().max(100).nullable(),
  triggerStageId: uuid.nullable(),
  allowReenrollment: z.boolean(),
  cancelOnStageIds: z.array(uuid).max(50),
  cancelOnWon: z.boolean(),
  cancelOnLost: z.boolean(),
  cancelOnArchived: z.boolean(),
  steps: z
    .array(
      z.discriminatedUnion('type', [
        z.object({ id: z.string().min(1).max(64), type: z.literal('email'), templateId: uuid.nullable(), content: contentSchema }),
        z.object({ id: z.string().min(1).max(64), type: z.literal('wait'), amount: z.number().int(), unit: z.enum(['minutes', 'hours', 'days']) }),
      ]),
    )
    .max(40, 'Automations can have at most 40 steps.'),
});

async function promotionalBlocker(db: Awaited<ReturnType<typeof createClient>>, hasPromotional: boolean): Promise<string | null> {
  if (!hasPromotional) return null;
  const { data } = await db.from('business_settings').select('mailing_address').eq('id', 1).maybeSingle();
  if (!data?.mailing_address?.trim()) return 'Promotional emails need your mailing address. Add it in Settings → Email before turning this on.';
  if (!env().UNSUBSCRIBE_SECRET) return 'Promotional emails need unsubscribe links, which aren’t configured on this server yet (UNSUBSCRIBE_SECRET).';
  return null;
}

async function automationHasPromotional(db: Awaited<ReturnType<typeof createClient>>, automationId: string) {
  const { data: a } = await db.from('automations').select('current_version_id').eq('id', automationId).maybeSingle();
  if (!a?.current_version_id) return false;
  const { data: v } = await db.from('automation_versions').select('steps').eq('id', a.current_version_id).maybeSingle();
  return ((v?.steps ?? []) as StoredStep[]).some((s) => s.type === 'email' && s.category === 'promotional');
}

export async function createAutomationAction(): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  const db = await createClient();
  const { data, error } = await db
    .from('automations')
    .insert({ name: 'New automation', status: 'draft', trigger_type: 'form_submitted', trigger_form_key: null, allow_reenrollment: false, created_by: member.id, updated_by: member.id })
    .select('id')
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  return ok({ id: data.id });
}

export async function duplicateAutomationAction(id: string): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  if (!uuid.safeParse(id).success) return fail('Automation not found.');
  const db = await createClient();
  const { data: a } = await db.from('automations').select('*').eq('id', id).maybeSingle();
  if (!a) return fail('Automation not found.');
  const { data: copy, error } = await db
    .from('automations')
    .insert({
      name: `${a.name} (copy)`.slice(0, 120),
      status: 'draft',
      trigger_type: a.trigger_type,
      trigger_form_key: a.trigger_form_key,
      trigger_stage_id: a.trigger_stage_id,
      allow_reenrollment: a.allow_reenrollment,
      cancel_on_stage_ids: a.cancel_on_stage_ids,
      cancel_on_won: a.cancel_on_won,
      cancel_on_lost: a.cancel_on_lost,
      cancel_on_archived: a.cancel_on_archived,
      created_by: member.id,
      updated_by: member.id,
    })
    .select('id')
    .single();
  if (error || !copy) return fail(friendlyDbError(error));
  if (a.current_version_id) {
    const { data: v } = await db.from('automation_versions').select('steps').eq('id', a.current_version_id).single();
    const steps: StoredStep[] = [];
    let n = 0;
    for (const s of (v?.steps ?? []) as StoredStep[]) {
      if (s.type !== 'email') {
        steps.push(s);
        continue;
      }
      n++;
      // Copies get their own templates so later edits never affect the original.
      const { data: tv } = await db.from('email_template_versions').select('*').eq('id', s.templateVersionId).single();
      if (!tv) continue;
      const { data: t } = await db.from('email_templates').insert({ name: `${a.name} (copy) — Email ${n}`.slice(0, 200), audience: 'customer', category: s.category }).select('id').single();
      if (!t) return fail('Could not copy the emails.');
      const { versionId } = await saveTemplateVersion(db, t.id, { subject: tv.subject, preheader: tv.preheader, doc: tv.body_doc, senderName: tv.sender_name, replyTo: tv.reply_to, replyToCustomer: false, category: s.category }, member.id);
      steps.push({ ...s, templateId: t.id, templateVersionId: versionId });
    }
    const { data: nv, error: ve } = await db.from('automation_versions').insert({ automation_id: copy.id, version: 1, steps: steps as unknown as Json, created_by: member.id }).select('id').single();
    if (ve || !nv) return fail(friendlyDbError(ve));
    await db.from('automations').update({ current_version_id: nv.id }).eq('id', copy.id);
  }
  revalidatePath('/admin/automations');
  return ok({ id: copy.id }, 'Automation duplicated as a draft.');
}

export async function setAutomationStatusAction(id: string, status: 'active' | 'disabled' | 'archived' | 'draft'): Promise<ActionResult> {
  await assertMember();
  if (!uuid.safeParse(id).success) return fail('Automation not found.');
  const db = await createClient();
  if (status === 'active') {
    const blocker = await promotionalBlocker(db, await automationHasPromotional(db, id));
    if (blocker) return fail(blocker);
  }
  const { error } = await db.rpc('set_automation_status', { p_automation_id: id, p_status: status });
  if (error) return fail(friendlyDbError(error));
  revalidatePath('/admin/automations');
  revalidatePath(`/admin/automations/${id}`);
  const msg = { active: 'Automation turned on.', disabled: 'Automation turned off. Unsent emails were canceled.', archived: 'Automation archived.', draft: 'Moved to draft.' }[status];
  return ok(undefined, msg);
}

export async function saveAutomationAction(input: AutomationForm, opts: { cancelExisting?: boolean } = {}): Promise<ActionResult<{ newVersion: boolean }>> {
  const member = await assertMember();
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Please check the form.');
  const f = parsed.data;
  const db = await createClient();
  const { data: a } = await db.from('automations').select('*').eq('id', f.id).maybeSingle();
  if (!a) return fail('Automation not found.');
  if (a.status === 'archived') return fail('Archived automations can’t be edited. Duplicate it instead.');

  // Validation
  if (f.triggerType === 'stage_entered' && !f.triggerStageId) return fail('Choose the stage that starts this automation.');
  const kind = mergeKindForTrigger(f.triggerType);
  const problems: string[] = [];
  let emailN = 0;
  f.steps.forEach((s) => {
    if (s.type === 'wait') {
      const e = waitError(s.amount, s.unit);
      if (e) problems.push(`Wait step: ${e}`);
    } else {
      emailN++;
      checkContent(s.content, kind).forEach((p) => problems.push(`Email ${emailN} — ${p}`));
    }
  });
  if (problems.length) return fail(problems.slice(0, 6).join('\n'));
  if (emailN === 0 && a.status === 'active') return fail('Active automations need at least one email.');
  const hasPromo = f.steps.some((s) => s.type === 'email' && s.content.category === 'promotional');
  if (a.status === 'active') {
    const blocker = await promotionalBlocker(db, hasPromo);
    if (blocker) return fail(blocker);
  }

  try {
    // 1. Emails → new immutable template versions only where content changed
    const stored: StoredStep[] = [];
    let n = 0;
    for (const s of f.steps) {
      if (s.type === 'wait') {
        stored.push({ id: s.id, type: 'wait', amount: s.amount, unit: s.unit });
        continue;
      }
      n++;
      let templateId = s.templateId;
      if (!templateId) {
        const { data: t, error } = await db.from('email_templates').insert({ name: `${f.name} — Email ${n}`.slice(0, 200), audience: 'customer', category: s.content.category }).select('id').single();
        if (error || !t) return fail(friendlyDbError(error));
        templateId = t.id;
      }
      const content = { ...s.content, doc: asDoc(s.content.doc), replyToCustomer: false };
      const { versionId } = await saveTemplateVersion(db, templateId, content, member.id);
      stored.push({ id: s.id, type: 'email', templateId, templateVersionId: versionId, category: s.content.category });
    }

    // 2. New automation version only when steps changed
    let newVersion = false;
    let currentId = a.current_version_id;
    const { data: cur } = currentId ? await db.from('automation_versions').select('steps').eq('id', currentId).maybeSingle() : { data: null };
    if (!cur || stableStringify(cur.steps) !== stableStringify(stored)) {
      if (stored.length > 0 || cur) {
        const { data: max } = await db.from('automation_versions').select('version').eq('automation_id', f.id).order('version', { ascending: false }).limit(1).maybeSingle();
        const { data: v, error } = await db.from('automation_versions').insert({ automation_id: f.id, version: (max?.version ?? 0) + 1, steps: stored as unknown as Json, created_by: member.id }).select('id').single();
        if (error || !v) return fail(error?.code === '23505' ? 'Someone else saved this automation at the same time. Reload and try again.' : friendlyDbError(error));
        currentId = v.id;
        newVersion = true;
      }
    }

    // 3. Settings
    const { error: ue } = await db
      .from('automations')
      .update({
        name: f.name,
        trigger_type: f.triggerType,
        trigger_form_key: f.triggerType === 'form_submitted' ? f.triggerFormKey : null,
        trigger_stage_id: f.triggerType === 'stage_entered' ? f.triggerStageId : null,
        allow_reenrollment: f.allowReenrollment,
        cancel_on_stage_ids: f.cancelOnStageIds,
        cancel_on_won: f.cancelOnWon,
        cancel_on_lost: f.cancelOnLost,
        cancel_on_archived: f.cancelOnArchived,
        current_version_id: currentId,
        updated_by: member.id,
      })
      .eq('id', f.id);
    if (ue) return fail(friendlyDbError(ue));

    // 4. Optional: deliberately cancel people already in progress
    if (opts.cancelExisting) {
      const admin = createAdminClient();
      const { data: active } = await db.from('automation_enrollments').select('id').eq('automation_id', f.id).eq('status', 'active');
      for (const e of active ?? []) {
        await admin.rpc('cancel_enrollment', { p_enrollment_id: e.id, p_reason: 'Canceled when the automation was updated', p_actor_id: member.id });
      }
    }
    await logActivity(db, { type: 'automation.saved', summary: `Saved automation "${f.name}"${newVersion ? ' (new version)' : ''}`, entityType: 'automation', entityId: f.id, actorId: member.id });
    revalidatePath('/admin/automations');
    revalidatePath(`/admin/automations/${f.id}`);
    return ok({ newVersion }, newVersion ? 'Saved. New enrollments will use this version.' : 'Saved.');
  } catch (e) {
    const m = e instanceof Error ? e.message : '';
    return fail(m.startsWith('CONFLICT: ') ? m.slice(10) : 'Could not save the automation. Please try again.');
  }
}

export async function manualEnrollAction(automationId: string, contactId: string): Promise<ActionResult> {
  await assertMember();
  if (!uuid.safeParse(automationId).success || !uuid.safeParse(contactId).success) return fail('Choose a contact.');
  const db = await createClient();
  const { data: opp } = await db.from('opportunities').select('id').eq('contact_id', contactId).eq('status', 'open').is('archived_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
  const { data: enrollmentId, error } = await db.rpc('manual_enroll', { p_automation_id: automationId, p_contact_id: contactId, p_opportunity_id: (opp?.id ?? null) as string });
  if (error) return fail(friendlyDbError(error, 'This contact couldn’t be enrolled.'));
  // Send anything due right away (e.g. a first email with no wait); the cron covers the rest.
  const { data: due } = await db.from('email_jobs').select('id').eq('enrollment_id', enrollmentId).eq('status', 'scheduled').lte('scheduled_for', new Date().toISOString());
  if (due?.length) {
    const { processDueJobsSoon } = await import('@/lib/email/queue');
    await processDueJobsSoon(due.map((d) => d.id));
  }
  revalidatePath(`/admin/automations/${automationId}`);
  return ok(undefined, 'Contact enrolled.');
}

export async function manualUnenrollAction(enrollmentId: string, automationId: string): Promise<ActionResult> {
  await assertMember();
  if (!uuid.safeParse(enrollmentId).success) return fail('Enrollment not found.');
  const db = await createClient();
  const { error } = await db.rpc('manual_unenroll', { p_enrollment_id: enrollmentId });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/admin/automations/${automationId}`);
  return ok(undefined, 'Removed from the automation. Unsent emails were canceled.');
}
