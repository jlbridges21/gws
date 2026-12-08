'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logActivity } from '@/lib/activity';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { CONTENT_SCHEMA_VERSION, parseContent } from '@/content/schema';
import { validateForPublish } from '@/content/registry';
import type { Json } from '@/lib/supabase/database.types';

const nameSchema = z.string().trim().min(1, 'Give the version a name.').max(120);

function revalidateSite() {
  // Public pages read the live version through the 'site-content' cache tag.
  revalidateTag('site-content', { expire: 0 });
  revalidatePath('/', 'layout');
  revalidatePath('/admin/sites', 'layout');
}

/** New draft copied from the live website (default) or from any other version. */
export async function createDraft(input: { name: string; sourceVersionId?: string | null }): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  const name = nameSchema.safeParse(input.name);
  if (!name.success) return fail(name.error.issues[0].message);
  const supabase = await createClient();
  let sourceId = input.sourceVersionId ?? null;
  if (!sourceId) {
    const { data: state } = await supabase.from('site_state').select('active_version_id').eq('id', 1).single();
    sourceId = state?.active_version_id ?? null;
  }
  let content: unknown;
  if (sourceId) {
    const { data: src, error } = await supabase.from('website_versions').select('content').eq('id', sourceId).single();
    if (error || !src) return fail('The version to copy from could not be found.');
    content = src.content;
  } else {
    // No published website yet: start from the bundled original content.
    const { getLiveContent } = await import('@/lib/site/content');
    content = await getLiveContent();
  }
  // Upgrade older content to the current schema when copying.
  const parsed = parseContent(content);
  const { data, error } = await supabase
    .from('website_versions')
    .insert({ name: name.data, kind: 'draft', status: 'draft', content: parsed as unknown as Json, schema_version: CONTENT_SCHEMA_VERSION, source_version_id: sourceId, created_by: member.id, updated_by: member.id })
    .select('id')
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'website.draft_created', summary: `Created draft "${name.data}"`, entityType: 'website_version', entityId: data.id, actorId: member.id, details: { sourceVersionId: sourceId } });
  revalidatePath('/admin/sites', 'layout');
  return ok({ id: data.id }, 'Draft created');
}

export async function renameDraft(id: string, newName: string): Promise<ActionResult> {
  const member = await assertMember();
  const name = nameSchema.safeParse(newName);
  if (!name.success) return fail(name.error.issues[0].message);
  const supabase = await createClient();
  const { data, error } = await supabase.from('website_versions').update({ name: name.data, updated_by: member.id, updated_at: new Date().toISOString() }).eq('id', id).eq('kind', 'draft').select('id').maybeSingle();
  if (error || !data) return fail(error ? friendlyDbError(error) : 'Only drafts can be renamed.');
  revalidatePath('/admin/sites', 'layout');
  return ok(undefined, 'Renamed');
}

export async function archiveDraft(id: string, archived: boolean): Promise<ActionResult> {
  const member = await assertMember();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('website_versions')
    .update({ status: archived ? 'archived' : 'draft', archived_at: archived ? new Date().toISOString() : null, updated_by: member.id })
    .eq('id', id).eq('kind', 'draft').is('published_snapshot_id', null)
    .select('name').maybeSingle();
  if (error || !data) return fail(error ? friendlyDbError(error) : 'This draft can’t be changed.');
  await logActivity(supabase, { type: archived ? 'website.draft_archived' : 'website.draft_restored', summary: `${archived ? 'Archived' : 'Restored'} draft "${data.name}"`, entityType: 'website_version', entityId: id, actorId: member.id });
  revalidatePath('/admin/sites', 'layout');
  return ok(undefined, archived ? 'Draft archived' : 'Draft restored');
}

export async function deleteDraft(id: string): Promise<ActionResult> {
  const member = await assertMember();
  const supabase = await createClient();
  const { data: v } = await supabase.from('website_versions').select('name, kind, published_snapshot_id').eq('id', id).maybeSingle();
  if (!v || v.kind !== 'draft' || v.published_snapshot_id) return fail('Only unpublished drafts can be deleted.');
  // Keep history intact: drafts that other versions were copied from are archived instead.
  const { count } = await supabase.from('website_versions').select('id', { count: 'exact', head: true }).eq('source_version_id', id);
  if ((count ?? 0) > 0) return fail('Other versions were copied from this draft. Archive it instead.');
  const { error } = await supabase.from('website_versions').delete().eq('id', id);
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'website.draft_deleted', summary: `Deleted draft "${v.name}"`, entityType: 'website_version', entityId: id, actorId: member.id });
  revalidatePath('/admin/sites', 'layout');
  return ok(undefined, 'Draft deleted');
}

export type PublishIssue = { path: string; message: string };

/** Validate → immutable snapshot → atomic live pointer swap (in one DB transaction) → cache invalidation. */
export async function publishDraft(id: string, expectedRevision: number): Promise<ActionResult<{ snapshotId: string; issues?: PublishIssue[] }>> {
  await assertMember();
  const supabase = await createClient();
  const { data: d } = await supabase.from('website_versions').select('content, kind, status, revision').eq('id', id).maybeSingle();
  if (!d || d.kind !== 'draft' || d.status !== 'draft') return fail('Only drafts can be published.');
  if (d.revision !== expectedRevision) return fail('This draft changed since you opened it. Reload to review the latest changes before publishing.');
  let content;
  try {
    content = parseContent(d.content);
  } catch {
    return fail('This draft has content that doesn’t match the website’s structure. Open it in the editor to fix it.');
  }
  // Warnings (e.g. a missing search description) never block publishing; errors do.
  const issues = validateForPublish(content).filter((i) => (i as { severity?: string }).severity !== 'warning');
  if (issues.length) return { ok: false, error: `Fix ${issues.length} issue${issues.length === 1 ? '' : 's'} before publishing.`, fieldErrors: Object.fromEntries(issues.map((i: { path: string; message: string }) => [i.path, i.message])) };
  const { data: snapshotId, error } = await supabase.rpc('publish_draft', { p_draft_id: id, p_expected_revision: expectedRevision });
  if (error || !snapshotId) return fail(friendlyDbError(error, 'Publishing failed. The live website was not changed.'));
  revalidateSite();
  return ok({ snapshotId: snapshotId as string }, 'Published — the live website is updated');
}

export async function restoreVersion(snapshotId: string): Promise<ActionResult> {
  await assertMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc('restore_snapshot', { p_snapshot_id: snapshotId });
  if (error) return fail(friendlyDbError(error, 'Restore failed. The live website was not changed.'));
  revalidateSite();
  return ok(undefined, 'Restored — the live website now shows this version');
}

/** First-run: import the original website content as the live version (no-op if any version exists). */
export async function importOriginalWebsite(): Promise<ActionResult> {
  const member = await assertMember();
  const { getBundledSeedContent } = await import('@/lib/site/content');
  const content = await getBundledSeedContent();
  const { error } = await createAdminClient().rpc('seed_initial_site', { p_content: content as unknown as Json, p_schema_version: CONTENT_SCHEMA_VERSION });
  if (error) return fail(friendlyDbError(error));
  await logActivity(createAdminClient(), { type: 'website.seeded', summary: 'Imported the original website content', actorId: member.id });
  revalidateSite();
  return ok(undefined, 'Original website imported');
}

/**
 * Adds the "Website 2.0 — modern redesign" as a DRAFT built from the live website
 * (same as `npm run draft:redesign`). Never publishes; refuses if it already exists.
 */
export async function createRedesignDraft(): Promise<ActionResult<{ id: string }>> {
  const member = await assertMember();
  const supabase = await createClient();
  const { buildRedesign, REDESIGN_DRAFT_NAME } = await import('@/content/redesign/build');
  const { data: existing } = await supabase.from('website_versions').select('id').eq('name', REDESIGN_DRAFT_NAME).eq('kind', 'draft').neq('status', 'archived').limit(1).maybeSingle();
  if (existing) return ok({ id: existing.id }, 'The modern redesign draft already exists.');

  const { data: state } = await supabase.from('site_state').select('active_version_id').eq('id', 1).single();
  const sourceId = state?.active_version_id ?? null;
  let base: unknown;
  if (sourceId) {
    const { data: src } = await supabase.from('website_versions').select('content').eq('id', sourceId).single();
    base = src?.content;
  }
  if (!base) base = (await import('@/content/seed')).seedContent;
  const content = parseContent(JSON.parse(JSON.stringify(buildRedesign(parseContent(base)))));
  const errors = validateForPublish(content).filter((i) => i.severity === 'error');
  if (errors.length) return fail('The redesign could not be built from the current website content.');

  const { data, error } = await supabase
    .from('website_versions')
    .insert({ name: REDESIGN_DRAFT_NAME, kind: 'draft', status: 'draft', content: content as unknown as Json, schema_version: CONTENT_SCHEMA_VERSION, source_version_id: sourceId, created_by: member.id, updated_by: member.id })
    .select('id')
    .single();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'website.draft_created', summary: `Created draft "${REDESIGN_DRAFT_NAME}" (not published)`, entityType: 'website_version', entityId: data.id, actorId: member.id, details: { sourceVersionId: sourceId } });
  revalidatePath('/admin/sites', 'layout');
  return ok({ id: data.id }, 'Modern redesign added as a draft');
}
