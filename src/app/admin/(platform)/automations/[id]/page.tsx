import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/admin/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SentEmailPreviewButton } from '@/components/email/sent-email-preview';
import { JobStatusBadge } from '@/components/email/status-badge';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/format';
import { AUTOMATION_STATUS, type AutomationForm, type EditorStep, type StoredStep } from '@/lib/email/automation';
import { loadEditorSupport, loadForms, pageOf, PAGE_SIZE } from '@/lib/email/page-data';
import { versionToContent } from '@/lib/email/templates';
import { cn } from '@/lib/utils';
import { AutomationEditor } from './automation-editor';
import { ManualEnroll, UnenrollButton, StatusControls } from './tabs-client';
import { Pager } from '@/components/email/pager';

export const metadata = { title: 'Automation' };

const TABS = [
  { key: 'setup', label: 'Setup' },
  { key: 'enrollments', label: 'Enrollments' },
  { key: 'history', label: 'Delivery history' },
  { key: 'enroll', label: 'Manual enroll' },
] as const;

export default async function AutomationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; page?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const member = await requireMember();
  const db = await createClient();
  const { data: a } = await db.from('automations').select('*').eq('id', id).maybeSingle();
  if (!a) notFound();
  const tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as (typeof TABS)[number]['key']) : 'setup';
  const page = pageOf(sp.page);
  const st = AUTOMATION_STATUS[a.status] ?? AUTOMATION_STATUS.draft;
  const { count: activeCount } = await db.from('automation_enrollments').select('id', { count: 'exact', head: true }).eq('automation_id', id).eq('status', 'active');

  let body: React.ReactNode = null;
  if (tab === 'setup') {
    const [support, forms, { data: stages }, version] = await Promise.all([
      loadEditorSupport(db),
      loadForms(db),
      db.from('pipeline_stages').select('id, name').is('archived_at', null).order('position'),
      a.current_version_id ? db.from('automation_versions').select('version, steps, created_at').eq('id', a.current_version_id).single().then((r) => r.data) : Promise.resolve(null),
    ]);
    const stored = (version?.steps ?? []) as StoredStep[];
    const tvIds = stored.filter((s): s is Extract<StoredStep, { type: 'email' }> => s.type === 'email').map((s) => s.templateVersionId);
    const { data: tvs } = tvIds.length ? await db.from('email_template_versions').select('*').in('id', tvIds) : { data: [] };
    const tvMap = new Map((tvs ?? []).map((v) => [v.id, v]));
    const steps: EditorStep[] = stored.flatMap((s): EditorStep[] => {
      if (s.type === 'wait') return [s];
      const v = tvMap.get(s.templateVersionId);
      return v ? [{ id: s.id, type: 'email', templateId: s.templateId, content: versionToContent(v, s.category) }] : [];
    });
    const form: AutomationForm = {
      id: a.id,
      name: a.name,
      triggerType: a.trigger_type as AutomationForm['triggerType'],
      triggerFormKey: a.trigger_form_key,
      triggerStageId: a.trigger_stage_id,
      allowReenrollment: a.allow_reenrollment,
      cancelOnStageIds: a.cancel_on_stage_ids ?? [],
      cancelOnWon: a.cancel_on_won,
      cancelOnLost: a.cancel_on_lost,
      cancelOnArchived: a.cancel_on_archived,
      steps,
    };
    body = (
      <AutomationEditor
        initial={form}
        readOnly={a.status === 'archived'}
        versionLabel={version ? `Version ${version.version} · saved ${formatDateTime(version.created_at)}` : 'Not saved yet'}
        activeEnrollments={activeCount ?? 0}
        forms={forms}
        stages={stages ?? []}
        members={support.members}
        currentMemberId={member.id}
        defaults={support.defaults}
        mailingAddressMissing={!support.mailingAddress}
      />
    );
  } else if (tab === 'enrollments') {
    const { data: rows, count } = await db
      .from('automation_enrollments')
      .select('id, status, cancel_reason, created_at, completed_at, canceled_at, trigger_type, contact_id, automation_version_id, contacts(full_name, email), automation_versions(version)', { count: 'exact' })
      .eq('automation_id', id)
      .order('created_at', { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    body = !rows?.length ? (
      <EmptyState title="No one has been enrolled yet" description="People appear here when the trigger happens or when you enroll them manually." />
    ) : (
      <>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Enrolled</TableHead>
                <TableHead className="hidden md:table-cell">Version</TableHead>
                <TableHead className="hidden lg:table-cell">Details</TableHead>
                <TableHead className="w-24"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => {
                const c = e.contacts as unknown as { full_name: string | null; email: string | null } | null;
                const v = e.automation_versions as unknown as { version: number } | null;
                return (
                  <TableRow key={e.id}>
                    <TableCell>
                      <Link href={`/admin/contacts/${e.contact_id}`} className="font-medium text-slate-900 hover:underline">{c?.full_name || c?.email || 'Contact'}</Link>
                      <div className="text-xs text-slate-500">{c?.email}</div>
                    </TableCell>
                    <TableCell><EnrollmentBadge status={e.status} /></TableCell>
                    <TableCell className="hidden md:table-cell">{formatDateTime(e.created_at)}</TableCell>
                    <TableCell className="hidden md:table-cell">{v ? `v${v.version}` : '—'}</TableCell>
                    <TableCell className="hidden whitespace-normal text-slate-500 lg:table-cell">{e.status === 'canceled' ? `${e.cancel_reason ?? 'Canceled'} · ${formatDateTime(e.canceled_at)}` : e.status === 'completed' ? `Finished ${formatDateTime(e.completed_at)}` : `Started by ${e.trigger_type === 'manual' ? 'manual enrollment' : e.trigger_type === 'stage_entered' ? 'stage change' : 'form submission'}`}</TableCell>
                    <TableCell>{e.status === 'active' && <UnenrollButton enrollmentId={e.id} automationId={id} name={c?.full_name || c?.email || 'this contact'} />}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <Pager page={page} total={count ?? 0} base={`/admin/automations/${id}?tab=enrollments`} />
      </>
    );
  } else if (tab === 'history') {
    const { data: rows, count } = await db
      .from('email_jobs')
      .select('id, status, status_reason, last_error, to_email, scheduled_for, sent_at, step_index, contact_id', { count: 'exact' })
      .eq('automation_id', id)
      .order('scheduled_for', { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    body = !rows?.length ? (
      <EmptyState title="No emails yet" description="Emails scheduled or sent by this automation appear here." />
    ) : (
      <>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recipient</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Scheduled</TableHead>
                <TableHead className="hidden md:table-cell">Sent</TableHead>
                <TableHead className="w-32"><span className="sr-only">Preview</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="max-w-[260px] whitespace-normal">
                    {j.contact_id ? <Link className="hover:underline" href={`/admin/contacts/${j.contact_id}`}>{j.to_email}</Link> : j.to_email}
                    {(j.status_reason || j.last_error) && <div className="text-xs text-slate-500">{j.status_reason || j.last_error}</div>}
                  </TableCell>
                  <TableCell><JobStatusBadge status={j.status} /></TableCell>
                  <TableCell className="hidden md:table-cell">{formatDateTime(j.scheduled_for)}</TableCell>
                  <TableCell className="hidden md:table-cell">{formatDateTime(j.sent_at)}</TableCell>
                  <TableCell><SentEmailPreviewButton jobId={j.id} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Pager page={page} total={count ?? 0} base={`/admin/automations/${id}?tab=history`} />
      </>
    );
  } else {
    body = <ManualEnroll automationId={id} disabled={a.status === 'archived' || !a.current_version_id} />;
  }

  return (
    <>
      <Link href="/admin/automations" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ChevronLeft className="size-4" /> Automations</Link>
      <PageHeader
        title={a.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-medium ring-1 ring-inset', st.className)}>{st.label}</span>
            <span>{activeCount ?? 0} in progress</span>
          </span>
        }
        actions={<StatusControls id={a.id} name={a.name} status={a.status} />}
      />
      <nav aria-label="Automation sections" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === 'setup' ? `/admin/automations/${id}` : `/admin/automations/${id}?tab=${t.key}`}
            aria-current={tab === t.key ? 'page' : undefined}
            className={cn('-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-900', tab === t.key && 'border-[#203056] text-[#203056]')}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {body}
    </>
  );
}

function EnrollmentBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: 'bg-blue-50 text-blue-700 ring-blue-200',
    completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    canceled: 'bg-slate-100 text-slate-500 ring-slate-200',
  };
  const label: Record<string, string> = { active: 'In progress', completed: 'Completed', canceled: 'Canceled' };
  return <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-medium ring-1 ring-inset', map[status])}>{label[status] ?? status}</span>;
}
