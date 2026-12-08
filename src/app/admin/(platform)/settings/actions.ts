'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { logActivity } from '@/lib/activity';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';

const TIMEZONES = Intl.supportedValuesOf('timeZone');

export async function saveBusinessSettings(input: { timezone: string }): Promise<ActionResult> {
  const member = await assertMember();
  if (!TIMEZONES.includes(input.timezone)) return fail('Choose a valid timezone.');
  const supabase = await createClient();
  const { error } = await supabase.from('business_settings').update({ timezone: input.timezone, updated_by: member.id }).eq('id', 1);
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'settings.updated', summary: `Business timezone set to ${input.timezone}`, actorId: member.id });
  revalidatePath('/admin', 'layout');
  return ok(undefined, 'Saved');
}

/** Accepts a bare token or a pasted <meta name="google-site-verification" content="..."> tag. */
function extractVerification(v: string) {
  const m = v.match(/content=["']([^"']+)["']/i);
  return (m ? m[1] : v).trim();
}

export async function saveIntegrations(input: { gaMeasurementId: string; gscVerification: string }): Promise<ActionResult> {
  const member = await assertMember();
  const ga = input.gaMeasurementId.trim().toUpperCase();
  if (ga && !/^G-[A-Z0-9]{4,16}$/.test(ga)) return fail('Google Analytics IDs look like G-XXXXXXXXXX.', { gaMeasurementId: 'Use the Measurement ID that starts with G-.' });
  const gsc = extractVerification(input.gscVerification);
  if (gsc && !/^[A-Za-z0-9_-]{10,100}$/.test(gsc)) return fail('That verification code doesn’t look right.', { gscVerification: 'Paste the content value from Google’s HTML tag.' });
  const parsed = z.object({ ga: z.string(), gsc: z.string() }).parse({ ga, gsc });
  const supabase = await createClient();
  const { error } = await supabase.from('business_settings').update({ ga_measurement_id: parsed.ga || null, gsc_verification: parsed.gsc || null, updated_by: member.id }).eq('id', 1);
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'settings.integrations', summary: 'Updated Google Analytics / Search Console settings', actorId: member.id });
  // Takes effect immediately on the public website (not part of website versions).
  revalidateTag('site-settings', { expire: 0 });
  revalidatePath('/admin/settings/integrations');
  return ok(undefined, 'Saved — live on the website now');
}

export async function updateProfile(input: { fullName: string }): Promise<ActionResult> {
  const member = await assertMember();
  const name = input.fullName.trim().slice(0, 100);
  const supabase = await createClient();
  const { error } = await supabase.from('team_members').update({ full_name: name || null }).eq('id', member.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath('/admin', 'layout');
  return ok(undefined, 'Profile updated');
}

export async function changePassword(input: { password: string }): Promise<ActionResult> {
  await assertMember();
  if (input.password.length < 10) return fail('Use at least 10 characters.');
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: input.password });
  if (error) return fail('Couldn’t update your password. Try a different one.');
  return ok(undefined, 'Password updated');
}
