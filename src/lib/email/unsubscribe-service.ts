import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { logActivity } from '@/lib/activity';
import { tokenMatchesEmail, unsubscribeSecret, verifyUnsubscribeToken } from './unsubscribe';

export type ResolvedToken = { contactId: string; email: string };

export function maskEmail(email: string) {
  const [user, domain] = email.split('@');
  if (!domain) return '***';
  return `${user.slice(0, 1)}${'*'.repeat(Math.max(2, Math.min(6, user.length - 1)))}@${domain}`;
}

/** Verify the signature and find which address the token was issued for. */
export async function resolveUnsubscribeToken(token: string): Promise<ResolvedToken | null> {
  const secret = unsubscribeSecret();
  if (!secret) return null;
  const p = verifyUnsubscribeToken(token, secret);
  if (!p) return null;
  const db = createAdminClient();
  const [{ data: contact }, { data: jobs }] = await Promise.all([
    db.from('contacts').select('id, email').eq('id', p.contactId).maybeSingle(),
    db.from('email_jobs').select('to_email').eq('contact_id', p.contactId).order('created_at', { ascending: false }).limit(100),
  ]);
  const candidates = [contact?.email, ...(jobs ?? []).map((j) => j.to_email)].filter((e): e is string => !!e);
  const email = candidates.find((e) => tokenMatchesEmail(p, e, secret));
  return email ? { contactId: p.contactId, email: email.trim().toLowerCase() } : null;
}

/**
 * Unsubscribe from PROMOTIONAL email. Transactional messages (e.g. replies about an inquiry the
 * person submits) can still be sent. Policy for automations: every active enrollment that still has
 * a promotional email waiting is canceled entirely (so the remaining sequence stops), and any other
 * waiting promotional email to this address is canceled. Idempotent. A new website inquiry never
 * removes the suppression.
 */
export async function performUnsubscribe(token: string): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const r = await resolveUnsubscribeToken(token);
  if (!r) return { ok: false, error: 'This unsubscribe link is invalid or has expired.' };
  const db = createAdminClient();
  const { data: inserted, error } = await db
    .from('email_suppressions')
    .upsert({ email_normalized: r.email, scope: 'promotional', reason: 'unsubscribe', contact_id: r.contactId, note: 'Unsubscribed using the link in an email' }, { onConflict: 'email_normalized,scope', ignoreDuplicates: true })
    .select('id');
  if (error) return { ok: false, error: 'Something went wrong. Please try again.' };
  const isNew = (inserted ?? []).length > 0;

  const { data: pending } = await db
    .from('email_jobs')
    .select('id, enrollment_id')
    .eq('status', 'scheduled')
    .eq('category', 'promotional')
    .ilike('to_email', r.email);
  const enrollments = new Set((pending ?? []).map((j) => j.enrollment_id).filter((x): x is string => !!x));
  for (const id of enrollments) {
    await db.rpc('cancel_enrollment', { p_enrollment_id: id, p_reason: 'Unsubscribed from promotional emails' });
  }
  const loose = (pending ?? []).filter((j) => !j.enrollment_id).map((j) => j.id);
  if (loose.length) {
    await db.from('email_jobs').update({ status: 'canceled', status_reason: 'Unsubscribed from promotional emails' }).in('id', loose).eq('status', 'scheduled');
  }
  if (isNew || enrollments.size) await logActivity(db, {
    type: 'email.unsubscribed',
    summary: 'Unsubscribed from promotional emails',
    entityType: 'contact',
    entityId: r.contactId,
    contactId: r.contactId,
    details: { canceledEnrollments: enrollments.size },
  });
  return { ok: true, email: r.email };
}
