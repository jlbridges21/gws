import Link from 'next/link';
import type { Metadata } from 'next';
import { Download, Upload, Users } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MemberAvatar, Pagination, Pill } from '@/components/crm/bits';
import { AddContactButton, ContactsToolbar } from '@/components/crm/contacts-toolbar';
import { requireMember } from '@/lib/auth';
import { fetchContactsPage, getActiveMembers, getAllMembers, getBusinessTimezone, getSources, sp } from '@/lib/crm/queries';
import { contactDisplayName, memberName } from '@/lib/crm/types';
import { formatDate, formatRelative } from '@/lib/format';
import { displayPhone } from '@/lib/phone';

export const metadata: Metadata = { title: 'Contacts' };

const PAGE_SIZE = 25;

export default async function ContactsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMember();
  const params = await searchParams;
  const page = Math.max(1, Number(sp(params, 'page') ?? 1) || 1);
  const sortRaw = sp(params, 'sort');
  const sort = sortRaw === 'name' || sortRaw === 'activity' ? sortRaw : 'created';
  const dir = (sp(params, 'dir') ?? (sort === 'name' ? 'asc' : 'desc')) === 'asc' ? 'asc' : 'desc';

  const [result, members, allMembers, sources, tz] = await Promise.all([
    fetchContactsPage({
      q: sp(params, 'q'),
      source: sp(params, 'source'),
      assigned: sp(params, 'assigned'),
      hasOpen: sp(params, 'open') === '1',
      archived: sp(params, 'archived') === '1',
      needsReview: sp(params, 'review') === '1',
      sort,
      dir,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    getActiveMembers(),
    getAllMembers(),
    getSources(),
    getBusinessTimezone(),
  ]);
  const byId = new Map(allMembers.map((m) => [m.id, m]));
  const filtered = ['q', 'source', 'assigned', 'open', 'archived', 'review'].some((k) => sp(params, k));

  return (
    <>
      <PageHeader
        title="Contacts"
        description="Everyone who has contacted the business or been added by the team."
        actions={
          <>
            <Button variant="outline" render={<Link href="/admin/settings/data?import=contacts" />} nativeButton={false}>
              <Upload /> Import
            </Button>
            <Button variant="outline" render={<a href="/admin/settings/data/export/contacts" download />} nativeButton={false}>
              <Download /> Export
            </Button>
            <AddContactButton members={members} autoOpen={sp(params, 'new') === '1'} />
          </>
        }
      />
      <ContactsToolbar members={members} sources={sources} />

      {result.error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">Contacts couldn&apos;t be loaded. Refresh the page to try again.</p>
      ) : result.rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={filtered ? 'No contacts match these filters' : 'No contacts yet'}
          description={filtered ? 'Try a different search or clear the filters.' : 'Website inquiries create contacts automatically. You can also add one by hand or import a CSV file.'}
        />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                  <TableHead className="pl-4">Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Lead source</TableHead>
                  <TableHead className="text-right">Opportunities</TableHead>
                  <TableHead>Assigned</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="pr-4">Last activity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((c) => {
                  const assigned = c.assigned_to ? byId.get(c.assigned_to) : null;
                  return (
                    <TableRow key={c.id} className="relative">
                      <TableCell className="max-w-56 pl-4">
                        <Link href={`/admin/contacts/${c.id}`} className="font-medium text-slate-900 after:absolute after:inset-0 hover:text-[#203056]">
                          <span className="block truncate">{contactDisplayName(c)}</span>
                        </Link>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {c.needs_review && <Pill tone="amber">Needs review</Pill>}
                          {c.anonymized_at ? <Pill>Data deleted</Pill> : c.archived_at && <Pill>Archived</Pill>}
                          {c.company && <span className="truncate text-xs text-slate-500">{c.company}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-52 truncate text-slate-600">{c.email || <span className="text-slate-300">—</span>}</TableCell>
                      <TableCell className="whitespace-nowrap text-slate-600">{c.phone ? displayPhone(c.phone) : <span className="text-slate-300">—</span>}</TableCell>
                      <TableCell className="max-w-40 truncate text-slate-600">{c.source || <span className="text-slate-300">—</span>}</TableCell>
                      <TableCell className="text-right text-slate-600 tabular-nums">
                        {c.opportunity_count}
                        {c.open_count > 0 && <span className="ml-1 text-xs text-sky-700">({c.open_count} open)</span>}
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <MemberAvatar name={assigned ? memberName(assigned) : null} avatarUrl={assigned?.avatar_url} size="xs" />
                          <span className="truncate">{assigned ? memberName(assigned) : 'Unassigned'}</span>
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-slate-600">{formatDate(c.created_at, tz)}</TableCell>
                      <TableCell className="pr-4 whitespace-nowrap text-slate-600">{formatRelative(c.last_activity_at, tz)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile stacked rows */}
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white md:hidden">
            {result.rows.map((c) => {
              const assigned = c.assigned_to ? byId.get(c.assigned_to) : null;
              return (
                <li key={c.id}>
                  <Link href={`/admin/contacts/${c.id}`} className="block px-4 py-3 active:bg-slate-50">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{contactDisplayName(c)}</p>
                        <p className="truncate text-sm text-slate-500">{[c.email, c.phone ? displayPhone(c.phone) : null].filter(Boolean).join(' · ') || 'No contact info'}</p>
                      </div>
                      <MemberAvatar name={assigned ? memberName(assigned) : null} avatarUrl={assigned?.avatar_url} size="sm" />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      {c.needs_review && <Pill tone="amber">Needs review</Pill>}
                      {c.archived_at && <Pill>Archived</Pill>}
                      {c.source && <Pill>{c.source}</Pill>}
                      <span>
                        {c.opportunity_count} opportunit{c.opportunity_count === 1 ? 'y' : 'ies'}
                      </span>
                      <span>· {formatRelative(c.last_activity_at, tz)}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pagination page={page} pageSize={PAGE_SIZE} total={result.total} />
        </>
      )}
    </>
  );
}
