'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logActivity } from '@/lib/activity';
import { sendAccountEmail } from '@/lib/team/account-emails';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';

type InviteResult = { emailed: boolean; link?: string; emailError?: string };

async function deliverInvite(email: string, memberId: string): Promise<InviteResult> {
  try {
    const r = await sendAccountEmail('invite', email, memberId);
    // The link is returned to the inviter only when the email could not be sent, so they can share it directly.
    return { emailed: r.emailed, link: r.emailed ? undefined : r.link, emailError: r.emailError };
  } catch (e) {
    console.error('[team] invite link failed', e instanceof Error ? e.message : e);
    return { emailed: false, emailError: 'Could not create an invitation link.' };
  }
}

export async function inviteMember(email: string): Promise<ActionResult<InviteResult>> {
  const member = await assertMember();
  const parsed = z.email().safeParse(email.trim().toLowerCase());
  if (!parsed.success) return fail('Enter a valid email address.');
  const target = parsed.data;
  const admin = createAdminClient();

  const { data: existing } = await admin.from('team_members').select('id, status, user_id').ilike('email', target).maybeSingle();
  if (existing?.status === 'active') return fail('That person is already on the team.');
  if (existing?.user_id) {
    // Previously removed: lift the sign-in block so the new invitation can be accepted.
    await admin.auth.admin.updateUserById(existing.user_id, { ban_duration: 'none' });
  }

  // Replace any older pending invitation for this email.
  await admin.from('team_invitations').update({ status: 'canceled' }).ilike('email', target).eq('status', 'pending');
  const { data: inv, error } = await admin
    .from('team_invitations')
    .insert({ email: target, invited_by: member.id, last_sent_at: new Date().toISOString(), send_count: 1 })
    .select('id')
    .single();
  if (error || !inv) return fail(friendlyDbError(error));

  const delivery = await deliverInvite(target, member.id);
  await logActivity(admin, { type: 'team.invited', summary: `Invited ${target}`, entityType: 'team_invitation', entityId: inv.id, actorId: member.id });
  revalidatePath('/admin/settings/team');
  return ok(delivery, delivery.emailed ? `Invitation sent to ${target}` : 'Invitation created');
}

export async function resendInvitation(id: string): Promise<ActionResult<InviteResult>> {
  const member = await assertMember();
  const admin = createAdminClient();
  const { data: inv } = await admin.from('team_invitations').select('id, email, status, send_count').eq('id', id).maybeSingle();
  if (!inv || inv.status !== 'pending') return fail('This invitation is no longer pending.');
  const expires = new Date(Date.now() + 14 * 86400000).toISOString();
  await admin.from('team_invitations').update({ last_sent_at: new Date().toISOString(), send_count: inv.send_count + 1, expires_at: expires }).eq('id', id);
  const delivery = await deliverInvite(inv.email, member.id);
  await logActivity(admin, { type: 'team.invite_resent', summary: `Resent invitation to ${inv.email}`, entityType: 'team_invitation', entityId: id, actorId: member.id });
  revalidatePath('/admin/settings/team');
  return ok(delivery, delivery.emailed ? 'Invitation resent' : 'New invitation link created');
}

export async function cancelInvitation(id: string): Promise<ActionResult> {
  const member = await assertMember();
  const admin = createAdminClient();
  const { data: inv } = await admin.from('team_invitations').update({ status: 'canceled' }).eq('id', id).eq('status', 'pending').select('email').maybeSingle();
  if (!inv) return fail('This invitation is no longer pending.');
  await logActivity(admin, { type: 'team.invite_canceled', summary: `Canceled invitation for ${inv.email}`, entityType: 'team_invitation', entityId: id, actorId: member.id });
  revalidatePath('/admin/settings/team');
  return ok(undefined, 'Invitation canceled');
}

export async function revokeMember(memberId: string): Promise<ActionResult> {
  const me = await assertMember();
  const supabase = await createClient();
  // DB function enforces membership and prevents removing the last administrator.
  const { error } = await supabase.rpc('revoke_team_member', { p_member_id: memberId });
  if (error) return fail(friendlyDbError(error));
  // Belt and braces: block future sign-ins for the removed login. Data access is already
  // cut off by RLS (is_team_member() is checked on every request).
  const admin = createAdminClient();
  const { data: m } = await admin.from('team_members').select('user_id').eq('id', memberId).maybeSingle();
  if (m?.user_id) {
    const { error: banErr } = await admin.auth.admin.updateUserById(m.user_id, { ban_duration: '876000h' });
    if (banErr) console.error('[team] could not block sign-in', banErr.message);
  }
  revalidatePath('/admin/settings/team');
  if (memberId === me.id) return ok(undefined, 'You removed your own access.');
  return ok(undefined, 'Access removed');
}
