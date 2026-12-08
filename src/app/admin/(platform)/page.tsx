import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowUpRight, ExternalLink, FileText, KanbanSquare, PencilLine, Plus, UserPlus, Users } from 'lucide-react';
import { PageHeader } from '@/components/admin/page-header';
import { ActivityTimeline, type ActivityEntry } from '@/components/admin/activity-timeline';
import { Button } from '@/components/ui/button';
import { InfoTip, Panel, Pill, StageDot } from '@/components/crm/bits';
import { LeadVolumeChart } from '@/components/crm/dashboard/lead-volume-chart';
import { RangeFilter } from '@/components/crm/dashboard/range-filter';
import { GrowthPanels } from '@/components/crm/dashboard/growth';
import { createClient } from '@/lib/supabase/server';
import { requireMember } from '@/lib/auth';
import { siteUrl } from '@/lib/env';
import { formatMoney, formatRelative, formatDateTime } from '@/lib/format';
import { resolveRange } from '@/lib/crm/dates';
import { getAllMembers, getBusinessTimezone, sp } from '@/lib/crm/queries';
import { formLabel, memberMapOf } from '@/lib/crm/labels';
import { contactDisplayName } from '@/lib/crm/types';

export const metadata: Metadata = { title: 'Dashboard' };

type Metrics = {
  newLeads: number;
  openCount: number;
  openValueCents: number;
  wonCount: number;
  wonValueCents: number;
  cohortCreated: number;
  cohortWon: number;
  cohortLost: number;
  sources: { source: string; count: number }[];
  forms: { form_key: string; count: number }[];
  stages: { id: string; name: string; color: string; position: number; count: number; value_cents: number }[];
};

const ACTIVITY_COLS = 'id, type, summary, created_at, actor_type, actor_id, entity_type, entity_id, contact_id, opportunity_id';
const BUSINESS_TYPES = ['website.published', 'website.restored', 'automation.active', 'automation.disabled', 'automation.archived', 'team.joined', 'team.revoked', 'email.failed', 'email.bounced', 'email.complained', 'import.completed', 'contact.anonymized', 'contact.merged'];

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireMember();
  const params = await searchParams;
  const tz = await getBusinessTimezone();
  const range = resolveRange(sp(params, 'range'), tz, { from: sp(params, 'from'), to: sp(params, 'to') });
  const supabase = await createClient();
  const p_from = range.from.toISOString();
  const p_to = range.to.toISOString();

  const [metricsRes, volumeRes, subsRes, oppActRes, bizActRes, members] = await Promise.all([
    supabase.rpc('dashboard_metrics', { p_from, p_to }),
    supabase.rpc('lead_volume', { p_from, p_to, p_tz: tz, p_bucket: range.bucket }),
    supabase
      .from('form_submissions')
      .select('id, form_key, name, email, phone, service, contact_id, created_at, match_status')
      .eq('is_test', false)
      .order('created_at', { ascending: false })
      .limit(8),
    supabase.from('activity_logs').select(ACTIVITY_COLS).like('type', 'opportunity.%').order('created_at', { ascending: false }).limit(8),
    supabase.from('activity_logs').select(ACTIVITY_COLS).in('type', BUSINESS_TYPES).order('created_at', { ascending: false }).limit(8),
    getAllMembers(),
  ]);

  const m = (metricsRes.data ?? null) as unknown as Metrics | null;
  const volume = (volumeRes.data ?? []).map((r) => ({ bucket: String(r.bucket).slice(0, 10), count: Number(r.count) }));
  const actors = memberMapOf(members);
  const closed = (m?.cohortWon ?? 0) + (m?.cohortLost ?? 0);
  const conversion = closed > 0 ? Math.round(((m?.cohortWon ?? 0) / closed) * 1000) / 10 : null;
  const totalSources = (m?.sources ?? []).reduce((s, x) => s + Number(x.count), 0);
  const totalForms = (m?.forms ?? []).reduce((s, x) => s + Number(x.count), 0);
  const maxStageCount = Math.max(1, ...(m?.stages ?? []).map((s) => Number(s.count)));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${range.label} · ${tz.replace(/_/g, ' ')} time`}
        actions={<RangeFilter range={range.key} from={range.fromDate} to={range.toDate} />}
      />

      {metricsRes.error && (
        <p className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">The dashboard numbers couldn&apos;t be loaded. Refresh the page to try again.</p>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        <Button size="sm" render={<Link href="/admin/contacts?new=1" />} nativeButton={false}>
          <UserPlus /> Add contact
        </Button>
        <Button size="sm" variant="outline" render={<Link href="/admin/opportunities?new=1" />} nativeButton={false}>
          <Plus /> Add opportunity
        </Button>
        <Button size="sm" variant="outline" render={<Link href="/admin/contacts?sort=created" />} nativeButton={false}>
          <Users /> View recent leads
        </Button>
        <Button size="sm" variant="outline" render={<a href={siteUrl()} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
          <ExternalLink /> View website
        </Button>
        <Button size="sm" variant="outline" render={<Link href="/admin/sites/content" />} nativeButton={false}>
          <PencilLine /> Edit website
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Metric label="New leads" value={(m?.newLeads ?? 0).toLocaleString()} tip="Website form submissions received in this period. Test submissions are not counted." />
        <Metric label="Open opportunities" value={(m?.openCount ?? 0).toLocaleString()} tip="Opportunities whose status is Open right now (not won, lost or archived). Not affected by the date filter." />
        <Metric label="Open pipeline value" value={formatMoney(m?.openValueCents ?? 0)} tip="Total recorded value of all open opportunities right now. Not affected by the date filter." />
        <Metric
          label="Won value"
          value={formatMoney(m?.wonValueCents ?? 0)}
          sub={`${m?.wonCount ?? 0} won`}
          tip="Recorded value of opportunities marked won in this period — not accounting revenue"
        />
        <Metric
          label="Conversion rate"
          value={conversion === null ? 'Not enough data' : `${conversion}%`}
          small={conversion === null}
          sub={closed > 0 ? `${m?.cohortWon ?? 0} won of ${closed} closed` : undefined}
          tip="Of the opportunities created in this period that have since been closed, the share marked won: won ÷ (won + lost). Still-open opportunities are not counted."
          className="col-span-2 lg:col-span-1"
        />
      </div>

      <GrowthPanels from={p_from} to={p_to} tz={tz} rangeLabel={range.label} />

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Lead volume"
          description={`Website leads per ${range.bucket} · ${(m?.newLeads ?? 0).toLocaleString()} total`}
        >
          {volume.length === 0 || volume.every((v) => v.count === 0) ? (
            <Empty icon={FileText} text="No website leads in this period." />
          ) : (
            <LeadVolumeChart data={volume} bucket={range.bucket} />
          )}
        </Panel>

        <Panel title="Lead sources" description="Where new opportunities came from in this period">
          {(m?.sources ?? []).length === 0 ? (
            <Empty text="No new opportunities in this period." />
          ) : (
            <ul className="space-y-2.5">
              {(m?.sources ?? []).map((s) => (
                <BarRow key={s.source} label={s.source} count={Number(s.count)} total={totalSources} />
              ))}
            </ul>
          )}
          {(m?.forms ?? []).length > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-2.5 text-xs font-medium tracking-wide text-slate-500 uppercase">By form</p>
              <ul className="space-y-2.5">
                {(m?.forms ?? []).map((f) => (
                  <BarRow key={f.form_key} label={formLabel(f.form_key)} count={Number(f.count)} total={totalForms} />
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel
          title="Pipeline"
          description="Open opportunities by stage"
          actions={
            <Link href="/admin/opportunities" className="inline-flex items-center gap-1 text-xs font-medium text-[#203056] hover:underline">
              Open board <ArrowUpRight className="size-3.5" />
            </Link>
          }
        >
          {(m?.stages ?? []).length === 0 ? (
            <Empty icon={KanbanSquare} text="No pipeline stages yet." />
          ) : (
            <ul className="-mx-2 space-y-0.5">
              {(m?.stages ?? []).map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/opportunities?view=list&stage=${s.id}`} className="group block rounded-lg px-2 py-2 hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <StageDot color={s.color} />
                        <span className="truncate text-slate-800 group-hover:text-[#203056]">{s.name}</span>
                      </span>
                      <span className="shrink-0 text-slate-500 tabular-nums">
                        {Number(s.count)} · {formatMoney(Number(s.value_cents))}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${(Number(s.count) / maxStageCount) * 100}%`, backgroundColor: s.color, opacity: 0.75 }} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Recent form submissions"
          className="lg:col-span-2"
          bodyClassName="p-0 sm:p-0"
          actions={
            <Link href="/admin/contacts?sort=created" className="inline-flex items-center gap-1 text-xs font-medium text-[#203056] hover:underline">
              All contacts <ArrowUpRight className="size-3.5" />
            </Link>
          }
        >
          {(subsRes.data ?? []).length === 0 ? (
            <div className="p-5">
              <Empty icon={FileText} text="No form submissions yet. New website inquiries will appear here." />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {(subsRes.data ?? []).map((s) => {
                const inner = (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{contactDisplayName({ full_name: s.name, email: s.email, phone: s.phone })}</p>
                      <p className="truncate text-xs text-slate-500">
                        {formLabel(s.form_key)}
                        {s.service ? ` · ${s.service}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {s.match_status === 'conflict' && <Pill tone="amber">Needs review</Pill>}
                      <time className="text-xs text-slate-500" dateTime={s.created_at} title={formatDateTime(s.created_at, tz)}>
                        {formatRelative(s.created_at, tz)}
                      </time>
                    </div>
                  </div>
                );
                return (
                  <li key={s.id}>
                    {s.contact_id ? (
                      <Link href={`/admin/contacts/${s.contact_id}#submissions`} className="block hover:bg-slate-50">
                        {inner}
                      </Link>
                    ) : (
                      inner
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Recent opportunity activity">
          <ActivityTimeline entries={(oppActRes.data ?? []) as ActivityEntry[]} actors={actors} tz={tz} showLinks emptyText="No opportunity activity yet." />
        </Panel>
        <Panel
          title="Important business activity"
          actions={
            <Link href="/admin/settings/activity" className="inline-flex items-center gap-1 text-xs font-medium text-[#203056] hover:underline">
              Full history <ArrowUpRight className="size-3.5" />
            </Link>
          }
        >
          <ActivityTimeline entries={(bizActRes.data ?? []) as ActivityEntry[]} actors={actors} tz={tz} showLinks emptyText="Website publishes, automation changes, team changes and email problems will appear here." />
        </Panel>
      </div>
    </>
  );
}

function Metric({ label, value, tip, sub, small, className }: { label: string; value: string; tip: string; sub?: string; small?: boolean; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className ?? ''}`}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {label}
        <InfoTip label={`About ${label}`}>{tip}</InfoTip>
      </div>
      <p className={small ? 'mt-2 text-base font-medium text-slate-400' : 'mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums'}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

function BarRow({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <li>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="truncate text-slate-700">{label}</span>
        <span className="shrink-0 text-slate-500 tabular-nums">
          {count} <span className="text-slate-400">({pct}%)</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#203056]/70" style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

function Empty({ text, icon: Icon }: { text: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      {Icon && <Icon className="mb-2 size-6 text-slate-300" />}
      <p className="text-sm text-slate-500">{text}</p>
    </div>
  );
}
