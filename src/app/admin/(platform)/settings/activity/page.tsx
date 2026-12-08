import Link from 'next/link';
import type { Metadata } from 'next';
import { Activity, Download } from 'lucide-react';
import { EmptyState } from '@/components/admin/page-header';
import { actorLabel, type ActivityEntry } from '@/components/admin/activity-timeline';
import { Button } from '@/components/ui/button';
import { Pagination, Pill } from '@/components/crm/bits';
import { ActivityFilters } from '@/components/crm/activity-filters';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getAllMembers, getBusinessTimezone, sp } from '@/lib/crm/queries';
import { ACTIVITY_GROUPS, activityEntityHref, activityGroupOf } from '@/lib/crm/activity-types';
import { memberMapOf } from '@/lib/crm/labels';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Activity · Settings' };

const PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ActivitySettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMember();
  const params = await searchParams;
  const page = Math.max(1, Number(sp(params, 'page') ?? 1) || 1);
  const group = ACTIVITY_GROUPS.find((g) => g.key === sp(params, 'group'));
  const actor = sp(params, 'actor');
  const supabase = await createClient();
  const [tz, members] = await Promise.all([getBusinessTimezone(), getAllMembers()]);

  let q = supabase
    .from('activity_logs')
    .select('id, type, summary, created_at, actor_type, actor_id, entity_type, entity_id, contact_id, opportunity_id', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (group) q = q.or(group.prefixes.map((p) => `type.like.${p}*`).join(','));
  if (actor === 'system' || actor === 'visitor') q = q.eq('actor_type', actor);
  else if (actor && UUID.test(actor)) q = q.eq('actor_id', actor);
  const { data, count, error } = await q;
  const entries = (data ?? []) as ActivityEntry[];
  const actors = memberMapOf(members);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Activity history</h2>
          <p className="text-sm text-slate-500">Everything that happened in the platform, newest first. History can’t be edited or deleted. Times in {tz.replace(/_/g, ' ')}.</p>
        </div>
        <Button variant="outline" size="sm" render={<a href="/admin/settings/data/export/activity" download />} nativeButton={false}>
          <Download /> Export
        </Button>
      </div>
      <ActivityFilters members={members} />
      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">Activity couldn&apos;t be loaded. Refresh the page to try again.</p>
      ) : entries.length === 0 ? (
        <EmptyState icon={Activity} title="No activity found" description={group || actor ? 'Try different filters.' : 'Activity appears here as your team and website visitors use the platform.'} />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-100">
              {entries.map((e) => {
                const g = activityGroupOf(e.type);
                const href = activityEntityHref(e);
                return (
                  <li key={e.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                    <time className="w-40 shrink-0 text-xs text-slate-500 tabular-nums" dateTime={e.created_at}>
                      {formatDateTime(e.created_at, tz)}
                    </time>
                    <div className="w-28 shrink-0">{g ? <Pill>{g.label}</Pill> : <Pill>Other</Pill>}</div>
                    <p className="min-w-0 flex-1 text-sm text-slate-900">
                      {href ? (
                        <Link href={href} className="hover:text-[#203056] hover:underline">
                          {e.summary}
                        </Link>
                      ) : (
                        e.summary
                      )}
                    </p>
                    <span className="shrink-0 text-xs text-slate-500">{actorLabel(e, actors)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
        </>
      )}
    </div>
  );
}
