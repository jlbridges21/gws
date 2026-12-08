'use server';

import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { CONTENT_SCHEMA_VERSION, safeParseContent } from '@/content/schema';
import type { Json } from '@/lib/supabase/database.types';

export type SaveDraftResult =
  | { ok: true; revision: number }
  | { ok: false; error: string; conflict?: boolean; issues?: { path: string; message: string }[] };

/**
 * Save the whole draft document with optimistic locking. If someone else saved first,
 * returns `conflict: true` instead of overwriting their changes.
 */
export async function saveDraftContent(id: string, content: unknown, expectedRevision: number): Promise<SaveDraftResult> {
  await assertMember();
  const parsed = safeParseContent(content);
  if (!parsed.success) {
    const issues = 'issues' in parsed.error ? (parsed.error as { issues: { path: PropertyKey[]; message: string }[] }).issues.slice(0, 10).map((i) => ({ path: i.path.map(String).join('.'), message: i.message })) : [];
    return { ok: false, error: 'Some content isn’t valid yet, so it wasn’t saved.', issues };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('save_draft', {
    p_version_id: id,
    p_content: parsed.data as unknown as Json,
    p_schema_version: CONTENT_SCHEMA_VERSION,
    p_expected_revision: expectedRevision,
  });
  if (error) {
    if (/CONFLICT/.test(error.message)) return { ok: false, conflict: true, error: 'Someone else changed this draft. Reload to see their changes — your latest edit was not saved.' };
    if (error.code === '42501') return { ok: false, error: 'You no longer have access. Sign in again.' };
    return { ok: false, error: error.code === 'P0001' ? error.message : 'Couldn’t save. Check your connection and try again.' };
  }
  return { ok: true, revision: data as number };
}

/** Current revision + content of a draft (used to recover after a conflict). */
export async function reloadDraft(id: string) {
  await assertMember();
  const supabase = await createClient();
  const { data } = await supabase.from('website_versions').select('content, revision, status, kind, name').eq('id', id).maybeSingle();
  if (!data) return null;
  const parsed = safeParseContent(data.content);
  return parsed.success ? { content: parsed.data, revision: data.revision, editable: data.kind === 'draft' && data.status === 'draft', name: data.name } : null;
}
