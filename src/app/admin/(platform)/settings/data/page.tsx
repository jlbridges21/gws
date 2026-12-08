import type { Metadata } from 'next';
import { Activity, Database, Download, FileText, KanbanSquare, NotebookPen, Users } from 'lucide-react';
import { Panel, Pill } from '@/components/crm/bits';
import { ImportWizard } from '@/components/crm/import-wizard';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getActiveMembers, getAllMembers, getBusinessTimezone, getStages, sp } from '@/lib/crm/queries';
import { memberMapOf } from '@/lib/crm/labels';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Data · Settings' };

const EXPORTS = [
  { kind: 'contacts', label: 'Contacts', icon: Users, help: 'Everyone in your contact list, including archived contacts.' },
  { kind: 'opportunities', label: 'Opportunities', icon: KanbanSquare, help: 'All opportunities with stage, status and value.' },
  { kind: 'submissions', label: 'Form submissions', icon: FileText, help: 'Every website inquiry with all submitted fields.' },
  { kind: 'notes', label: 'Notes', icon: NotebookPen, help: 'Internal notes on contacts and opportunities.' },
  { kind: 'activity', label: 'Activity history', icon: Activity, help: 'The full history of changes and events.' },
];

export default async function DataSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMember();
  const params = await searchParams;
  const supabase = await createClient();
  const [tz, members, allMembers, stages, batchesRes] = await Promise.all([
    getBusinessTimezone(),
    getActiveMembers(),
    getAllMembers(),
    getStages(),
    supabase.from('import_batches').select('id, kind, filename, status, total_rows, created_count, updated_count, skipped_count, error_count, created_by, created_at').order('created_at', { ascending: false }).limit(20),
  ]);
  const who = memberMapOf(allMembers);
  const batches = batchesRes.data ?? [];

  return (
    <div className="space-y-6">
      <Panel id="import" title="Import from CSV" description="Bring in contacts and opportunities from GoHighLevel or another system. Imports never send emails or start automations.">
        <ImportWizard initialKind={sp(params, 'import') === 'opportunities' ? 'opportunities' : 'contacts'} members={members} stages={stages} tz={tz} />
      </Panel>

      <Panel title="Import history" bodyClassName="p-0 sm:p-0">
        {batches.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500">No imports yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs whitespace-nowrap text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium sm:px-5">File</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">By</th>
                  <th className="px-3 py-2 text-right font-medium">Added</th>
                  <th className="px-3 py-2 text-right font-medium">Updated</th>
                  <th className="px-3 py-2 text-right font-medium">Skipped</th>
                  <th className="px-4 py-2 text-right font-medium sm:px-5">Problems</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="max-w-60 truncate px-4 py-2.5 text-slate-900 sm:px-5">
                      {b.filename ?? 'Unnamed file'}
                      {b.status !== 'completed' && (
                        <Pill tone={b.status === 'failed' ? 'rose' : 'sky'} className="ml-2">
                          {b.status === 'failed' ? 'Stopped early' : 'In progress'}
                        </Pill>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 capitalize">{b.kind}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{formatDateTime(b.created_at, tz)}</td>
                    <td className="px-3 py-2.5 text-slate-600">{b.created_by ? (who[b.created_by] ?? '—') : '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{b.created_count.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{b.updated_count.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{b.skipped_count.toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap sm:px-5">
                      {b.error_count > 0 ? (
                        <a href={`/admin/settings/data/export/import-errors?batch=${b.id}`} className="inline-flex items-center gap-1 text-[#203056] hover:underline" download>
                          {b.error_count.toLocaleString()} <Download className="size-3.5" />
                        </a>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Export" description="Download your data as spreadsheet-friendly CSV files. Times are shown in your business time zone.">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORTS.map((e) => (
            <li key={e.kind}>
              <a href={`/admin/settings/data/export/${e.kind}`} download className="flex h-full items-start gap-3 rounded-lg border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50">
                <e.icon className="mt-0.5 size-4 shrink-0 text-slate-500" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-900">{e.label}</span>
                  <span className="block text-xs text-slate-500">{e.help}</span>
                </span>
                <Download className="mt-0.5 size-4 shrink-0 text-[#203056]" />
              </a>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Backups">
        <div className="flex items-start gap-3">
          <Database className="mt-0.5 size-5 shrink-0 text-slate-400" />
          <div className="text-sm text-slate-600">
            <p>
              The database is backed up automatically by the hosting provider. Exports above are a handy extra copy, but they are not a full backup. How backups work and how to restore one is written down in{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-800">docs/BACKUPS.md</code> in the project files — ask whoever maintains the website if you need a restore.
            </p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
