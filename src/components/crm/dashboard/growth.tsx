import Link from 'next/link';
import { MessageSquare, Phone, Target, Timer } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { formatMoney } from '@/lib/format';
import { Panel } from '@/components/crm/bits';
import { MarkContactedButton } from './mark-contacted-button';

type Breakdown = {
  byService: { label: string; count: number; value_cents: number }[];
  bySource: { label: string; leads: number; won: number; lost: number; value_cents: number }[];
  avgJobCents: number;
  yearWonCents: number;
};

const ageText = (mins: number) => (mins < 60 ? `${mins} min` : mins < 1440 ? `${Math.floor(mins / 60)} hr${mins % 60 ? ` ${mins % 60} min` : ''}` : `${Math.floor(mins / 1440)} day${mins >= 2880 ? 's' : ''}`);
const minutesSince = (iso: string, now: number) => Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
const nowMs = () => Date.now();
const dayOfYearFraction = (tz: string) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const y = get('year');
  const start = Date.UTC(y, 0, 1);
  const today = Date.UTC(y, get('month') - 1, get('day'));
  const days = (Date.UTC(y + 1, 0, 1) - start) / 86400000;
  return { year: y, fraction: ((today - start) / 86400000 + 1) / days };
};

/** Growth widgets: revenue goal pace, speed-to-lead queue, revenue by service and source. */
export async function GrowthPanels({ from, to, tz, rangeLabel }: { from: string; to: string; tz: string; rangeLabel: string }) {
  const supabase = await createClient();
  const [settingsRes, breakdownRes, waitingRes] = await Promise.all([
    supabase.from('business_settings').select('annual_revenue_goal_cents, speed_to_lead_minutes').single(),
    supabase.rpc('revenue_breakdown', { p_from: from, p_to: to }),
    supabase.rpc('uncontacted_leads', { p_limit: 6 }),
  ]);
  const goal = settingsRes.data?.annual_revenue_goal_cents ?? null;
  const target = settingsRes.data?.speed_to_lead_minutes ?? 60;
  const b = (breakdownRes.data ?? { byService: [], bySource: [], avgJobCents: 0, yearWonCents: 0 }) as unknown as Breakdown;
  const waiting = waitingRes.data ?? [];
  const now = nowMs();
  const { year, fraction } = dayOfYearFraction(tz);
  const won = Number(b.yearWonCents) || 0;
  const pct = goal ? Math.min(100, (won / goal) * 100) : 0;
  const expected = goal ? goal * fraction : 0;
  const diff = Math.round((won - expected) / 100) * 100;
  const maxService = Math.max(1, ...b.byService.map((s) => Number(s.value_cents)));

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <Panel title={<span className="flex items-center gap-2"><Target className="size-4 text-slate-400" />{year} revenue goal</span>} description="Won value this year (recorded on opportunities marked won).">
        {goal ? (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-semibold tabular-nums">{formatMoney(won)}</span>
              <span className="text-sm text-slate-500">of {formatMoney(goal)}</span>
            </div>
            <div className="relative h-3 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress toward revenue goal">
              <div className="h-full rounded-full bg-[#203056]" style={{ width: `${pct}%` }} />
              <div className="absolute top-0 h-full w-0.5 bg-amber-500" style={{ left: `${Math.min(100, fraction * 100)}%` }} title="Where you should be today" />
            </div>
            <p className={diff >= 0 ? 'text-sm font-medium text-emerald-700' : 'text-sm font-medium text-amber-700'}>
              {diff >= 0 ? `Ahead of pace by ${formatMoney(diff)}` : `Behind pace by ${formatMoney(-diff)}`}
            </p>
            <p className="text-xs text-slate-500">To hit the goal: about {formatMoney(Math.max(0, goal - won) / Math.max(1, 12 - Math.floor(fraction * 12)))} per month for the rest of the year{b.avgJobCents ? `, or ~${Math.ceil(Math.max(0, goal - won) / Number(b.avgJobCents)).toLocaleString()} more jobs at your average of ${formatMoney(Number(b.avgJobCents))}` : ''}.</p>
          </div>
        ) : (
          <div className="space-y-2 text-sm text-slate-600">
            <p>Set a yearly revenue goal to see whether you’re on pace and how many jobs it takes to get there.</p>
            <Link href="/admin/settings#goals" className="font-medium text-[#203056] hover:underline">Set your goal →</Link>
          </div>
        )}
      </Panel>

      <Panel
        className="lg:col-span-2"
        title={<span className="flex items-center gap-2"><Timer className="size-4 text-slate-400" />Waiting for a first call</span>}
        description={`New leads still in your first pipeline stage. Goal: reach out within ${ageText(target)}.`}
        actions={<Link href="/admin/opportunities" className="text-xs font-medium text-slate-500 hover:text-slate-900">Pipeline →</Link>}
        bodyClassName="p-0"
      >
        {waiting.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">Everyone has been contacted. Nice work.</p>
        ) : (
          <ul className="divide-y">
            {waiting.map((l) => {
              const mins = minutesSince(l.created_at, now);
              const late = mins > target;
              return (
                <li key={l.opportunity_id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className={late ? 'rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700' : 'rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700'}>{ageText(mins)}</span>
                  <Link href={`/admin/opportunities/${l.opportunity_id}`} className="min-w-0 flex-1 hover:underline">
                    <span className="block truncate text-sm font-medium">{l.name}</span>
                    <span className="block truncate text-xs text-slate-500">{[l.service, l.phone, l.email].filter(Boolean).join(' · ')}</span>
                  </Link>
                  <span className="flex gap-1">
                    {l.phone && <a href={`tel:${l.phone.replace(/[^\d+]/g, '')}`} className="inline-flex h-6 items-center gap-1 rounded-md border px-2 text-xs hover:bg-slate-50"><Phone className="size-3" /> Call</a>}
                    {l.phone && <a href={`sms:${l.phone.replace(/[^\d+]/g, '')}`} className="inline-flex h-6 items-center gap-1 rounded-md border px-2 text-xs hover:bg-slate-50"><MessageSquare className="size-3" /> Text</a>}
                    <MarkContactedButton id={l.opportunity_id} />
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Won revenue by service" description={`${rangeLabel}${b.avgJobCents ? ` · average job ${formatMoney(Number(b.avgJobCents))}` : ''}`}>
        {b.byService.length === 0 ? <p className="text-sm text-slate-500">No won jobs in this period yet.</p> : (
          <ul className="space-y-3">
            {b.byService.slice(0, 6).map((s) => (
              <li key={s.label}>
                <div className="flex justify-between text-sm"><span className="truncate">{s.label}</span><span className="tabular-nums text-slate-600">{formatMoney(Number(s.value_cents))}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#8cbce0]" style={{ width: `${(Number(s.value_cents) / maxService) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel className="lg:col-span-2" title="Which marketing brings jobs" description={`Opportunities created in this period, by lead source (from “How did you hear about us?”).`} bodyClassName="p-0">
        {b.bySource.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No leads in this period.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500"><tr className="border-b"><th className="px-5 py-2 font-medium">Source</th><th className="px-3 py-2 text-right font-medium">Leads</th><th className="px-3 py-2 text-right font-medium">Won</th><th className="px-3 py-2 text-right font-medium">Close rate</th><th className="px-5 py-2 text-right font-medium">Won value</th></tr></thead>
              <tbody className="divide-y">
                {b.bySource.slice(0, 8).map((s) => {
                  const closed = Number(s.won) + Number(s.lost);
                  return (
                    <tr key={s.label}>
                      <td className="px-5 py-2.5">{s.label}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{s.leads}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{s.won}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{closed ? `${Math.round((Number(s.won) / closed) * 100)}%` : '—'}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums">{formatMoney(Number(s.value_cents))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
