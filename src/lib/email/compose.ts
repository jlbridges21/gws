import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';
import { appUrl } from '@/lib/env';
import { formatDateTime, formatMoney } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { businessValues, type BusinessInfo } from './business';
import { sampleValues, type MergeContextKind } from './merge-fields';
import { renderEmail, validateUrl, type EmailCategory } from './render';
import { oneClickUnsubscribeUrl, sampleUnsubscribeUrl, unsubscribeUrl } from './unsubscribe';

type DB = SupabaseClient<Database>;
export type EmailJob = Database['public']['Tables']['email_jobs']['Row'];

/** Everything needed to render one email, independent of where it came from. */
export type EmailContent = {
  subject: string;
  preheader?: string | null;
  doc: unknown;
  senderName?: string | null;
  replyTo?: string | null;
  replyToCustomer?: boolean;
  category: EmailCategory;
};

/** Shape of email_jobs.context for jobs that carry their own content (tests, system emails). */
export type InlineJobContext = {
  content: EmailContent;
  mergeKind: MergeContextKind;
  /** 'sample' = sample data; 'ids' = resolve from contactId/opportunityId/submissionId */
  values?: 'sample' | 'ids';
  contactId?: string | null;
  opportunityId?: string | null;
  submissionId?: string | null;
  retryOf?: string;
};

export type ComposedEmail = {
  fromName: string;
  fromEmail: string;
  to: string;
  replyTo: string | null;
  subject: string;
  preheader: string;
  html: string;
  text: string;
  headers: Record<string, string>;
  mergeContext: Record<string, string>;
  templateVersionId: string | null;
};

export class ComposeError extends Error {}

const isEmail = (s: string | null | undefined): s is string => !!s && /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(s.trim());

export type MergeIds = { contactId?: string | null; opportunityId?: string | null; submissionId?: string | null };

/** Resolve merge values for real records. Missing values become ''. */
export async function buildMergeValues(db: DB, ids: MergeIds, info: BusinessInfo, kind: MergeContextKind): Promise<Record<string, string>> {
  const v: Record<string, string> = { ...businessValues(info) };
  if (kind === 'system') return v;
  const [contactRes, oppRes, subRes] = await Promise.all([
    ids.contactId ? db.from('contacts').select('first_name,last_name,full_name,email,phone,address,anonymized_at').eq('id', ids.contactId).maybeSingle() : null,
    ids.opportunityId ? db.from('opportunities').select('id,name,value_cents,stage_id').eq('id', ids.opportunityId).maybeSingle() : null,
    ids.submissionId ? db.from('form_submissions').select('service,address,message,created_at,source_page').eq('id', ids.submissionId).maybeSingle() : null,
  ]);
  const c = contactRes?.data && !contactRes.data.anonymized_at ? contactRes.data : null;
  const name = (c?.full_name ?? [c?.first_name, c?.last_name].filter(Boolean).join(' ')).trim();
  v['contact.name'] = name;
  v['contact.first_name'] = c?.first_name?.trim() || name.split(/\s+/)[0] || 'there';
  v['contact.last_name'] = c?.last_name?.trim() || (name.includes(' ') ? name.split(/\s+/).slice(1).join(' ') : '');
  v['contact.email'] = c?.email ?? '';
  v['contact.phone'] = c?.phone ? displayPhone(c.phone) : '';
  v['contact.address'] = c?.address ?? '';
  const o = oppRes?.data;
  v['opportunity.name'] = o?.name ?? '';
  v['opportunity.value'] = o && o.value_cents > 0 ? formatMoney(o.value_cents) : '';
  v['opportunity.stage'] = '';
  if (o?.stage_id) {
    const { data: st } = await db.from('pipeline_stages').select('name').eq('id', o.stage_id).maybeSingle();
    v['opportunity.stage'] = st?.name ?? '';
  }
  if (kind === 'automation_form' || kind === 'internal_notification') {
    const s = subRes?.data;
    v['submission.service'] = s?.service ?? '';
    v['submission.address'] = s?.address ?? '';
    v['submission.message'] = s?.message ?? '';
    v['submission.created_at'] = s?.created_at ? formatDateTime(s.created_at, info.timezone) : '';
    v['submission.source_page'] = s?.source_page ?? '';
  }
  if (kind === 'internal_notification') {
    v['links.lead_url'] = ids.opportunityId
      ? `${appUrl()}/admin/opportunities/${ids.opportunityId}`
      : ids.contactId
        ? `${appUrl()}/admin/contacts/${ids.contactId}`
        : '';
  }
  return v;
}

export function sampleMergeValues(info: BusinessInfo, kind: MergeContextKind): Record<string, string> {
  return { ...sampleValues(kind), ...businessValues(info), ...(kind === 'internal_notification' ? { 'links.lead_url': `${appUrl()}/admin/opportunities` } : {}) };
}

export function mergeKindForJob(job: Pick<EmailJob, 'kind' | 'submission_id' | 'context'>): MergeContextKind {
  const ctx = (job.context ?? {}) as Partial<InlineJobContext>;
  if (ctx.mergeKind) return ctx.mergeKind;
  if (job.kind === 'notification') return 'internal_notification';
  if (job.kind === 'automation') return job.submission_id ? 'automation_form' : 'automation';
  return 'system';
}

/** Render content + values with the shared layout; adds unsubscribe link/headers for promotional email. */
export function composeEmail(args: {
  content: EmailContent;
  values: Record<string, string>;
  info: BusinessInfo;
  to: string;
  kind: MergeContextKind;
  templateVersionId?: string | null;
  /** contact to attach the unsubscribe link to (real sends only) */
  unsubscribeContactId?: string | null;
  /** previews and tests use a harmless sample unsubscribe link */
  sample?: boolean;
  jobId?: string;
}): ComposedEmail {
  const { content, info } = args;
  const values = { ...args.values };
  let listUnsub: string | null = null;
  let unsub: string | null = null;
  if (args.kind === 'automation' || args.kind === 'automation_form') {
    if (args.sample || !args.unsubscribeContactId) unsub = sampleUnsubscribeUrl();
    else {
      unsub = unsubscribeUrl(args.unsubscribeContactId, args.to);
      listUnsub = oneClickUnsubscribeUrl(args.unsubscribeContactId, args.to);
    }
    values['links.unsubscribe_url'] = unsub ?? '';
  }
  if (content.category === 'promotional' && !args.sample) {
    if (!info.mailingAddress) throw new ComposeError('Promotional emails need a mailing address. Add one in Settings → Email.');
    if (!unsub || !listUnsub) throw new ComposeError('Promotional emails need an unsubscribe link, which isn’t configured on this server.');
  }
  const rendered = renderEmail({
    doc: content.doc,
    subject: content.subject,
    preheader: content.preheader,
    category: content.category,
    values,
    layout: { siteUrl: info.website, businessName: info.name, mailingAddress: info.mailingAddress, unsubscribeUrl: unsub },
  });
  if (!rendered.subject) throw new ComposeError('The subject is empty after filling in fields.');

  let replyTo = content.replyTo && isEmail(content.replyTo) ? content.replyTo.trim() : info.defaultReplyTo;
  if (args.kind === 'internal_notification' && content.replyToCustomer && isEmail(values['contact.email'])) replyTo = values['contact.email'].trim();

  const headers: Record<string, string> = {};
  if (args.jobId) headers['X-Entity-Ref-ID'] = args.jobId; // prevents unrelated notifications from threading together
  if (content.category === 'promotional' && listUnsub && validateUrl(listUnsub)) {
    headers['List-Unsubscribe'] = `<${listUnsub}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  return {
    fromName: (content.senderName?.trim() || info.senderName).replace(/[<>"\r\n]/g, ''),
    fromEmail: info.senderEmail ?? '',
    to: args.to,
    replyTo: replyTo ?? null,
    subject: rendered.subject,
    preheader: rendered.preheader,
    html: rendered.html,
    text: rendered.text,
    headers,
    mergeContext: values,
    templateVersionId: args.templateVersionId ?? null,
  };
}

export async function loadTemplateContent(db: DB, versionId: string): Promise<EmailContent & { templateVersionId: string }> {
  const { data: v } = await db
    .from('email_template_versions')
    .select('id, subject, preheader, body_doc, sender_name, reply_to, reply_to_customer, template_id, email_templates!email_template_versions_template_id_fkey(category)')
    .eq('id', versionId)
    .maybeSingle();
  if (!v) throw new ComposeError('The email template for this message no longer exists.');
  const tmpl = (v as unknown as { email_templates: { category: EmailCategory } | null }).email_templates;
  return {
    templateVersionId: v.id,
    subject: v.subject,
    preheader: v.preheader,
    doc: v.body_doc,
    senderName: v.sender_name,
    replyTo: v.reply_to,
    replyToCustomer: v.reply_to_customer,
    category: tmpl?.category ?? 'transactional',
  };
}

/** Compose the email for a claimed job (render happens exactly once per job; see sender). */
export async function composeForJob(db: DB, job: EmailJob, info: BusinessInfo): Promise<ComposedEmail> {
  const ctx = (job.context ?? {}) as Partial<InlineJobContext> & MergeIds;
  const kind = mergeKindForJob(job);
  let content: EmailContent;
  let versionId: string | null = null;
  if (ctx.content) {
    content = ctx.content;
    versionId = job.template_version_id;
  } else if (job.template_version_id) {
    const t = await loadTemplateContent(db, job.template_version_id);
    content = t;
    versionId = t.templateVersionId;
  } else {
    throw new ComposeError('This email has no content.');
  }
  // The job's category is authoritative (it was fixed when the email was scheduled).
  content = { ...content, category: job.category === 'promotional' ? 'promotional' : 'transactional' };
  const sample = ctx.values === 'sample' || job.kind === 'test';
  const ids: MergeIds = { contactId: ctx.contactId ?? job.contact_id, opportunityId: ctx.opportunityId ?? job.opportunity_id, submissionId: ctx.submissionId ?? job.submission_id };
  const values = ctx.values === 'sample' ? sampleMergeValues(info, kind) : await buildMergeValues(db, ids, info, kind);
  return composeEmail({
    content,
    values,
    info,
    to: job.to_email,
    kind,
    templateVersionId: versionId,
    unsubscribeContactId: job.kind === 'automation' ? job.contact_id : null,
    sample,
    jobId: job.id,
  });
}

export const jsonOf = (v: unknown) => v as Json;
