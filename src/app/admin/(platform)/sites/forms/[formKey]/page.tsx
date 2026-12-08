import Link from 'next/link';
import { FormFieldsTab } from '@/components/cms/form-fields-tab';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/admin/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pager } from '@/components/email/pager';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/format';
import { AUTOMATION_STATUS, type StoredStep } from '@/lib/email/automation';
import { loadEditorSupport, loadForms, pageOf, PAGE_SIZE } from '@/lib/email/page-data';
import { versionToContent } from '@/lib/email/templates';
import { cn } from '@/lib/utils';
import { NotificationEmailForm, NotificationsPanel, AutomationToggle } from './form-client';

export const metadata = { title: 'Form' };

/**
 * Extension slot for a "Fields" tab (form field editor, owned by the website editor).
 * To add it: import the component and return it here, e.g.
 *   return { label: 'Fields', render: (formKey) => <FormFieldsEditor formKey={formKey} /> };
 */
function fieldsTab(): { label: string; render: (formKey: string, version?: string) => React.ReactNode } | null {
  return { label: 'Fields', render: (formKey, version) => <FormFieldsTab formKey={formKey} version={version} /> };
}

const BASE_TABS = [
  { key: 'notifications', label: 'Notifications' },
  { key: 'email', label: 'Notification email' },
  { key: 'customer', label: 'Customer emails' },
  { key: 'submissions', label: 'Submissions' },
];

export default async function FormPage({ params, searchParams }: { params: Promise<{ formKey: string }>; searchParams: Promise<{ tab?: string; page?: string; version?: string }> }) {
  const [{ formKey }, sp] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9_-]{1,64}$/i.test(formKey)) notFound();
  const member = await requireMember();
  const db = await createClient();
  const forms = await loadForms(db);
  const form = forms.find((f) => f.key === formKey);
  if (!form) notFound();
  const FIELDS_TAB = fieldsTab();
  const tabs = FIELDS_TAB ? [...BASE_TABS, { key: 'fields', label: FIELDS_TAB.label }] : BASE_TABS;
  const tab = tabs.some((t) => t.key === sp.tab) ? sp.tab! : 'notifications';
  const page = pageOf(sp.page);
  const { data: settings } = await db.from('form_notification_settings').select('form_key, enabled, template_id').eq('form_key', formKey).maybeSingle();

  let body: React.ReactNode = null;
  if (tab === 'notifications') {
    const [{ data: recipients }, support] = await Promise.all([
      db.from('form_notification_recipients').select('id, email, name, enabled').eq('form_key', formKey).order('created_at'),
      loadEditorSupport(db),
    ]);
    body = <NotificationsPanel formKey={formKey} enabled={settings?.enabled ?? false} recipients={recipients ?? []} members={support.members} currentMemberId={member.id} />;
  } else if (tab === 'email') {
    const support = await loadEditorSupport(db);
    let templateId = settings?.template_id ?? null;
    if (!templateId) {
      const { data: t } = await db.from('email_templates').select('id').eq('key', 'internal_new_inquiry').maybeSingle();
      templateId = t?.id ?? null;
    }
    const { data: t } = templateId ? await db.from('email_templates').select('id, name, current_version_id').eq('id', templateId).maybeSingle() : { data: null };
    const { data: v } = t?.current_version_id ? await db.from('email_template_versions').select('*').eq('id', t.current_version_id).maybeSingle() : { data: null };
    const { data: sharing } = templateId ? await db.from('form_notification_settings').select('form_key').eq('template_id', templateId) : { data: [] };
    const others = (sharing ?? []).map((s) => s.form_key).filter((k) => k !== formKey).map((k) => forms.find((f) => f.key === k)?.name ?? k);
    body = (
      <NotificationEmailForm
        formKey={formKey}
        initial={v ? versionToContent(v, 'transactional') : { subject: 'New Website Inquiry — {{contact.name}}', preheader: '', doc: { type: 'doc', content: [] }, category: 'transactional', replyToCustomer: true }}
        versionLabel={v ? `Version ${v.version} · saved ${formatDateTime(v.created_at)}` : 'Not saved yet'}
        sharedWith={others}
        members={support.members}
        currentMemberId={member.id}
        defaults={support.defaults}
        sampleTo={member.email}
      />
    );
  } else if (tab === 'customer') {
    const { data: autos } = await db
      .from('automations')
      .select('id, name, status, trigger_form_key, current_version_id')
      .eq('trigger_type', 'form_submitted')
      .neq('status', 'archived')
      .or(`trigger_form_key.is.null,trigger_form_key.eq.${formKey}`)
      .order('name');
    const vIds = (autos ?? []).map((a) => a.current_version_id).filter((x): x is string => !!x);
    const { data: versions } = vIds.length ? await db.from('automation_versions').select('id, steps').in('id', vIds) : { data: [] };
    const emails = new Map((versions ?? []).map((v) => [v.id, ((v.steps ?? []) as StoredStep[]).filter((s) => s.type === 'email').length]));
    body = (
      <div className="grid gap-3">
        <p className="text-sm text-slate-500">Automations that start when someone submits this form (or any form). Turning one off cancels emails that haven’t been sent; turning it back on won’t resend them.</p>
        {!autos?.length ? (
          <EmptyState title="No customer emails for this form" description="Create an automation that starts when this form is submitted." action={<Link href="/admin/automations" className="text-sm font-medium text-[#203056] hover:underline">Go to Automations</Link>} />
        ) : (
          <ul className="grid gap-2">
            {autos.map((a) => {
              const st = AUTOMATION_STATUS[a.status] ?? AUTOMATION_STATUS.draft;
              return (
                <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/automations/${a.id}`} className="font-medium text-slate-900 hover:underline">{a.name}</Link>
                    <p className="text-xs text-slate-500">{a.trigger_form_key ? 'This form only' : 'Any website form'} · {a.current_version_id ? emails.get(a.current_version_id) ?? 0 : 0} email(s)</p>
                  </div>
                  <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-medium ring-1 ring-inset', st.className)}>{st.label}</span>
                  <AutomationToggle id={a.id} name={a.name} active={a.status === 'active'} />
                  <Link href={`/admin/automations/${a.id}`} className="text-sm font-medium text-[#203056] hover:underline">Edit</Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  } else if (tab === 'submissions') {
    const { data: rows, count } = await db
      .from('form_submissions')
      .select('id, name, email, phone, service, created_at, contact_id, opportunity_id, is_test, match_status', { count: 'exact' })
      .eq('form_key', formKey)
      .order('created_at', { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    body = !rows?.length ? (
      <EmptyState title="No submissions yet" />
    ) : (
      <>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Email / phone</TableHead>
                <TableHead className="hidden sm:table-cell">Service</TableHead>
                <TableHead>Submitted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-normal">
                    {r.contact_id ? <Link href={`/admin/contacts/${r.contact_id}`} className="font-medium text-slate-900 hover:underline">{r.name || r.email || 'Unnamed'}</Link> : r.name || r.email || 'Unnamed'}
                    {r.is_test && <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs text-slate-500">Test</span>}
                    {r.match_status === 'conflict' && <span className="ml-2 rounded bg-amber-50 px-1.5 text-xs text-amber-800">Needs review</span>}
                    <div className="text-xs text-slate-500 md:hidden">{r.email ?? r.phone}</div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div>{r.email ?? '—'}</div>
                    <div className="text-xs text-slate-500">{r.phone}</div>
                  </TableCell>
                  <TableCell className="hidden whitespace-normal sm:table-cell">{r.service ?? '—'}</TableCell>
                  <TableCell>{formatDateTime(r.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <Pager page={page} total={count ?? 0} base={`/admin/sites/forms/${formKey}?tab=submissions`} />
      </>
    );
  } else if (tab === 'fields' && FIELDS_TAB) {
    body = FIELDS_TAB.render(formKey, sp.version);
  }

  return (
    <>
      <Link href="/admin/sites/forms" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ChevronLeft className="size-4" /> Forms</Link>
      <PageHeader title={form.name} description={<>Form id <code className="text-xs">{formKey}</code></>} />
      <nav aria-label="Form sections" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.key === 'notifications' ? `/admin/sites/forms/${formKey}` : `/admin/sites/forms/${formKey}?tab=${t.key}`}
            aria-current={tab === t.key ? 'page' : undefined}
            className={cn('-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-900', tab === t.key && 'border-[#203056] text-[#203056]')}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {body}
    </>
  );
}
