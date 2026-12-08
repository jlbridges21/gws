'use server';

import { revalidatePath } from 'next/cache';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';

/** Move a new lead to the next pipeline stage after the first ("Contacted" by default). */
export async function markContacted(opportunityId: string): Promise<ActionResult> {
  await assertMember();
  const supabase = await createClient();
  const { data: stages } = await supabase.from('pipeline_stages').select('id, is_initial, position, name').is('archived_at', null).order('position');
  const list = stages ?? [];
  const first = list.findIndex((s) => s.is_initial);
  const next = list[first + 1] ?? list.find((s) => !s.is_initial);
  if (!next) return fail('Add a second pipeline stage first.');
  const { error } = await supabase.rpc('move_opportunity', { p_opportunity_id: opportunityId, p_stage_id: next.id });
  if (error) return fail(friendlyDbError(error));
  revalidatePath('/admin');
  return ok(undefined, `Moved to ${next.name}`);
}
