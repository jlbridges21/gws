import 'server-only';
import crypto from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { appUrl, isProduction } from '@/lib/env';
import { getSecret } from './secrets';
import { getIntegrations, type ChatKind } from './settings';

export type LeadSummary = {
  submissionId: string;
  name: string;
  phone: string | null;
  email: string | null;
  service: string | null;
  address: string | null;
  message: string | null;
  formName: string;
  sourcePage: string | null;
  opportunityId: string | null;
  contactId: string | null;
  createdAt: string;
  isTest?: boolean;
};

export async function loadLeadSummary(submissionId: string): Promise<LeadSummary | null> {
  const db = createAdminClient();
  const { data: s } = await db
    .from('form_submissions')
    .select('id, name, phone, email, service, address, message, form_key, form_snapshot, source_page, opportunity_id, contact_id, created_at, is_test')
    .eq('id', submissionId)
    .maybeSingle();
  if (!s) return null;
  const snap = (s.form_snapshot ?? {}) as { formName?: string };
  return {
    submissionId: s.id, name: s.name ?? 'New lead', phone: s.phone, email: s.email, service: s.service, address: s.address,
    message: s.message, formName: snap.formName ?? s.form_key, sourcePage: s.source_page, opportunityId: s.opportunity_id,
    contactId: s.contact_id, createdAt: s.created_at, isTest: s.is_test,
  };
}

const leadLink = (l: LeadSummary) => `${appUrl()}/admin/${l.opportunityId ? `opportunities/${l.opportunityId}` : `contacts/${l.contactId}`}`;

export function leadText(l: LeadSummary) {
  return [
    `New lead: ${l.name}${l.service ? ` — ${l.service}` : ''}`,
    l.phone ? `Phone: ${l.phone}` : null,
    l.email ? `Email: ${l.email}` : null,
    l.address ? `Address: ${l.address}` : null,
    l.message ? `Message: ${l.message.slice(0, 280)}` : null,
    `Open: ${leadLink(l)}`,
  ].filter(Boolean).join('\n');
}

function chatPayload(kind: ChatKind, text: string) {
  if (kind === 'discord') return { content: text.slice(0, 1900) };
  if (kind === 'teams') return { text: text.replace(/\n/g, '\n\n') };
  return { text }; // Slack and Google Chat
}

/** True when the URL is an https webhook (no internal/loopback targets). */
export function isSafeWebhookUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[?::1)/.test(u.hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function post(url: string, body: string, headers: Record<string, string> = {}) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body, signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export async function sendChatAlert(l: LeadSummary, override?: { kind: ChatKind; url: string }) {
  const cfg = (await getIntegrations()).lead_alerts;
  const url = override?.url ?? (await getSecret('LEAD_ALERT_WEBHOOK_URL'));
  if (!url || (!override && !cfg.enabled)) return 'skipped';
  if (!isSafeWebhookUrl(url)) throw new Error('The chat webhook address must be an https:// URL.');
  await post(url, JSON.stringify(chatPayload(override?.kind ?? cfg.config.kind ?? 'slack', leadText(l))));
  return 'sent';
}

export async function sendSmsAlerts(l: LeadSummary, onlyTo?: string) {
  const cfg = (await getIntegrations()).twilio;
  const token = await getSecret('TWILIO_AUTH_TOKEN');
  const { accountSid, fromNumber, alertNumbers = [] } = cfg.config;
  if ((!cfg.enabled && !onlyTo) || !token || !accountSid || !fromNumber) return 'skipped';
  const to = onlyTo ? [onlyTo] : alertNumbers;
  const body = leadText(l).slice(0, 600);
  const auth = Buffer.from(`${accountSid}:${token}`).toString('base64');
  for (const n of to) {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
      method: 'POST',
      headers: { authorization: `Basic ${auth}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: n, From: fromNumber, Body: body }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Twilio returned HTTP ${res.status}`);
  }
  return 'sent';
}

/** Zapier / Make / any automation tool. Body is HMAC-SHA256 signed (X-GWS-Signature). */
export async function sendLeadWebhook(l: LeadSummary, force = false) {
  const cfg = (await getIntegrations()).lead_webhook;
  const url = await getSecret('LEAD_WEBHOOK_URL');
  if (!url || (!cfg.enabled && !force)) return 'skipped';
  if (!isSafeWebhookUrl(url)) throw new Error('The webhook address must be an https:// URL.');
  const body = JSON.stringify({ event: 'lead.created', test: !!l.isTest, lead: { ...l, link: leadLink(l) } });
  const secret = await getSecret('LEAD_WEBHOOK_SIGNING_SECRET');
  const headers: Record<string, string> = {};
  if (secret) headers['x-gws-signature'] = `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
  await post(url, body, headers);
  return 'sent';
}

/**
 * Fan out a new lead to every connected channel. Never throws: each channel fails independently,
 * and failures are recorded in the activity history (the lead itself is already saved).
 */
export async function notifyNewLead(submissionId: string) {
  const l = await loadLeadSummary(submissionId);
  if (!l || l.isTest) return;
  const db = createAdminClient();
  const channels: [string, () => Promise<string>][] = [
    ['Team chat alert', () => sendChatAlert(l)],
    ['Text alert', () => (isProduction() || process.env.ALLOW_SMS_OUTSIDE_PRODUCTION === '1' ? sendSmsAlerts(l) : Promise.resolve('skipped'))],
    ['Zapier/Make webhook', () => sendLeadWebhook(l)],
  ];
  await Promise.all(channels.map(async ([label, run]) => {
    try {
      await run();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'unknown error';
      console.error(`[lead-alerts] ${label} failed:`, msg);
      await db.rpc('log_activity', { p_type: 'integration.failed', p_summary: `${label} failed for a new lead (${msg.slice(0, 120)})`, p_entity_type: 'form_submission', p_entity_id: l.submissionId, p_contact_id: l.contactId ?? undefined, p_opportunity_id: l.opportunityId ?? undefined });
    }
  }));
}
