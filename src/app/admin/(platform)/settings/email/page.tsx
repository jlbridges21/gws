import Link from 'next/link';
import { CheckCircle2, CircleAlert, CircleHelp, History, XCircle } from 'lucide-react';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/format';
import { Pager } from '@/components/email/pager';
import { pageOf } from '@/lib/email/page-data';
import { cn } from '@/lib/utils';
import { checkSenderDomain, configStatus } from './status';
import { SenderForm, SendingSwitch, SettingsTestButton, SuppressionAdd, SuppressionRemove, SuppressionSearch } from './email-settings-client';

export const metadata = { title: 'Email settings' };

const MODE_TEXT = {
  live: { label: 'Live', text: 'Emails are delivered to real recipients.' },
  sandbox: { label: 'Sandbox', text: 'Only team members (and allow-listed test addresses) receive email. Everyone else is marked “Suppressed”. Used on staging and previews.' },
  log: { label: 'Log mode', text: 'Nothing is sent. Emails are prepared and saved so you can preview them, then marked “Suppressed”. Used for local development.' },
} as const;

export default async function EmailSettingsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireMember();
  const sp = await searchParams;
  const page = pageOf(sp.page);
  const q = (sp.q ?? '').trim().toLowerCase().slice(0, 100);
  const db = await createClient();
  const since = daysAgoIso(7);
  const count = (status: string) => db.from('email_jobs').select('id', { count: 'exact', head: true }).eq('status', status).gte('created_at', since).then((r) => r.count ?? 0);
  const [{ data: s }, lastSent, lastDelivered, failed, unconfirmed, bounced, complained] = await Promise.all([
    db.from('business_settings').select('sender_name, sender_email, default_reply_to, mailing_address, email_sending_enabled').eq('id', 1).single(),
    db.from('email_jobs').select('sent_at').not('sent_at', 'is', null).order('sent_at', { ascending: false }).limit(1).maybeSingle().then((r) => r.data?.sent_at ?? null),
    db.from('email_jobs').select('delivered_at').not('delivered_at', 'is', null).order('delivered_at', { ascending: false }).limit(1).maybeSingle().then((r) => r.data?.delivered_at ?? null),
    count('failed'),
    count('unconfirmed'),
    count('bounced'),
    count('complained'),
  ]);
  const cfg = await configStatus();
  const domain = await checkSenderDomain(s?.sender_email ?? null);
  let supQ = db.from('email_suppressions').select('id, email_normalized, scope, reason, note, created_at, contact_id', { count: 'exact' }).order('created_at', { ascending: false });
  if (q) supQ = supQ.ilike('email_normalized', `%${q.replace(/[%_]/g, '')}%`);
  const { data: sups, count: supCount } = await supQ.range((page - 1) * 25, page * 25 - 1);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Email</h2>
          <p className="text-sm text-slate-500">Who emails come from, whether they’re sent, and delivery health.</p>
        </div>
        <Link href="/admin/settings/email/history" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium hover:bg-slate-50">
          <History className="size-4" /> Delivery history
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="grid content-start gap-4 rounded-lg border border-slate-200 bg-white p-4">
          <SendingSwitch enabled={!!s?.email_sending_enabled} hasSender={!!s?.sender_email} />
          <dl className="grid gap-3 text-sm">
            <StatusRow ok={cfg.mode === 'live' ? true : null} label={`Delivery mode: ${MODE_TEXT[cfg.mode].label}`} detail={MODE_TEXT[cfg.mode].text + (cfg.mode === 'sandbox' && cfg.sandboxAllowlistCount ? ` (${cfg.sandboxAllowlistCount} allow-listed address${cfg.sandboxAllowlistCount === 1 ? '' : 'es'})` : '') + ' This is set by the server configuration.'} />
            <StatusRow ok={cfg.apiKey} label="Email provider (Resend) connected" detail={cfg.apiKey ? 'An API key is configured on the server.' : 'No API key is configured, so emails can’t be delivered.'} />
            <StatusRow ok={domain.state === 'verified' ? true : domain.state === 'unknown' ? null : false} label="Sender domain verified" detail={domain.detail} />
            <StatusRow ok={cfg.webhookSecret} label="Delivery updates (webhook)" detail={cfg.webhookSecret ? 'Delivered, bounced and spam reports are received from the provider.' : 'Not configured — emails will show “Sent” but never “Delivered” or “Bounced”.'} />
            <StatusRow ok={cfg.cronSecret} label="Scheduled sending" detail={cfg.cronSecret ? 'The queue worker is protected and can be called by the scheduler.' : 'Not configured — delayed automation emails and retries won’t go out.'} />
            <StatusRow ok={cfg.unsubscribeSecret} label="Unsubscribe links" detail={cfg.unsubscribeSecret ? 'Promotional emails include a working unsubscribe link.' : 'Not configured — promotional emails can’t be sent.'} />
          </dl>
        </section>

        <section className="grid content-start gap-4 rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-900">Delivery health</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="Last sent" value={formatDateTime(lastSent)} />
            <Stat label="Last confirmed delivery" value={formatDateTime(lastDelivered)} />
            <Stat label="Failed (7 days)" value={failed} warn={failed > 0} href="/admin/settings/email/history?status=failed" />
            <Stat label="Delivery unconfirmed (7 days)" value={unconfirmed} warn={unconfirmed > 0} href="/admin/settings/email/history?status=unconfirmed" />
            <Stat label="Bounced (7 days)" value={bounced} warn={bounced > 0} href="/admin/settings/email/history?status=bounced" />
            <Stat label="Spam complaints (7 days)" value={complained} warn={complained > 0} href="/admin/settings/email/history?status=complained" />
          </div>
          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Test email</h3>
            <p className="mb-2 text-sm text-slate-500">Sends a short test to your own address through the normal delivery path.</p>
            <SettingsTestButton />
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">Sender</h3>
        <p className="mb-4 text-sm text-slate-500">The sender email must be on the domain you verified in Resend (for example notifications@garrettwebbsolutions.com).</p>
        <SenderForm
          initial={{ senderName: s?.sender_name ?? 'Garrett Webb Solutions', senderEmail: s?.sender_email ?? '', defaultReplyTo: s?.default_reply_to ?? '', mailingAddress: s?.mailing_address ?? '' }}
        />
      </section>

      <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Do-not-email list</h3>
            <p className="text-sm text-slate-500">Addresses that unsubscribed, bounced, reported spam, or were added by the team. Checked before every email.</p>
          </div>
          <SuppressionSearch initial={q} />
        </div>
        <SuppressionAdd />
        {!sups?.length ? (
          <p className="rounded-md border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">{q ? 'No matching addresses.' : 'No addresses on the list.'}</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {sups.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">{x.email_normalized}</p>
                  <p className="text-xs text-slate-500">
                    {x.scope === 'all' ? 'All emails' : 'Promotional emails'} · {REASON[x.reason] ?? x.reason} · {formatDateTime(x.created_at)}
                    {x.note && <> · {x.note}</>}
                    {x.contact_id && <> · <Link href={`/admin/contacts/${x.contact_id}`} className="underline">Contact</Link></>}
                  </p>
                </div>
                <SuppressionRemove id={x.id} email={x.email_normalized} reason={x.reason} />
              </li>
            ))}
          </ul>
        )}
        <Pager page={page} total={supCount ?? 0} base={`/admin/settings/email${q ? `?q=${encodeURIComponent(q)}` : ''}`} />
      </section>
    </div>
  );
}

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 86400_000).toISOString();
}

const REASON: Record<string, string> = { unsubscribe: 'Unsubscribed', bounce: 'Bounced', complaint: 'Spam complaint', manual: 'Added by team' };

function StatusRow({ ok, label, detail }: { ok: boolean | null; label: string; detail: string }) {
  const Icon = ok === true ? CheckCircle2 : ok === false ? XCircle : CircleHelp;
  return (
    <div className="flex gap-2.5">
      <Icon className={cn('mt-0.5 size-4 shrink-0', ok === true ? 'text-emerald-600' : ok === false ? 'text-red-500' : 'text-amber-500')} aria-label={ok === true ? 'OK' : ok === false ? 'Problem' : 'Note'} />
      <div>
        <dt className="font-medium text-slate-900">{label}</dt>
        <dd className="text-slate-500">{detail}</dd>
      </div>
    </div>
  );
}

function Stat({ label, value, warn, href }: { label: string; value: React.ReactNode; warn?: boolean; href?: string }) {
  const inner = (
    <>
      <p className="text-xs text-slate-500">{label}</p>
      <p className={cn('mt-0.5 flex items-center gap-1 font-semibold', warn ? 'text-red-600' : 'text-slate-900')}>{warn && <CircleAlert className="size-3.5" />}{value}</p>
    </>
  );
  return href ? <Link href={href} className="rounded-md bg-slate-50 p-2.5 hover:bg-slate-100">{inner}</Link> : <div className="rounded-md bg-slate-50 p-2.5">{inner}</div>;
}
