import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatDate, formatRelative } from '@/lib/format';
import { TeamManager } from './team-manager';

export const metadata: Metadata = { title: 'Team' };

const isExpired = (iso: string) => new Date(iso).getTime() < Date.now();

export default async function TeamPage() {
  const me = await requireMember();
  const supabase = await createClient();
  const [{ data: members }, { data: invites }, { data: settings }] = await Promise.all([
    supabase.from('team_members').select('id, email, full_name, avatar_url, status, created_at, last_sign_in_at, revoked_at').order('created_at'),
    supabase.from('team_invitations').select('id, email, status, created_at, last_sent_at, expires_at').eq('status', 'pending').order('created_at', { ascending: false }),
    supabase.from('business_settings').select('timezone').single(),
  ]);
  const tz = settings?.timezone ?? 'America/Chicago';
  return (
    <TeamManager
      meId={me.id}
      members={(members ?? []).map((m) => ({
        id: m.id,
        email: m.email,
        name: m.full_name,
        avatarUrl: m.avatar_url,
        status: m.status as 'active' | 'revoked',
        joined: formatDate(m.created_at, tz),
        lastSeen: m.last_sign_in_at ? formatRelative(m.last_sign_in_at, tz) : 'Never',
        revokedOn: m.revoked_at ? formatDate(m.revoked_at, tz) : null,
      }))}
      invites={(invites ?? []).map((i) => ({
        id: i.id,
        email: i.email,
        sent: formatRelative(i.last_sent_at ?? i.created_at, tz),
        expired: isExpired(i.expires_at),
      }))}
    />
  );
}
