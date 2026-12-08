import Link from 'next/link';
import type { Metadata } from 'next';
import { Download, KanbanSquare } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MemberAvatar, Pagination, Pill, StageDot, StatusBadge } from '@/components/crm/bits';
import { OpportunityBoard } from '@/components/crm/opportunity-board';
import { AddOpportunityButton, CustomizePipelineButton, OpportunitiesToolbar } from '@/components/crm/opportunities-toolbar';
import { ageLabel } from '@/lib/crm/labels';
import { requireMember } from '@/lib/auth';
import { fetchOpportunitiesPage, getActiveMembers, getAllMembers, getBusinessTimezone, getSources, getStages, sp, type OpportunityPageParams } from '@/lib/crm/queries';
import { shiftDate, startOfZonedDate } from '@/lib/crm/dates';
import { memberName, parseStatuses, type OpportunityListRow, type Stage, type TeamMemberLite } from '@/lib/crm/types';
import { formatDate, formatMoney } from '@/lib/format';

export const metadata: Metadata = { title: 'Opportunities' };

const PAGE_SIZE = 25;
const BOARD_LIMIT = 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMember();
  const params = await searchParams;
  const view = sp(params, 'view') === 'list' ? 'list' : 'board';
  const page = Math.max(1, Number(sp(params, 'page') ?? 1) || 1);
  const [tz, stages, members, allMembers, sources] = await Promise.all([getBusinessTimezone(), getStages(), getActiveMembers(), getAllMembers(), getSources()]);

  const from = sp(params, 'from');
  const to = sp(params, 'to');
  const [sortKey, sortDir] = (sp(params, 'sort') ?? 'created:desc').split(':');
  const base: Omit<OpportunityPageParams, 'limit' | 'offset'> = {
    q: sp(params, 'q'),
    statuses: parseStatuses(sp(params, 'status') ?? null),
    assigned: sp(params, 'assigned'),
    source: sp(params, 'source'),
    from: from && DATE_RE.test(from) ? startOfZonedDate(from, tz).toISOString() : undefined,
    to: to && DATE_RE.test(to) ? startOfZonedDate(shiftDate(to, 1), tz).toISOString() : undefined,
  };
  const result =
    view === 'board'
      ? await fetchOpportunitiesPage({ ...base, sort: 'position', limit: BOARD_LIMIT, offset: 0 })
      : await fetchOpportunitiesPage({
          ...base,
          stageId: sp(params, 'stage'),
          sort: (['created', 'value', 'activity', 'name'].includes(sortKey) ? sortKey : 'created') as OpportunityPageParams['sort'],
          dir: sortDir === 'asc' ? 'asc' : 'desc',
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        });
  const byMember = new Map(allMembers.map((m) => [m.id, m]));
  const stageById = new Map(stages.map((s) => [s.id, s]));
  const filtered = ['q', 'assigned', 'source', 'from', 'to', 'stage', 'status'].some((k) => sp(params, k));

  return (
    <>
      <PageHeader
        title="Opportunities"
        description="Potential and active jobs, from first inquiry to paid."
        actions={
          <>
            <Button variant="outline" render={<a href="/admin/settings/data/export/opportunities" download />} nativeButton={false} className="hidden sm:inline-flex">
              <Download /> Export
            </Button>
            <CustomizePipelineButton stages={stages} />
            <AddOpportunityButton stages={stages} members={members} autoOpen={sp(params, 'new') === '1'} />
          </>
        }
      />
      <OpportunitiesToolbar view={view} members={members} sources={sources} stages={stages} />

      {result.error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">Opportunities couldn&apos;t be loaded. Refresh the page to try again.</p>
      ) : view === 'board' ? (
        <>
          {result.total > BOARD_LIMIT && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Showing the first {BOARD_LIMIT.toLocaleString()} of {result.total.toLocaleString()} opportunities. Use the filters or the list view to see the rest.
            </p>
          )}
          {result.total === 0 && !filtered && stages.length > 0 && (
            <p className="mb-3 text-sm text-slate-500">No open opportunities yet. New website inquiries appear in the starred stage automatically.</p>
          )}
          <div className="hidden md:block">
            <OpportunityBoard stages={stages} rows={result.rows} members={members} truncated={result.total > BOARD_LIMIT} />
          </div>
          <MobileGroupedList stages={stages} rows={result.rows} byMember={byMember} />
        </>
      ) : result.rows.length === 0 ? (
        <EmptyState icon={KanbanSquare} title={filtered ? 'No opportunities match these filters' : 'No opportunities yet'} description={filtered ? 'Try a different search or clear the filters.' : 'Website inquiries create opportunities automatically, or add one by hand.'} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                  <TableHead className="pl-4">Opportunity</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="pr-4">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((o) => {
                  const st = stageById.get(o.stage_id);
                  const m = o.assigned_to ? byMember.get(o.assigned_to) : null;
                  return (
                    <TableRow key={o.id} className="relative">
                      <TableCell className="max-w-64 pl-4">
                        <Link href={`/admin/opportunities/${o.id}`} className="block truncate font-medium text-slate-900 after:absolute after:inset-0 hover:text-[#203056]">
                          {o.name}
                        </Link>
                        {o.service && <span className="block truncate text-xs text-slate-500">{o.service}</span>}
                      </TableCell>
                      <TableCell className="max-w-44 truncate text-slate-600">{o.contact_name || o.contact_email || '—'}</TableCell>
                      <TableCell>
                        {st && (
                          <span className="inline-flex items-center gap-1.5 text-slate-700">
                            <StageDot color={st.color} /> <span className="truncate">{st.name}</span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium text-slate-900 tabular-nums">{formatMoney(o.value_cents)}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <MemberAvatar name={m ? memberName(m) : null} avatarUrl={m?.avatar_url} size="xs" />
                          <span className="truncate">{m ? memberName(m) : 'Unassigned'}</span>
                        </span>
                      </TableCell>
                      <TableCell className="max-w-32 truncate text-slate-600">{o.source || '—'}</TableCell>
                      <TableCell className="pr-4 whitespace-nowrap text-slate-600">{formatDate(o.created_at, tz)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white md:hidden">
            {result.rows.map((o) => (
              <MobileRow key={o.id} o={o} stage={stageById.get(o.stage_id)} member={o.assigned_to ? byMember.get(o.assigned_to) : undefined} />
            ))}
          </ul>
          <Pagination page={page} pageSize={PAGE_SIZE} total={result.total} />
        </>
      )}
    </>
  );
}

function MobileRow({ o, stage, member }: { o: OpportunityListRow; stage?: Stage; member?: TeamMemberLite }) {
  return (
    <li>
      <Link href={`/admin/opportunities/${o.id}`} className="block px-4 py-3 active:bg-slate-50">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-slate-500">{o.contact_name || o.contact_email || 'No contact'}</p>
            <p className="truncate font-medium text-slate-900">{o.name}</p>
          </div>
          <span className="shrink-0 font-semibold text-slate-900 tabular-nums">{formatMoney(o.value_cents)}</span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {stage && (
            <span className="inline-flex items-center gap-1">
              <StageDot color={stage.color} className="size-2" /> {stage.name}
            </span>
          )}
          {o.status !== 'open' && <StatusBadge status={o.status} />}
          {o.service && <Pill>{o.service}</Pill>}
          <span>{ageLabel(o.created_at)}</span>
          <MemberAvatar name={member ? memberName(member) : null} avatarUrl={member?.avatar_url} size="xs" className="ml-auto" />
        </div>
      </Link>
    </li>
  );
}

/** Mobile alternative to the board: opportunities grouped by stage. */
function MobileGroupedList({ stages, rows, byMember }: { stages: Stage[]; rows: OpportunityListRow[]; byMember: Map<string, TeamMemberLite> }) {
  return (
    <div className="space-y-4 md:hidden">
      {stages.map((s) => {
        const items = rows.filter((r) => r.stage_id === s.id).sort((a, b) => a.position - b.position || b.created_at.localeCompare(a.created_at));
        const total = items.reduce((t, o) => t + o.value_cents, 0);
        return (
          <details key={s.id} open={items.length > 0} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer items-center justify-between gap-2 px-4 py-3">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <StageDot color={s.color} /> {s.name}
                <span className="rounded-full bg-slate-100 px-1.5 text-xs font-medium text-slate-500">{items.length}</span>
              </span>
              <span className="text-xs text-slate-500 tabular-nums">{formatMoney(total)}</span>
            </summary>
            {items.length === 0 ? (
              <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-400">Nothing here.</p>
            ) : (
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {items.map((o) => (
                  <MobileRow key={o.id} o={o} stage={s} member={o.assigned_to ? byMember.get(o.assigned_to) : undefined} />
                ))}
              </ul>
            )}
          </details>
        );
      })}
    </div>
  );
}
