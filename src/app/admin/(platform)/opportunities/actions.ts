'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { logActivity } from '@/lib/activity';
import { type ActionResult, fail, friendlyDbError, ok } from '@/lib/action-result';
import { fieldErrors, newContactInlineSchema, opportunityInputSchema } from '@/lib/crm/schemas';
import { formatMoney } from '@/lib/format';
import { normalizePhone } from '@/lib/phone';

const id = z.uuid();

function revalidateOpp(oppId?: string, contactId?: string | null) {
  revalidatePath('/admin/opportunities');
  if (oppId) revalidatePath(`/admin/opportunities/${oppId}`);
  if (contactId) revalidatePath(`/admin/contacts/${contactId}`);
  revalidatePath('/admin');
}

export type ContactPick = { id: string; full_name: string | null; email: string | null; phone: string | null };

export async function searchContactsForPicker(q: string): Promise<ActionResult<ContactPick[]>> {
  await assertMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('crm_contacts_page', { p: { q: q.slice(0, 100), sort: 'activity', limit: 8, offset: 0 } });
  if (error) return fail(friendlyDbError(error));
  const rows = ((data as unknown as { rows: ContactPick[] })?.rows ?? []).map((r) => ({ id: r.id, full_name: r.full_name, email: r.email, phone: r.phone }));
  return ok(rows);
}

async function memberLabel(supabase: Awaited<ReturnType<typeof createClient>>, memberId: string | null) {
  if (!memberId) return 'Unassigned';
  const { data } = await supabase.from('team_members').select('full_name, email').eq('id', memberId).maybeSingle();
  return data?.full_name || data?.email || 'a team member';
}

const createSchema = opportunityInputSchema.extend({
  contact_id: z.union([z.uuid(), z.literal(''), z.null()]).optional(),
  new_contact: newContactInlineSchema.nullable().optional(),
});

export async function createOpportunity(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) return fail('Please fix the highlighted fields.', fieldErrors(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();

  let contactId = v.contact_id || null;
  if (!contactId) {
    const nc = v.new_contact;
    if (!nc || !(nc.first_name || nc.last_name || nc.email || nc.phone)) return fail('Choose a contact or add a new one.', { contact: 'Choose a contact or add a new one' });
    const full = [nc.first_name, nc.last_name].filter(Boolean).join(' ') || null;
    const { data: c, error: cErr } = await supabase
      .from('contacts')
      .insert({
        first_name: nc.first_name,
        last_name: nc.last_name,
        full_name: full,
        email: nc.email,
        email_normalized: nc.email?.toLowerCase() ?? null,
        phone: nc.phone,
        phone_normalized: normalizePhone(nc.phone),
        source: v.source ?? 'Added manually',
        assigned_to: v.assigned_to,
      })
      .select('id')
      .single();
    if (cErr || !c) return fail(friendlyDbError(cErr));
    contactId = c.id;
    await logActivity(supabase, { type: 'contact.created', summary: 'Contact added manually', entityType: 'contact', entityId: c.id, contactId: c.id, actorId: member.id });
  }

  const { data: top } = await supabase.from('opportunities').select('position').eq('stage_id', v.stage_id).is('archived_at', null).order('position').limit(1).maybeSingle();
  const position = top ? Math.min(0, top.position) - 1 : 0;
  const { data, error } = await supabase
    .from('opportunities')
    .insert({ contact_id: contactId, name: v.name, value_cents: v.value, service: v.service, stage_id: v.stage_id, assigned_to: v.assigned_to, source: v.source ?? 'Added manually', position })
    .select('id')
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'opportunity.created', summary: `Opportunity created${v.value ? ` (${formatMoney(v.value)})` : ''}`, entityType: 'opportunity', entityId: data.id, contactId, opportunityId: data.id, actorId: member.id });
  await supabase.from('contacts').update({ last_activity_at: new Date().toISOString() }).eq('id', contactId);
  revalidateOpp(data.id, contactId);
  return ok({ id: data.id }, 'Opportunity added');
}

const updateSchema = z.object({
  name: opportunityInputSchema.shape.name,
  value: opportunityInputSchema.shape.value,
  service: opportunityInputSchema.shape.service,
  assigned_to: opportunityInputSchema.shape.assigned_to,
  source: opportunityInputSchema.shape.source,
  contact_id: z.uuid().nullable().optional(),
});

export async function updateOpportunity(oppId: string, raw: unknown): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(oppId).success) return fail('Opportunity not found.');
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return fail('Please fix the highlighted fields.', fieldErrors(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { data: before } = await supabase.from('opportunities').select('value_cents, assigned_to, contact_id, name').eq('id', oppId).maybeSingle();
  if (!before) return fail('Opportunity not found.');
  const contactId = v.contact_id === undefined ? before.contact_id : v.contact_id;
  const { error } = await supabase
    .from('opportunities')
    .update({ name: v.name, value_cents: v.value, service: v.service, assigned_to: v.assigned_to, source: v.source, contact_id: contactId, last_activity_at: new Date().toISOString() })
    .eq('id', oppId);
  if (error) return fail(friendlyDbError(error));
  if (before.value_cents !== v.value) {
    await logActivity(supabase, {
      type: 'opportunity.value_changed',
      summary: `Value changed from ${formatMoney(before.value_cents)} to ${formatMoney(v.value)}`,
      entityType: 'opportunity',
      entityId: oppId,
      contactId,
      opportunityId: oppId,
      actorId: member.id,
      details: { from: before.value_cents, to: v.value },
    });
  }
  if (before.assigned_to !== v.assigned_to) {
    const label = await memberLabel(supabase, v.assigned_to);
    await logActivity(supabase, {
      type: 'opportunity.assigned',
      summary: v.assigned_to ? `Assigned to ${label}` : 'Unassigned',
      entityType: 'opportunity',
      entityId: oppId,
      contactId,
      opportunityId: oppId,
      actorId: member.id,
      details: { from: before.assigned_to, to: v.assigned_to },
    });
  }
  if (before.contact_id !== contactId) {
    await logActivity(supabase, { type: 'opportunity.contact_changed', summary: 'Linked to a different contact', entityType: 'opportunity', entityId: oppId, contactId, opportunityId: oppId, actorId: member.id, details: { from: before.contact_id, to: contactId } });
  }
  if (before.name !== v.name) {
    await logActivity(supabase, { type: 'opportunity.renamed', summary: `Renamed to "${v.name}"`, entityType: 'opportunity', entityId: oppId, contactId, opportunityId: oppId, actorId: member.id });
  }
  revalidateOpp(oppId, contactId);
  if (before.contact_id && before.contact_id !== contactId) revalidatePath(`/admin/contacts/${before.contact_id}`);
  return ok(undefined, 'Opportunity saved');
}

/** Quick assignment change from the board / list. */
export async function assignOpportunity(oppId: string, memberId: string | null): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(oppId).success || (memberId && !id.safeParse(memberId).success)) return fail('Opportunity not found.');
  const supabase = await createClient();
  const { data: before } = await supabase.from('opportunities').select('assigned_to, contact_id').eq('id', oppId).maybeSingle();
  if (!before) return fail('Opportunity not found.');
  if (before.assigned_to === memberId) return ok();
  const { error } = await supabase.from('opportunities').update({ assigned_to: memberId }).eq('id', oppId);
  if (error) return fail(friendlyDbError(error));
  const label = await memberLabel(supabase, memberId);
  await logActivity(supabase, { type: 'opportunity.assigned', summary: memberId ? `Assigned to ${label}` : 'Unassigned', entityType: 'opportunity', entityId: oppId, contactId: before.contact_id, opportunityId: oppId, actorId: member.id, details: { from: before.assigned_to, to: memberId } });
  revalidateOpp(oppId, before.contact_id);
  return ok(undefined, memberId ? `Assigned to ${label}` : 'Unassigned');
}

export async function moveOpportunity(oppId: string, stageId: string, position: number | null): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(oppId).success || !id.safeParse(stageId).success) return fail('Opportunity not found.');
  if (position !== null && !Number.isFinite(position)) return fail('Invalid position.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('move_opportunity', { p_opportunity_id: oppId, p_stage_id: stageId, p_position: position });
  if (error) return fail(friendlyDbError(error, 'The opportunity couldn’t be moved. Please try again.'));
  revalidateOpp(oppId);
  return ok();
}

/** Renumber a column (used when fractional positions run out of room). */
export async function renumberStage(stageId: string, orderedIds: string[]): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(stageId).success || orderedIds.length > 500 || orderedIds.some((x) => !id.safeParse(x).success)) return fail('Invalid order.');
  const supabase = await createClient();
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase.from('opportunities').update({ position: (i + 1) * 1024 }).eq('id', orderedIds[i]).eq('stage_id', stageId);
    if (error) return fail(friendlyDbError(error));
  }
  revalidatePath('/admin/opportunities');
  return ok();
}

export async function setOpportunityStatus(oppId: string, status: 'open' | 'won' | 'lost', lostReason?: string | null): Promise<ActionResult> {
  await assertMember();
  const parsed = z.object({ id, status: z.enum(['open', 'won', 'lost']), reason: z.string().trim().max(500).nullable().optional() }).safeParse({ id: oppId, status, reason: lostReason ?? null });
  if (!parsed.success) return fail('Invalid status.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_opportunity_status', { p_opportunity_id: oppId, p_status: status, p_lost_reason: parsed.data.reason || null });
  if (error) return fail(friendlyDbError(error));
  const { data } = await supabase.from('opportunities').select('contact_id').eq('id', oppId).maybeSingle();
  revalidateOpp(oppId, data?.contact_id);
  return ok(undefined, status === 'won' ? 'Marked won' : status === 'lost' ? 'Marked lost' : 'Reopened');
}

export async function setOpportunityArchived(oppId: string, archived: boolean): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(oppId).success) return fail('Opportunity not found.');
  const supabase = await createClient();
  const { data: o } = await supabase.from('opportunities').select('contact_id, name').eq('id', oppId).maybeSingle();
  if (!o) return fail('Opportunity not found.');
  const { error } = await supabase.from('opportunities').update({ archived_at: archived ? new Date().toISOString() : null }).eq('id', oppId);
  if (error) return fail(friendlyDbError(error));
  if (archived) {
    // Stop any automation emails that belong to this opportunity.
    const { data: active } = await supabase.from('automation_enrollments').select('id').eq('opportunity_id', oppId).eq('status', 'active').limit(50);
    for (const e of active ?? []) await supabase.rpc('manual_unenroll', { p_enrollment_id: e.id });
  }
  await logActivity(supabase, {
    type: archived ? 'opportunity.archived' : 'opportunity.restored',
    summary: archived ? 'Opportunity archived' : 'Opportunity restored',
    entityType: 'opportunity',
    entityId: oppId,
    contactId: o.contact_id,
    opportunityId: oppId,
    actorId: member.id,
  });
  revalidateOpp(oppId, o.contact_id);
  return ok(undefined, archived ? 'Opportunity archived' : 'Opportunity restored');
}

// ---------------------------------------------------------------------------
// Pipeline stages
// ---------------------------------------------------------------------------
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a color');
const stageName = z.string().trim().min(1, 'Give the stage a name').max(60, 'Keep stage names under 60 characters');

function revalidateStages() {
  revalidatePath('/admin/opportunities');
  revalidatePath('/admin');
}

export async function createStage(input: { name: string; color: string }): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  const parsed = z.object({ name: stageName, color }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { data: last } = await supabase.from('pipeline_stages').select('position').is('archived_at', null).order('position', { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from('pipeline_stages')
    .insert({ name: parsed.data.name, color: parsed.data.color, position: (last?.position ?? 0) + 1 })
    .select('id')
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'pipeline.stage_added', summary: `Added stage "${parsed.data.name}"`, entityType: 'pipeline_stage', entityId: data.id, actorId: member.id });
  revalidateStages();
  return ok({ id: data.id }, 'Stage added');
}

export async function updateStage(stageId: string, input: { name: string; color: string }): Promise<ActionResult> {
  const member = await assertMember();
  const parsed = z.object({ id, name: stageName, color }).safeParse({ id: stageId, ...input });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createClient();
  const { data: before } = await supabase.from('pipeline_stages').select('name, color').eq('id', stageId).maybeSingle();
  if (!before) return fail('Stage not found.');
  if (before.name === parsed.data.name && before.color === parsed.data.color) return ok();
  const { error } = await supabase.from('pipeline_stages').update({ name: parsed.data.name, color: parsed.data.color }).eq('id', stageId);
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, {
    type: 'pipeline.stage_updated',
    summary: before.name !== parsed.data.name ? `Renamed stage "${before.name}" to "${parsed.data.name}"` : `Changed the color of "${parsed.data.name}"`,
    entityType: 'pipeline_stage',
    entityId: stageId,
    actorId: member.id,
  });
  revalidateStages();
  return ok(undefined, 'Stage saved');
}

export async function reorderStages(ids: string[]): Promise<ActionResult> {
  await assertMember();
  if (ids.length === 0 || ids.length > 100 || ids.some((x) => !id.safeParse(x).success)) return fail('Invalid order.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('reorder_stages', { p_stage_ids: ids });
  if (error) return fail(friendlyDbError(error));
  revalidateStages();
  return ok();
}

export async function setInitialStage(stageId: string): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(stageId).success) return fail('Stage not found.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_initial_stage', { p_stage_id: stageId });
  if (error) return fail(friendlyDbError(error));
  revalidateStages();
  return ok(undefined, 'New website inquiries will start in this stage');
}

export async function deleteStage(stageId: string, moveTo: string | null): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(stageId).success || (moveTo && !id.safeParse(moveTo).success)) return fail('Stage not found.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('delete_stage', { p_stage_id: stageId, p_move_to: moveTo as string });
  if (error) return fail(friendlyDbError(error));
  revalidateStages();
  return ok(undefined, 'Stage removed');
}

/** Count of non-archived opportunities in a stage (any status), for the delete dialog. */
export async function countStageOpportunities(stageId: string): Promise<ActionResult<number>> {
  await assertMember();
  if (!id.safeParse(stageId).success) return fail('Stage not found.');
  const supabase = await createClient();
  const { count, error } = await supabase.from('opportunities').select('id', { count: 'exact', head: true }).eq('stage_id', stageId);
  if (error) return fail(friendlyDbError(error));
  return ok(count ?? 0);
}
