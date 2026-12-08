import Link from 'next/link';
import { Workflow } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/admin/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { createClient } from '@/lib/supabase/server';
import { formatRelative } from '@/lib/format';
import { AUTOMATION_STATUS, triggerSummary, type StoredStep } from '@/lib/email/automation';
import { loadForms } from '@/lib/email/page-data';
import { cn } from '@/lib/utils';
import { AutomationRowActions, CreateAutomationButton } from './list-client';

export const metadata = { title: 'Automations' };

export default async function AutomationsPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const { archived } = await searchParams;
  const showArchived = archived === '1';
  const db = await createClient();
  let q = db.from('automations').select('id, name, status, trigger_type, trigger_form_key, trigger_stage_id, current_version_id, updated_at').order('updated_at', { ascending: false });
  q = showArchived ? q.eq('status', 'archived') : q.neq('status', 'archived');
  const [{ data: automations }, forms, { data: stages }] = await Promise.all([q, loadForms(db), db.from('pipeline_stages').select('id, name')]);
  const list = automations ?? [];
  const versionIds = list.map((a) => a.current_version_id).filter((x): x is string => !!x);
  const [{ data: versions }, { data: enrollments }] = await Promise.all([
    versionIds.length ? db.from('automation_versions').select('id, steps').in('id', versionIds) : Promise.resolve({ data: [] as { id: string; steps: unknown }[] }),
    list.length ? db.from('automation_enrollments').select('automation_id').eq('status', 'active').in('automation_id', list.map((a) => a.id)) : Promise.resolve({ data: [] as { automation_id: string }[] }),
  ]);
  const emailCount = new Map((versions ?? []).map((v) => [v.id, ((v.steps ?? []) as StoredStep[]).filter((s) => s.type === 'email').length]));
  const activeCount = new Map<string, number>();
  (enrollments ?? []).forEach((e) => activeCount.set(e.automation_id, (activeCount.get(e.automation_id) ?? 0) + 1));
  const formNames = Object.fromEntries(forms.map((f) => [f.key, f.name]));
  const stageNames = Object.fromEntries((stages ?? []).map((s) => [s.id, s.name]));

  return (
    <>
      <PageHeader
        title="Automations"
        description="Emails that go out automatically after a form submission, a pipeline change, or when you enroll someone."
        actions={<CreateAutomationButton />}
      />
      <div className="mb-4 flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
        <p>Turning an automation off stops new enrollments and cancels emails that haven’t been sent. Turning it back on won’t resend them.</p>
        <Link href={showArchived ? '/admin/automations' : '/admin/automations?archived=1'} className="shrink-0 font-medium text-[#203056] hover:underline">
          {showArchived ? 'Show current automations' : 'Show archived'}
        </Link>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Workflow} title={showArchived ? 'No archived automations' : 'No automations yet'} description={showArchived ? undefined : 'Create one to send emails automatically.'} action={showArchived ? undefined : <CreateAutomationButton />} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Trigger</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden sm:table-cell">Emails</TableHead>
                <TableHead className="hidden lg:table-cell">In progress</TableHead>
                <TableHead className="hidden lg:table-cell">Updated</TableHead>
                <TableHead className="w-10"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((a) => {
                const st = AUTOMATION_STATUS[a.status] ?? AUTOMATION_STATUS.draft;
                return (
                  <TableRow key={a.id}>
                    <TableCell className="max-w-[280px]">
                      <Link href={`/admin/automations/${a.id}`} className="font-medium text-slate-900 hover:underline">{a.name}</Link>
                      <div className="mt-0.5 text-xs text-slate-500 md:hidden">{triggerSummary(a, formNames, stageNames)}</div>
                    </TableCell>
                    <TableCell className="hidden whitespace-normal text-slate-600 md:table-cell">{triggerSummary(a, formNames, stageNames)}</TableCell>
                    <TableCell><span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-medium ring-1 ring-inset', st.className)}>{st.label}</span></TableCell>
                    <TableCell className="hidden sm:table-cell">{a.current_version_id ? emailCount.get(a.current_version_id) ?? 0 : 0}</TableCell>
                    <TableCell className="hidden lg:table-cell">{activeCount.get(a.id) ?? 0}</TableCell>
                    <TableCell className="hidden text-slate-500 lg:table-cell">{formatRelative(a.updated_at)}</TableCell>
                    <TableCell><AutomationRowActions id={a.id} name={a.name} status={a.status} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
