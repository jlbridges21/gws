import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';
import type { EmailContent } from './compose';
import type { MergeContextKind } from './merge-fields';
import { asDoc, stableStringify, validateTemplate } from './template';

type DB = SupabaseClient<Database>;
type VersionRow = Database['public']['Tables']['email_template_versions']['Row'];

export const isEmailAddress = (s: string) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(s.trim());

export function versionToContent(v: Pick<VersionRow, 'subject' | 'preheader' | 'body_doc' | 'sender_name' | 'reply_to' | 'reply_to_customer'>, category: 'transactional' | 'promotional'): EmailContent {
  return { subject: v.subject, preheader: v.preheader, doc: v.body_doc, senderName: v.sender_name, replyTo: v.reply_to, replyToCustomer: v.reply_to_customer, category };
}

/** Validation shared by every save path; returns user-facing messages. */
export function checkContent(c: EmailContent, kind: MergeContextKind): string[] {
  const issues = validateTemplate({ subject: c.subject, preheader: c.preheader, doc: c.doc }, kind).map((i) => `${i.where}: ${i.message}`);
  if (c.replyTo && !isEmailAddress(c.replyTo)) issues.push('Reply-to: enter a valid email address or leave it blank.');
  if (c.senderName && /[<>"@]/.test(c.senderName)) issues.push('Sender name: use a plain name without email addresses or symbols like < >.');
  return issues;
}

const same = (a: unknown, b: unknown) => stableStringify(a) === stableStringify(b);

export function contentChanged(v: VersionRow | null, c: EmailContent): boolean {
  if (!v) return true;
  return !(
    v.subject === c.subject &&
    (v.preheader ?? '') === (c.preheader ?? '') &&
    (v.sender_name ?? '') === (c.senderName ?? '') &&
    (v.reply_to ?? '') === (c.replyTo ?? '') &&
    v.reply_to_customer === !!c.replyToCustomer &&
    same(v.body_doc, asDoc(c.doc))
  );
}

/**
 * Save content as a NEW immutable version (version + 1) and point the template at it.
 * Returns the current version id unchanged when nothing changed.
 */
export async function saveTemplateVersion(db: DB, templateId: string, c: EmailContent, memberId: string): Promise<{ versionId: string; created: boolean }> {
  const { data: t, error: te } = await db.from('email_templates').select('id, current_version_id, category').eq('id', templateId).single();
  if (te || !t) throw new Error('Template not found');
  let current: VersionRow | null = null;
  if (t.current_version_id) {
    const { data } = await db.from('email_template_versions').select('*').eq('id', t.current_version_id).single();
    current = data;
  }
  if (!contentChanged(current, c)) {
    if (t.category !== c.category) await db.from('email_templates').update({ category: c.category }).eq('id', templateId);
    return { versionId: current!.id, created: false };
  }
  const { data: max } = await db.from('email_template_versions').select('version').eq('template_id', templateId).order('version', { ascending: false }).limit(1).maybeSingle();
  const { data: v, error } = await db
    .from('email_template_versions')
    .insert({
      template_id: templateId,
      version: (max?.version ?? 0) + 1,
      subject: c.subject.trim(),
      preheader: c.preheader?.trim() || null,
      body_doc: asDoc(c.doc) as unknown as Json,
      sender_name: c.senderName?.trim() || null,
      reply_to: c.replyTo?.trim() || null,
      reply_to_customer: !!c.replyToCustomer,
      created_by: memberId,
    })
    .select('id')
    .single();
  if (error || !v) {
    if (error?.code === '23505') throw new Error('CONFLICT: Someone else saved this email at the same time. Reload and try again.');
    throw new Error(error?.message ?? 'Could not save');
  }
  const { error: ue } = await db.from('email_templates').update({ current_version_id: v.id, category: c.category }).eq('id', templateId);
  if (ue) throw new Error(ue.message);
  return { versionId: v.id, created: true };
}
