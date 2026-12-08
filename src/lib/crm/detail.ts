import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { assertMember } from '@/lib/auth';
import type { ActivityEntry } from '@/components/admin/activity-timeline';
import type { NoteView } from '@/components/crm/notes-panel';
import type { EnrollmentView, AutomationOption } from '@/components/crm/enrollments-panel';
import type { TeamMemberLite } from './types';
import { submissionFiles } from './submissions';

type Scope = { contactId?: string; opportunityId?: string };
type Client = Awaited<ReturnType<typeof createClient>>;

const ACTIVITY_COLS = 'id, type, summary, created_at, actor_type, actor_id, entity_type, entity_id, contact_id, opportunity_id';

export async function loadActivity(supabase: Client, scope: Scope, limit = 50): Promise<ActivityEntry[]> {
  let q = supabase.from('activity_logs').select(ACTIVITY_COLS).order('created_at', { ascending: false }).limit(limit);
  if (scope.opportunityId) q = q.eq('opportunity_id', scope.opportunityId);
  else if (scope.contactId) q = q.eq('contact_id', scope.contactId);
  const { data } = await q;
  return (data ?? []) as ActivityEntry[];
}

export async function loadNotes(supabase: Client, scope: Scope, members: TeamMemberLite[], oppNames: Record<string, string> = {}): Promise<NoteView[]> {
  let q = supabase.from('notes').select('id, body, author_id, created_at, updated_at, edited, contact_id, opportunity_id').order('created_at', { ascending: false }).limit(100);
  if (scope.opportunityId) q = q.eq('opportunity_id', scope.opportunityId);
  else if (scope.contactId) q = q.eq('contact_id', scope.contactId);
  const { data } = await q;
  const byId = new Map(members.map((m) => [m.id, m]));
  return (data ?? []).map((n) => {
    const a = n.author_id ? byId.get(n.author_id) : undefined;
    return {
      id: n.id,
      body: n.body,
      author_id: n.author_id,
      authorName: a ? a.full_name || a.email.split('@')[0] : null,
      authorAvatar: a?.avatar_url ?? null,
      created_at: n.created_at,
      updated_at: n.updated_at,
      edited: n.edited,
      contextLabel: !scope.opportunityId && n.opportunity_id ? (oppNames[n.opportunity_id] ? `on ${oppNames[n.opportunity_id]}` : 'on an opportunity') : null,
    };
  });
}

export type EmailHistoryRow = {
  id: string;
  kind: string;
  status: string;
  status_reason: string | null;
  to_email: string;
  scheduled_for: string;
  sent_at: string | null;
  delivered_at: string | null;
  created_at: string;
  subject: string | null;
  relatedLabel: string | null;
  automation_id: string | null;
};

export async function loadEmailHistory(supabase: Client, scope: Scope, limit = 50): Promise<EmailHistoryRow[]> {
  let q = supabase
    .from('email_jobs')
    .select('id, kind, status, status_reason, to_email, scheduled_for, sent_at, delivered_at, created_at, automation_id, form_key, template_version_id')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (scope.opportunityId) q = q.eq('opportunity_id', scope.opportunityId);
  else if (scope.contactId) q = q.eq('contact_id', scope.contactId);
  const { data: jobs } = await q;
  if (!jobs?.length) return [];
  const ids = jobs.map((j) => j.id);
  const autoIds = [...new Set(jobs.map((j) => j.automation_id).filter((x): x is string => !!x))];
  const tvIds = [...new Set(jobs.map((j) => j.template_version_id).filter((x): x is string => !!x))];
  const [msgs, autos, tvs] = await Promise.all([
    supabase.from('email_messages').select('job_id, subject').in('job_id', ids),
    autoIds.length ? supabase.from('automations').select('id, name').in('id', autoIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    tvIds.length ? supabase.from('email_template_versions').select('id, subject').in('id', tvIds) : Promise.resolve({ data: [] as { id: string; subject: string }[] }),
  ]);
  const subj = new Map((msgs.data ?? []).map((m) => [m.job_id, m.subject]));
  const autoName = new Map((autos.data ?? []).map((a) => [a.id, a.name]));
  const tvSubj = new Map((tvs.data ?? []).map((t) => [t.id, t.subject]));
  return jobs.map((j) => ({
    id: j.id,
    kind: j.kind,
    status: j.status,
    status_reason: j.status_reason,
    to_email: j.to_email,
    scheduled_for: j.scheduled_for,
    sent_at: j.sent_at,
    delivered_at: j.delivered_at,
    created_at: j.created_at,
    automation_id: j.automation_id,
    // Sent emails show the exact subject from the immutable snapshot; unsent ones show the template subject.
    subject: subj.get(j.id) ?? (j.template_version_id ? (tvSubj.get(j.template_version_id) ?? null) : null),
    relatedLabel:
      j.kind === 'automation'
        ? `Automation: ${j.automation_id ? (autoName.get(j.automation_id) ?? 'removed automation') : 'unknown'}`
        : j.kind === 'notification'
          ? 'Team notification'
          : j.kind === 'manual'
            ? 'Sent by the team'
            : j.kind === 'test'
              ? 'Test email'
              : null,
  }));
}

export async function loadEnrollments(supabase: Client, scope: Scope, oppNames: Record<string, string> = {}): Promise<EnrollmentView[]> {
  let q = supabase
    .from('automation_enrollments')
    .select('id, automation_id, status, cancel_reason, created_at, completed_at, canceled_at, opportunity_id')
    .order('created_at', { ascending: false })
    .limit(50);
  if (scope.opportunityId) q = q.eq('opportunity_id', scope.opportunityId);
  else if (scope.contactId) q = q.eq('contact_id', scope.contactId);
  const { data } = await q;
  if (!data?.length) return [];
  const ids = [...new Set(data.map((e) => e.automation_id))];
  const { data: autos } = await supabase.from('automations').select('id, name').in('id', ids);
  const names = new Map((autos ?? []).map((a) => [a.id, a.name]));
  return data.map((e) => ({
    id: e.id,
    automation_id: e.automation_id,
    automationName: names.get(e.automation_id) ?? 'Automation',
    status: e.status,
    cancel_reason: e.cancel_reason,
    created_at: e.created_at,
    completed_at: e.completed_at,
    canceled_at: e.canceled_at,
    opportunityName: !scope.opportunityId && e.opportunity_id ? (oppNames[e.opportunity_id] ?? null) : null,
  }));
}

export async function loadAutomationOptions(supabase: Client): Promise<AutomationOption[]> {
  const { data } = await supabase.from('automations').select('id, name, status').neq('status', 'archived').not('current_version_id', 'is', null).order('name').limit(100);
  return data ?? [];
}

/**
 * Short-lived signed URLs for files visitors attached to form submissions (private bucket).
 * Membership is re-checked before using the service-role client.
 */
export async function signSubmissionFiles(datas: unknown[]): Promise<Record<string, string>> {
  const paths = [...new Set(datas.flatMap((d) => submissionFiles(d)))];
  if (paths.length === 0) return {};
  await assertMember();
  const admin = createAdminClient();
  const out: Record<string, string> = {};
  // One request per file keeps this compatible with every storage backend (files per lead are few).
  await Promise.all(
    paths.map(async (p) => {
      try {
        const r = await admin.storage.from('submissions').createSignedUrl(p, 600);
        if (r.data?.signedUrl) out[p] = r.data.signedUrl;
      } catch {
        // missing file: shown as unavailable
      }
    }),
  );
  return out;
}
