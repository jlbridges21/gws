'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { logActivity } from '@/lib/activity';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { validateRedirect } from '@/lib/cms/redirects';
import { siteUrl } from '@/lib/env';
import { getPublishedContent } from '@/lib/cms/live';
import { listSitePaths } from '@/content/paths';

async function context(selfId?: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase.from('redirects').select('id, source_path, destination');
  const live = await getPublishedContent();
  const pagePaths = live ? listSitePaths(live.content) : [];
  return { supabase, ctx: { existing: existing ?? [], pagePaths, selfId, siteHost: new URL(siteUrl()).host } };
}

const done = () => { revalidateTag('redirects', { expire: 0 }); revalidatePath('/admin/sites/seo/redirects'); };

export async function saveRedirect(input: { id?: string; source: string; destination: string; permanent: boolean; enabled: boolean }): Promise<ActionResult> {
  const member = await assertMember();
  const { supabase, ctx } = await context(input.id);
  const v = validateRedirect(input.source, input.destination, ctx);
  if ('error' in v) return fail(v.error);
  const row = { source_path: v.source, destination: v.destination, permanent: input.permanent, enabled: input.enabled };
  const { error } = input.id
    ? await supabase.from('redirects').update(row).eq('id', input.id)
    : await supabase.from('redirects').insert({ ...row, created_by: member.id });
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'seo.redirect_saved', summary: `${input.id ? 'Updated' : 'Added'} redirect ${v.source} → ${v.destination}`, actorId: member.id });
  done();
  return ok(undefined, 'Redirect saved — live now');
}

export async function deleteRedirect(id: string): Promise<ActionResult> {
  const member = await assertMember();
  const supabase = await createClient();
  const { data, error } = await supabase.from('redirects').delete().eq('id', id).select('source_path').maybeSingle();
  if (error || !data) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'seo.redirect_deleted', summary: `Removed redirect ${data.source_path}`, actorId: member.id });
  done();
  return ok(undefined, 'Redirect removed');
}
