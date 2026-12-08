import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink, Pencil } from 'lucide-react';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buttonVariants } from '@/components/ui/button';
import { TimezoneForm } from './timezone-form';
import { GoalsForm } from './goals-form';

export const metadata: Metadata = { title: 'Business settings' };

type Biz = { name?: string; legalName?: string; phone?: string; email?: string; publicAddress?: string; hours?: string; socials?: Record<string, string | undefined> };

export default async function BusinessSettingsPage() {
  await requireMember();
  const supabase = await createClient();
  const [{ data: settings }, { data: live }] = await Promise.all([
    supabase.from('business_settings').select('timezone, mailing_address, sender_name, annual_revenue_goal_cents, speed_to_lead_minutes').single(),
    createAdminClient().rpc('get_live_site'),
  ]);
  const biz = ((live as { content?: { business?: Biz } } | null)?.content?.business ?? {}) as Biz;
  const rows: [string, string | undefined][] = [
    ['Business name', biz.name],
    ['Phone', biz.phone],
    ['Email', biz.email],
    ['Public address', biz.publicAddress],
    ['Hours', biz.hours],
    ...Object.entries(biz.socials ?? {}).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v] as [string, string | undefined]),
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section className="rounded-lg border bg-white">
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-base font-semibold">Public business information</h2>
            <p className="mt-0.5 text-sm text-slate-500">Shown on the website, in structured data for Google, and in email merge fields. Changes are made in a website draft and go live when you publish.</p>
          </div>
          <Link href="/admin/sites/content?page=business" className={buttonVariants({ variant: 'outline', size: 'sm' })}><Pencil /> Edit</Link>
        </div>
        <dl className="divide-y">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-3 gap-4 px-5 py-3 text-sm">
              <dt className="text-slate-500">{k}</dt>
              <dd className="col-span-2 break-words">{v || <span className="text-slate-400">Not set</span>}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="space-y-6">
        <section id="goals" className="scroll-mt-24 rounded-lg border bg-white p-5">
          <h2 className="text-base font-semibold">Goals</h2>
          <p className="mb-4 mt-0.5 text-sm text-slate-500">Tracked on the dashboard. Takes effect immediately.</p>
          <GoalsForm goalDollars={settings?.annual_revenue_goal_cents ? settings.annual_revenue_goal_cents / 100 : null} minutes={settings?.speed_to_lead_minutes ?? 60} />
        </section>
        <section className="rounded-lg border bg-white p-5">
          <h2 className="text-base font-semibold">Business timezone</h2>
          <p className="mb-4 mt-0.5 text-sm text-slate-500">Used for dashboard date ranges and every date shown in the platform. Takes effect immediately.</p>
          <TimezoneForm initial={settings?.timezone ?? 'America/Chicago'} options={Intl.supportedValuesOf('timeZone')} />
        </section>
        <section className="rounded-lg border bg-white p-5 text-sm">
          <h2 className="text-base font-semibold">Private mailing address</h2>
          <p className="mt-0.5 text-slate-500">Required in promotional emails; never shown on the website.</p>
          <p className="mt-3">{settings?.mailing_address || <span className="text-slate-400">Not set</span>}</p>
          <Link href="/admin/settings/email" className="mt-3 inline-flex items-center gap-1 text-[#203056] hover:underline">Edit in Email settings <ExternalLink className="size-3.5" /></Link>
        </section>
      </div>
    </div>
  );
}
