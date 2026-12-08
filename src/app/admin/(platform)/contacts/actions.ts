'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logActivity } from '@/lib/activity';
import { type ActionResult, fail, friendlyDbError, ok } from '@/lib/action-result';
import { contactColumns, contactInputSchema, fieldErrors } from '@/lib/crm/schemas';
import { normalizePhone } from '@/lib/phone';
import { submissionFiles } from '@/lib/crm/submissions';

const id = z.uuid();

function revalidateContact(contactId?: string) {
  revalidatePath('/admin/contacts');
  if (contactId) revalidatePath(`/admin/contacts/${contactId}`);
  revalidatePath('/admin');
}

export type DuplicateCandidate = { id: string; full_name: string | null; email: string | null; phone: string | null; archived_at: string | null; matchedOn: ('email' | 'phone')[] };

/** Likely duplicates by normalised email / phone (used before creating or editing a contact). */
export async function findDuplicateContacts(input: { email?: string | null; phone?: string | null; excludeId?: string | null }): Promise<ActionResult<DuplicateCandidate[]>> {
  await assertMember();
  const email = input.email?.trim().toLowerCase() || null;
  const phone = normalizePhone(input.phone ?? null);
  if (!email && !phone) return ok([]);
  const supabase = await createClient();
  const ors = [email ? `email_normalized.eq.${email.replace(/[,()]/g, '')}` : null, phone ? `phone_normalized.eq.${phone}` : null].filter(Boolean).join(',');
  let q = supabase.from('contacts').select('id, full_name, email, phone, archived_at, email_normalized, phone_normalized').is('anonymized_at', null).or(ors).limit(5);
  if (input.excludeId) q = q.neq('id', input.excludeId);
  const { data, error } = await q;
  if (error) return fail(friendlyDbError(error));
  return ok(
    (data ?? []).map((c) => ({
      id: c.id,
      full_name: c.full_name,
      email: c.email,
      phone: c.phone,
      archived_at: c.archived_at,
      matchedOn: [email && c.email_normalized === email ? 'email' : null, phone && c.phone_normalized === phone ? 'phone' : null].filter(Boolean) as ('email' | 'phone')[],
    })),
  );
}

export async function createContact(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  const parsed = contactInputSchema.safeParse(raw);
  if (!parsed.success) return fail('Please fix the highlighted fields.', fieldErrors(parsed.error));
  const supabase = await createClient();
  const cols = contactColumns(parsed.data);
  const { data, error } = await supabase
    .from('contacts')
    .insert({ ...cols, source: cols.source ?? 'Added manually' })
    .select('id')
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'contact.created', summary: 'Contact added manually', entityType: 'contact', entityId: data.id, contactId: data.id, actorId: member.id });
  revalidateContact(data.id);
  return ok({ id: data.id }, 'Contact added');
}

export async function updateContact(contactId: string, raw: unknown): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(contactId).success) return fail('Contact not found.');
  const parsed = contactInputSchema.safeParse(raw);
  if (!parsed.success) return fail('Please fix the highlighted fields.', fieldErrors(parsed.error));
  const supabase = await createClient();
  const { data: before } = await supabase.from('contacts').select('assigned_to, anonymized_at').eq('id', contactId).maybeSingle();
  if (!before) return fail('Contact not found.');
  if (before.anonymized_at) return fail('This contact’s personal data was deleted, so it can’t be edited.');
  const cols = contactColumns(parsed.data);
  const { error } = await supabase.from('contacts').update({ ...cols, last_activity_at: new Date().toISOString() }).eq('id', contactId);
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'contact.updated', summary: 'Contact details updated', entityType: 'contact', entityId: contactId, contactId, actorId: member.id });
  if (before.assigned_to !== cols.assigned_to) {
    let name = 'Unassigned';
    if (cols.assigned_to) {
      const { data: m } = await supabase.from('team_members').select('full_name, email').eq('id', cols.assigned_to).maybeSingle();
      name = m?.full_name || m?.email || 'a team member';
    }
    await logActivity(supabase, { type: 'contact.assigned', summary: cols.assigned_to ? `Assigned to ${name}` : 'Unassigned', entityType: 'contact', entityId: contactId, contactId, actorId: member.id, details: { from: before.assigned_to, to: cols.assigned_to } });
  }
  revalidateContact(contactId);
  return ok(undefined, 'Contact saved');
}

export async function setContactArchived(contactId: string, archived: boolean): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(contactId).success) return fail('Contact not found.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_contact_archived', { p_contact_id: contactId, p_archived: archived });
  if (error) return fail(friendlyDbError(error));
  revalidateContact(contactId);
  return ok(undefined, archived ? 'Contact archived' : 'Contact restored');
}

export async function markContactReviewed(contactId: string): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(contactId).success) return fail('Contact not found.');
  const supabase = await createClient();
  const { error } = await supabase.from('contacts').update({ needs_review: false, review_reason: null }).eq('id', contactId);
  if (error) return fail(friendlyDbError(error));
  await supabase.from('opportunities').update({ needs_review: false }).eq('contact_id', contactId).eq('needs_review', true);
  await logActivity(supabase, { type: 'contact.reviewed', summary: 'Marked as reviewed — kept as a separate contact', entityType: 'contact', entityId: contactId, contactId, actorId: member.id });
  revalidateContact(contactId);
  return ok(undefined, 'Marked as reviewed');
}

export async function mergeContacts(keepId: string, mergeId: string): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(keepId).success || !id.safeParse(mergeId).success) return fail('Contact not found.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('merge_contacts', { p_keep: keepId, p_merge: mergeId });
  if (error) return fail(friendlyDbError(error));
  revalidateContact(keepId);
  revalidateContact(mergeId);
  revalidatePath('/admin/opportunities');
  return ok(undefined, 'Contacts merged');
}

/**
 * Deliberate "Delete personal data" procedure. The user must type the confirmation phrase.
 * Uploaded submission files are removed from private storage first, then the contact is
 * anonymized in one transaction by anonymize_contact().
 */
export async function deletePersonalData(contactId: string, confirmation: string): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(contactId).success) return fail('Contact not found.');
  if (confirmation.trim().toUpperCase() !== 'DELETE') return fail('Type DELETE to confirm.');
  const supabase = await createClient();
  const { data: subs, error: subErr } = await supabase.from('form_submissions').select('data').eq('contact_id', contactId).limit(500);
  if (subErr) return fail(friendlyDbError(subErr));
  const paths = (subs ?? []).flatMap((s) => submissionFiles(s.data));
  if (paths.length) {
    // Membership was verified above; storage deletes for the private bucket need the service role.
    const { error: rmErr } = await createAdminClient().storage.from('submissions').remove(paths);
    if (rmErr) console.error('[contacts] could not remove submission files', rmErr.message);
  }
  const { error } = await supabase.rpc('anonymize_contact', { p_contact_id: contactId });
  if (error) return fail(friendlyDbError(error));
  revalidateContact(contactId);
  revalidatePath('/admin/opportunities');
  return ok(undefined, 'Personal data deleted');
}

// ---------------------------------------------------------------------------
// Notes (shared by contact and opportunity pages)
// ---------------------------------------------------------------------------
const noteBody = z.string().trim().min(1, 'Write something first').max(10000, 'Notes are limited to 10,000 characters');

export async function addNote(input: { contactId?: string | null; opportunityId?: string | null; body: string }): Promise<ActionResult> {
  const member = await assertMember();
  const body = noteBody.safeParse(input.body);
  if (!body.success) return fail(body.error.issues[0].message);
  const contactId = input.contactId && id.safeParse(input.contactId).success ? input.contactId : null;
  const opportunityId = input.opportunityId && id.safeParse(input.opportunityId).success ? input.opportunityId : null;
  if (!contactId && !opportunityId) return fail('Note needs a contact or opportunity.');
  const supabase = await createClient();
  const { data, error } = await supabase.from('notes').insert({ contact_id: contactId, opportunity_id: opportunityId, body: body.data, author_id: member.id }).select('id').single();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'note.added', summary: 'Added a note', entityType: 'note', entityId: data.id, contactId, opportunityId, actorId: member.id });
  const now = new Date().toISOString();
  if (contactId) await supabase.from('contacts').update({ last_activity_at: now }).eq('id', contactId);
  if (opportunityId) await supabase.from('opportunities').update({ last_activity_at: now }).eq('id', opportunityId);
  if (contactId) revalidatePath(`/admin/contacts/${contactId}`);
  if (opportunityId) revalidatePath(`/admin/opportunities/${opportunityId}`);
  return ok(undefined, 'Note added');
}

async function ownNote(noteId: string, memberId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from('notes').select('id, author_id, contact_id, opportunity_id').eq('id', noteId).maybeSingle();
  if (!data) return { supabase, note: null, error: 'Note not found.' };
  if (data.author_id !== memberId) return { supabase, note: null, error: 'You can only change notes you wrote.' };
  return { supabase, note: data, error: null };
}

export async function updateNote(noteId: string, rawBody: string): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(noteId).success) return fail('Note not found.');
  const body = noteBody.safeParse(rawBody);
  if (!body.success) return fail(body.error.issues[0].message);
  const { supabase, note, error } = await ownNote(noteId, member.id);
  if (!note) return fail(error ?? 'Note not found.');
  const { error: upErr } = await supabase.from('notes').update({ body: body.data, edited: true }).eq('id', noteId);
  if (upErr) return fail(friendlyDbError(upErr));
  if (note.contact_id) revalidatePath(`/admin/contacts/${note.contact_id}`);
  if (note.opportunity_id) revalidatePath(`/admin/opportunities/${note.opportunity_id}`);
  return ok(undefined, 'Note updated');
}

export async function deleteNote(noteId: string): Promise<ActionResult> {
  const member = await assertMember();
  if (!id.safeParse(noteId).success) return fail('Note not found.');
  const { supabase, note, error } = await ownNote(noteId, member.id);
  if (!note) return fail(error ?? 'Note not found.');
  const { error: delErr } = await supabase.from('notes').delete().eq('id', noteId);
  if (delErr) return fail(friendlyDbError(delErr));
  await logActivity(supabase, { type: 'note.deleted', summary: 'Deleted a note', entityType: 'note', entityId: noteId, contactId: note.contact_id, opportunityId: note.opportunity_id, actorId: member.id });
  if (note.contact_id) revalidatePath(`/admin/contacts/${note.contact_id}`);
  if (note.opportunity_id) revalidatePath(`/admin/opportunities/${note.opportunity_id}`);
  return ok(undefined, 'Note deleted');
}

// ---------------------------------------------------------------------------
// Automations
// ---------------------------------------------------------------------------
export async function enrollInAutomation(input: { automationId: string; contactId: string; opportunityId?: string | null }): Promise<ActionResult> {
  await assertMember();
  const parsed = z.object({ automationId: id, contactId: id, opportunityId: id.nullable().optional() }).safeParse(input);
  if (!parsed.success) return fail('Choose an automation.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('manual_enroll', { p_automation_id: parsed.data.automationId, p_contact_id: parsed.data.contactId, p_opportunity_id: (parsed.data.opportunityId ?? null) as string });
  if (error) return fail(friendlyDbError(error));
  revalidatePath(`/admin/contacts/${parsed.data.contactId}`);
  if (parsed.data.opportunityId) revalidatePath(`/admin/opportunities/${parsed.data.opportunityId}`);
  return ok(undefined, 'Enrolled — emails are scheduled');
}

export async function removeFromAutomation(enrollmentId: string, paths: { contactId?: string | null; opportunityId?: string | null }): Promise<ActionResult> {
  await assertMember();
  if (!id.safeParse(enrollmentId).success) return fail('Enrollment not found.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('manual_unenroll', { p_enrollment_id: enrollmentId });
  if (error) return fail(friendlyDbError(error));
  if (paths.contactId) revalidatePath(`/admin/contacts/${paths.contactId}`);
  if (paths.opportunityId) revalidatePath(`/admin/opportunities/${paths.opportunityId}`);
  return ok(undefined, 'Removed — unsent emails were canceled');
}
