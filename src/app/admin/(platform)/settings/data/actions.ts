'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { logActivity } from '@/lib/activity';
import { type ActionResult, fail, friendlyDbError, ok } from '@/lib/action-result';
import type { Json } from '@/lib/supabase/database.types';
import { chunkSchema, contactDraftSchema, opportunityDraftSchema, startSchema, type StartImportInput } from '@/lib/crm/import/schemas';
import { importContactsChunk, importOpportunitiesChunk, type RowError, type RowInput } from '@/lib/crm/import/runner';
import { supabaseImportStore } from '@/lib/crm/import/supabase-store';
import type { ContactDraft, OpportunityDraft } from '@/lib/crm/import/build';
import { STAGE_SWATCHES } from '@/lib/crm/stage-colors';

/** Which of these identifiers already exist (for the import preview). */
export async function checkImportDuplicates(input: { kind: 'contacts' | 'opportunities'; emails: string[]; phones: string[]; externalIds: string[] }): Promise<ActionResult<{ emails: string[]; phones: string[]; externalIds: string[] }>> {
  await assertMember();
  const parsed = z
    .object({ kind: z.enum(['contacts', 'opportunities']), emails: z.array(z.string().max(320)).max(1000), phones: z.array(z.string().max(30)).max(1000), externalIds: z.array(z.string().max(200)).max(1000) })
    .safeParse(input);
  if (!parsed.success) return fail('Invalid request.');
  const { kind, emails, phones, externalIds } = parsed.data;
  const supabase = await createClient();
  const found = { emails: [] as string[], phones: [] as string[], externalIds: [] as string[] };
  if (emails.length) {
    const { data, error } = await supabase.from('contacts').select('email_normalized').in('email_normalized', emails).is('anonymized_at', null).limit(2000);
    if (error) return fail(friendlyDbError(error));
    found.emails = [...new Set((data ?? []).map((r) => r.email_normalized).filter((x): x is string => !!x))];
  }
  if (phones.length) {
    const { data, error } = await supabase.from('contacts').select('phone_normalized').in('phone_normalized', phones).is('anonymized_at', null).limit(2000);
    if (error) return fail(friendlyDbError(error));
    found.phones = [...new Set((data ?? []).map((r) => r.phone_normalized).filter((x): x is string => !!x))];
  }
  if (externalIds.length) {
    const table = kind === 'contacts' ? 'contacts' : 'opportunities';
    const { data, error } = await supabase.from(table).select('external_id').in('external_id', externalIds).limit(2000);
    if (error) return fail(friendlyDbError(error));
    found.externalIds = [...new Set((data ?? []).map((r) => r.external_id).filter((x): x is string => !!x))];
  }
  return ok(found);
}

export async function startImport(input: StartImportInput): Promise<ActionResult<{ batchId: string; stageMap: Record<string, string>; defaultStageId: string | null }>> {
  const member = await assertMember();
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return fail('The import settings are invalid. Please start again.');
  const v = parsed.data;
  const supabase = await createClient();

  const { data: stages, error: stErr } = await supabase.from('pipeline_stages').select('id, name, position, is_initial').is('archived_at', null).order('position');
  if (stErr) return fail(friendlyDbError(stErr));
  const stageMap: Record<string, string> = {};
  let defaultStageId: string | null = stages?.find((s) => s.is_initial)?.id ?? stages?.[0]?.id ?? null;

  if (v.kind === 'opportunities') {
    const valid = new Set((stages ?? []).map((s) => s.id));
    let pos = Math.max(0, ...(stages ?? []).map((s) => s.position));
    let colorIdx = (stages ?? []).length;
    for (const [key, target] of Object.entries(v.stageMapping)) {
      if (target === 'new') {
        const name = (v.stageLabels[key] ?? key).trim().slice(0, 60) || 'Imported stage';
        const existing = (stages ?? []).find((s) => s.name.toLowerCase() === name.toLowerCase());
        if (existing) {
          stageMap[key] = existing.id;
          continue;
        }
        pos += 1;
        const { data: created, error } = await supabase
          .from('pipeline_stages')
          .insert({ name, color: STAGE_SWATCHES[colorIdx++ % STAGE_SWATCHES.length], position: pos })
          .select('id')
          .single();
        if (error || !created) return fail(friendlyDbError(error, `Couldn't create the stage "${name}".`));
        stages?.push({ id: created.id, name, position: pos, is_initial: false });
        stageMap[key] = created.id;
        await logActivity(supabase, { type: 'pipeline.stage_added', summary: `Added stage "${name}" during import`, entityType: 'pipeline_stage', entityId: created.id, actorId: member.id });
      } else if (valid.has(target)) {
        stageMap[key] = target;
      }
    }
    if (!defaultStageId) return fail('Add at least one pipeline stage before importing opportunities.');
  } else {
    defaultStageId = null;
  }

  const { data: batch, error } = await supabase
    .from('import_batches')
    .insert({
      kind: v.kind,
      filename: v.filename,
      status: 'running',
      total_rows: v.totalRows,
      mapping: { columns: v.mapping, duplicateMode: v.duplicateMode, createMissingContacts: v.createMissingContacts, stages: stageMap } as unknown as Json,
      created_by: member.id,
    })
    .select('id')
    .single();
  if (error || !batch) return fail(friendlyDbError(error));
  return ok({ batchId: batch.id, stageMap, defaultStageId });
}

export type ChunkSummary = { created: number; updated: number; skipped: number; errors: number; contactsCreated: number };

export async function importChunk(input: {
  batchId: string;
  rows: { rowNumber: number; raw: Record<string, string>; draft: unknown }[];
  invalid: { rowNumber: number; raw: Record<string, string>; error: string }[];
  stageMap?: Record<string, string>;
  defaultStageId?: string | null;
}): Promise<ActionResult<ChunkSummary>> {
  const member = await assertMember();
  const parsed = chunkSchema.safeParse(input);
  if (!parsed.success) return fail('Part of the file couldn’t be read. Please try again.');
  const supabase = await createClient();
  const { data: batch } = await supabase.from('import_batches').select('id, kind, status, mapping, created_count, updated_count, skipped_count, error_count').eq('id', parsed.data.batchId).maybeSingle();
  if (!batch || batch.status !== 'running') return fail('This import is no longer running.');
  const settings = (batch.mapping ?? {}) as { duplicateMode?: 'skip' | 'update_blanks'; createMissingContacts?: boolean; stages?: Record<string, string> };

  const errors: RowError[] = [...parsed.data.invalid];
  const rows: RowInput<ContactDraft | OpportunityDraft>[] = [];
  for (const r of parsed.data.rows) {
    const schema = batch.kind === 'contacts' ? contactDraftSchema : opportunityDraftSchema;
    const d = schema.safeParse(r.draft);
    if (!d.success) errors.push({ rowNumber: r.rowNumber, raw: r.raw, error: 'Row contains values that couldn’t be imported' });
    else rows.push({ rowNumber: r.rowNumber, raw: r.raw, draft: d.data as ContactDraft | OpportunityDraft });
  }

  const store = supabaseImportStore(supabase);
  const common = { batchId: batch.id, duplicateMode: settings.duplicateMode ?? 'skip', actorId: member.id, newId: () => crypto.randomUUID() };
  let result;
  try {
    if (batch.kind === 'contacts') {
      result = await importContactsChunk(store, common, rows as RowInput<ContactDraft>[]);
    } else {
      const { data: initial } = await supabase.from('pipeline_stages').select('id').is('archived_at', null).order('is_initial', { ascending: false }).order('position').limit(1).maybeSingle();
      if (!initial) return fail('Add at least one pipeline stage before importing opportunities.');
      result = await importOpportunitiesChunk(
        store,
        { ...common, stageMap: settings.stages ?? {}, defaultStageId: initial.id, createMissingContacts: settings.createMissingContacts ?? true, defaultSource: 'Imported' },
        rows as RowInput<OpportunityDraft>[],
      );
    }
  } catch (e) {
    console.error('[import] chunk failed', e);
    return fail('This part of the import failed. Nothing from it was saved.');
  }
  errors.push(...result.errors);

  if (errors.length) {
    const { error: errInsert } = await supabase
      .from('import_errors')
      .insert(errors.map((e) => ({ batch_id: batch.id, row_number: e.rowNumber, raw: e.raw as unknown as Json, error: e.error.slice(0, 2000) })));
    if (errInsert) console.error('[import] could not record errors', errInsert.message);
  }
  await supabase
    .from('import_batches')
    .update({
      created_count: batch.created_count + result.created,
      updated_count: batch.updated_count + result.updated,
      skipped_count: batch.skipped_count + result.skipped,
      error_count: batch.error_count + errors.length,
    })
    .eq('id', batch.id);
  return ok({ created: result.created, updated: result.updated, skipped: result.skipped, errors: errors.length, contactsCreated: result.contactsCreated });
}

export async function finishImport(batchId: string, failed = false): Promise<ActionResult<{ created: number; updated: number; skipped: number; errors: number; total: number }>> {
  const member = await assertMember();
  if (!z.uuid().safeParse(batchId).success) return fail('Import not found.');
  const supabase = await createClient();
  const { data: batch, error } = await supabase
    .from('import_batches')
    .update({ status: failed ? 'failed' : 'completed' })
    .eq('id', batchId)
    .select('id, kind, filename, total_rows, created_count, updated_count, skipped_count, error_count')
    .single();
  if (error || !batch) return fail(friendlyDbError(error));
  const what = batch.kind === 'contacts' ? 'contacts' : 'opportunities';
  await logActivity(supabase, {
    type: failed ? 'import.failed' : 'import.completed',
    summary: failed
      ? `Import of ${what} from "${batch.filename ?? 'file'}" stopped early`
      : `Imported ${what} from "${batch.filename ?? 'file'}": ${batch.created_count} added, ${batch.updated_count} updated, ${batch.skipped_count} skipped, ${batch.error_count} with problems`,
    entityType: 'import_batch',
    entityId: batch.id,
    actorId: member.id,
    details: { created: batch.created_count, updated: batch.updated_count, skipped: batch.skipped_count, errors: batch.error_count },
  });
  revalidatePath('/admin/settings/data');
  revalidatePath('/admin/contacts');
  revalidatePath('/admin/opportunities');
  revalidatePath('/admin');
  return ok({ created: batch.created_count, updated: batch.updated_count, skipped: batch.skipped_count, errors: batch.error_count, total: batch.total_rows });
}
