import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { env } from '@/lib/env';

export type Member = {
  id: string;
  userId: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
};

export class AuthError extends Error {
  constructor(message = 'You are not signed in or no longer have access.') {
    super(message);
    this.name = 'AuthError';
  }
}

/** The authenticated Supabase user (verified with the auth server), or null. */
export const getUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

/**
 * The active team member for the current session, or null.
 * Checked against the database on every request, so revoked members lose access immediately.
 */
export const getMember = cache(async (): Promise<Member | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from('team_members')
    .select('id, user_id, email, full_name, avatar_url, status')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle();
  if (!data) return null;
  return { id: data.id, userId: data.user_id ?? user.id, email: data.email, fullName: data.full_name, avatarUrl: data.avatar_url };
});

/** For pages/layouts: redirect to sign-in when there is no active membership. */
export async function requireMember(): Promise<Member> {
  const member = await getMember();
  if (member) return member;
  const user = await getUser();
  redirect(user ? '/admin/auth/denied' : '/admin/login');
}

/** For server actions & route handlers: throw instead of redirecting. */
export async function assertMember(): Promise<Member> {
  const member = await getMember();
  if (!member) throw new AuthError();
  return member;
}

const normalizeEmail = (e: string) => e.trim().toLowerCase();

/**
 * Called after any successful sign-in (Google, password, or email link).
 * Grants access ONLY when the email was invited, already belongs to an active
 * member, or (first-run bootstrap) is listed in INITIAL_ADMIN_EMAILS while no
 * active members exist yet. Returns false when access must be denied.
 */
export async function claimAccess(user: User): Promise<boolean> {
  if (!user.email) return false;
  const email = normalizeEmail(user.email);
  const admin = createAdminClient();
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = (meta.full_name as string | undefined) ?? (meta.name as string | undefined) ?? null;
  const avatarUrl = (meta.avatar_url as string | undefined) ?? (meta.picture as string | undefined) ?? null;

  // 1. Already linked to this auth user
  const { data: linked } = await admin.from('team_members').select('id, status').eq('user_id', user.id).maybeSingle();
  if (linked) {
    if (linked.status !== 'active') return false;
    await admin.from('team_members').update({ last_sign_in_at: new Date().toISOString() }).eq('id', linked.id);
    return true;
  }

  // 2. Existing member row with this email (e.g. created by import) — link it if active.
  const { data: byEmail } = await admin.from('team_members').select('id, status, user_id').ilike('email', email).maybeSingle();
  if (byEmail && byEmail.status === 'active' && !byEmail.user_id) {
    await admin.from('team_members').update({ user_id: user.id, last_sign_in_at: new Date().toISOString(), full_name: fullName, avatar_url: avatarUrl }).eq('id', byEmail.id);
    return true;
  }

  // 3. Pending, unexpired invitation
  const { data: invite } = await admin
    .from('team_invitations')
    .select('id, invited_by, expires_at')
    .ilike('email', email)
    .eq('status', 'pending')
    .maybeSingle();
  if (invite && new Date(invite.expires_at) > new Date()) {
    let memberId: string;
    if (byEmail) {
      // Re-invited after revocation: reactivate.
      await admin.from('team_members').update({ status: 'active', user_id: user.id, revoked_at: null, revoked_by: null, last_sign_in_at: new Date().toISOString() }).eq('id', byEmail.id);
      memberId = byEmail.id;
    } else {
      const { data: created, error } = await admin
        .from('team_members')
        .insert({ user_id: user.id, email, full_name: fullName, avatar_url: avatarUrl, invited_by: invite.invited_by, last_sign_in_at: new Date().toISOString() })
        .select('id')
        .single();
      if (error || !created) return false;
      memberId = created.id;
    }
    await admin.from('team_invitations').update({ status: 'accepted', accepted_at: new Date().toISOString(), accepted_member_id: memberId }).eq('id', invite.id);
    await admin.rpc('log_activity', { p_type: 'team.joined', p_summary: `${email} accepted their invitation`, p_entity_type: 'team_member', p_entity_id: memberId, p_actor_id: memberId });
    return true;
  }

  // 4. First-run bootstrap
  const bootstrap = (env().INITIAL_ADMIN_EMAILS ?? '').split(',').map(normalizeEmail).filter(Boolean);
  if (!byEmail && bootstrap.includes(email)) {
    const { count } = await admin.from('team_members').select('id', { count: 'exact', head: true }).eq('status', 'active');
    if ((count ?? 0) === 0) {
      const { data: created } = await admin
        .from('team_members')
        .insert({ user_id: user.id, email, full_name: fullName, avatar_url: avatarUrl, last_sign_in_at: new Date().toISOString() })
        .select('id')
        .single();
      if (created) {
        await admin.rpc('log_activity', { p_type: 'team.bootstrap', p_summary: `${email} set up as the first administrator`, p_entity_type: 'team_member', p_entity_id: created.id, p_actor_id: created.id });
        return true;
      }
    }
  }
  return false;
}
