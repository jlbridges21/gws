import Link from 'next/link';
import { ChevronLeft, Mail } from 'lucide-react';
import { fromZonedTime } from 'date-fns-tz';
import { EmptyState } from '@/components/admin/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pager } from '@/components/email/pager';
import { NativeSelect } from '@/components/email/native-select';
import { SentEmailPreviewButton } from '@/components/email/sent-email-preview';
import { JobStatusBadge, JOB_STATUS, KIND_LABEL } from '@/components/email/status-badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/format';
import { pageOf, PAGE_SIZE } from '@/lib/email/page-data';
import { CancelJobButton, RetryJobButton } from './history-client';

export const metadata = { title: 'Email delivery history' };

type SP = { status?: string; kind?: string; from?: string; to?: string; q?: string; page?: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function EmailHistoryPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireMember();
  const sp = await searchParams;
  const page = pageOf(sp.page);
  const db = await createClient();
  const { data: settings } = await db.from('business_settings').select('timezone').eq('id', 1).single();
  const tz = settings?.timezone ?? 'America/Chicago';
  const status = sp.status && JOB_STATUS[sp.status] ? sp.status : '';
  const kind = sp.kind && KIND_LABEL[sp.kind] ? sp.kind : '';
  const q = (sp.q ?? '').trim().replace(/[%_,()*]/g, ' ').slice(0, 100);
  const from = sp.from && DATE.test(sp.from) ? sp.from : '';
  const to = sp.to && DATE.test(sp.to) ? sp.to : '';

  let query = db
    .from('email_jobs')
    .select('id, kind, status, category, to_email, scheduled_for, sent_at, delivered_at, status_reason, last_error, contact_id, opportunity_id, automation_id, form_key, context, email_messages(subject), automations(name)', { count: 'exact' })
    .order('scheduled_for', { ascending: false });
  if (status) query = query.eq('status', status);
  if (kind) query = query.eq('kind', kind);
  if (from) query = query.gte('scheduled_for', fromZonedTime(`${from}T00:00:00`, tz).toISOString());
  if (to) query = query.lt('scheduled_for', new Date(fromZonedTime(`${to}T00:00:00`, tz).getTime() + 86400_000).toISOString());
  if (q) {
    const { data: bySubject } = await db.from('email_messages').select('job_id').ilike('subject', `%${q}%`).limit(300);
    const ids = (bySubject ?? []).map((m) => m.job_id);
    query = query.or([`to_email.ilike.%${q}%`, ...(ids.length ? [`id.in.(${ids.join(',')})`] : [])].join(','));
  }
  const { data: rows, count } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const qs = new URLSearchParams(Object.entries({ status, kind, from, to, q }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="grid gap-4">
      <div>
        <Link href="/admin/settings/email" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ChevronLeft className="size-4" /> Email settings</Link>
        <h2 className="text-lg font-semibold text-slate-900">Delivery history</h2>
        <p className="text-sm text-slate-500">Every email the platform has scheduled or sent. “Sent” means the email provider accepted it; “Delivered” means the recipient’s mail server confirmed it.</p>
      </div>

      <form className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto_auto_auto] lg:items-end" method="get">
        <label className="grid gap-1 text-xs text-slate-500">Search
          <Input name="q" defaultValue={q} placeholder="Recipient or subject" />
        </label>
        <label className="grid gap-1 text-xs text-slate-500">Status
          <NativeSelect name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {Object.entries(JOB_STATUS).map(([k, v]) => <option key={k} value={k}>{k === 'sent' ? 'Sent (accepted by provider)' : v.label}</option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-xs text-slate-500">Type
          <NativeSelect name="kind" defaultValue={kind}>
            <option value="">All types</option>
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-xs text-slate-500">From
          <Input type="date" name="from" defaultValue={from} />
        </label>
        <label className="grid gap-1 text-xs text-slate-500">To
          <Input type="date" name="to" defaultValue={to} />
        </label>
        <div className="flex gap-2">
          <Button type="submit">Filter</Button>
          {qs && <Link href="/admin/settings/email/history" className="inline-flex h-8 items-center px-2 text-sm text-slate-500 hover:text-slate-900">Clear</Link>}
        </div>
      </form>

      {!rows?.length ? (
        <EmptyState icon={Mail} title="No emails found" description={qs ? 'Try different filters.' : 'Emails appear here once they are scheduled.'} />
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recipient &amp; subject</TableHead>
                  <TableHead className="hidden lg:table-cell">From</TableHead>
                  <TableHead className="hidden md:table-cell">Scheduled</TableHead>
                  <TableHead className="hidden md:table-cell">Sent</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-48"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((j) => {
                  const subject = (j.email_messages as unknown as { subject: string } | null)?.subject;
                  const autoName = (j.automations as unknown as { name: string } | null)?.name;
                  const retryOf = (j.context as { retryOf?: string } | null)?.retryOf;
                  const reason = j.status_reason || j.last_error;
                  return (
                    <TableRow key={j.id} className="align-top">
                      <TableCell className="max-w-[320px] whitespace-normal">
                        <div className="font-medium text-slate-900">{j.to_email}</div>
                        <div className="text-slate-600">{subject ?? <span className="text-slate-400">Not prepared yet</span>}</div>
                        <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs">
                          {j.contact_id && <Link className="text-[#203056] hover:underline" href={`/admin/contacts/${j.contact_id}`}>Contact</Link>}
                          {j.opportunity_id && <Link className="text-[#203056] hover:underline" href={`/admin/opportunities/${j.opportunity_id}`}>Opportunity</Link>}
                          {j.category === 'promotional' && <span className="text-slate-500">Promotional</span>}
                          {retryOf && <span className="text-slate-500">Retry</span>}
                        </div>
                        <div className="mt-1 text-xs text-slate-500 lg:hidden">{sourceLabel(j.kind, autoName, j.form_key)}</div>
                      </TableCell>
                      <TableCell className="hidden whitespace-normal text-slate-600 lg:table-cell">
                        {j.automation_id ? <Link className="hover:underline" href={`/admin/automations/${j.automation_id}?tab=history`}>{sourceLabel(j.kind, autoName, j.form_key)}</Link> : j.form_key && j.kind === 'notification' ? <Link className="hover:underline" href={`/admin/sites/forms/${j.form_key}`}>{sourceLabel(j.kind, autoName, j.form_key)}</Link> : sourceLabel(j.kind, autoName, j.form_key)}
                      </TableCell>
                      <TableCell className="hidden text-slate-600 md:table-cell">{formatDateTime(j.scheduled_for, tz)}</TableCell>
                      <TableCell className="hidden text-slate-600 md:table-cell">{formatDateTime(j.sent_at, tz)}{j.delivered_at && <div className="text-xs text-emerald-700">Delivered {formatDateTime(j.delivered_at, tz)}</div>}</TableCell>
                      <TableCell className="max-w-[240px] whitespace-normal">
                        <JobStatusBadge status={j.status} />
                        {reason && <div className="mt-1 text-xs text-slate-500">{reason}</div>}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <SentEmailPreviewButton jobId={j.id} />
                          {(j.status === 'failed' || j.status === 'unconfirmed') && <RetryJobButton jobId={j.id} unconfirmed={j.status === 'unconfirmed'} />}
                          {j.status === 'scheduled' && <CancelJobButton jobId={j.id} />}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Pager page={page} total={count ?? 0} base={`/admin/settings/email/history${qs ? `?${qs}` : ''}`} />
        </>
      )}
    </div>
  );
}

function sourceLabel(kind: string, automation: string | undefined, formKey: string | null) {
  if (kind === 'automation') return automation ? `Automation: ${automation}` : 'Automation';
  if (kind === 'notification') return `Team notification${formKey ? ` (${formKey})` : ''}`;
  return KIND_LABEL[kind] ?? kind;
}
