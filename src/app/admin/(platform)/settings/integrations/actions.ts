'use server';

import crypto from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { Resend } from 'resend';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { logActivity } from '@/lib/activity';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { INTEGRATION_SCHEMAS, type IntegrationKey } from '@/lib/integrations/settings';
import { deleteSecret, saveSecret, SECRET_NAMES, type SecretName } from '@/lib/integrations/secrets';
import { isSafeWebhookUrl, sendChatAlert, sendLeadWebhook, sendSmsAlerts, type LeadSummary } from '@/lib/integrations/lead-alerts';
import { sendSystemEmail } from '@/lib/email/system';
import type { Json } from '@/lib/supabase/database.types';

const LABEL: Record<IntegrationKey, string> = {
  google_ads: 'Google Ads conversion tracking', meta_pixel: 'Meta (Facebook) Pixel', lead_alerts: 'Team chat lead alerts',
  twilio: 'Text message lead alerts', lead_webhook: 'Zapier / Make webhook',
};

const done = () => {
  revalidateTag('site-settings', { expire: 0 });
  revalidatePath('/admin/settings/integrations');
};

export async function saveIntegration(key: IntegrationKey, input: { enabled: boolean; config: Record<string, unknown> }): Promise<ActionResult> {
  const member = await assertMember();
  const schema = INTEGRATION_SCHEMAS[key];
  if (!schema) return fail('Unknown integration.');
  const clean = Object.fromEntries(Object.entries(input.config).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && v.length === 0)));
  const parsed = schema.safeParse(clean);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0] ?? 'form'), i.message]));
    return fail('Please fix the highlighted fields.', fieldErrors);
  }
  const supabase = await createClient();
  const { error } = await supabase.from('integration_settings').upsert({ key, enabled: input.enabled, config: parsed.data as Json, updated_by: member.id, updated_at: new Date().toISOString() });
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'settings.integration', summary: `${input.enabled ? 'Turned on' : 'Updated'} ${LABEL[key]}`, actorId: member.id });
  done();
  return ok(undefined, 'Saved');
}

function validateSecret(name: SecretName, value: string): string | null {
  if (value.length > 2000) return 'That value is too long.';
  switch (name) {
    case 'RESEND_API_KEY': return /^re_[A-Za-z0-9_]{10,}$/.test(value) ? null : 'Resend API keys start with “re_”.';
    case 'RESEND_WEBHOOK_SECRET': return /^whsec_[A-Za-z0-9+/=]{10,}$/.test(value) ? null : 'The signing secret starts with “whsec_”.';
    case 'TWILIO_AUTH_TOKEN': return /^[a-f0-9]{32}$/i.test(value) ? null : 'Twilio auth tokens are 32 characters.';
    case 'LEAD_ALERT_WEBHOOK_URL':
    case 'LEAD_WEBHOOK_URL': return isSafeWebhookUrl(value) ? null : 'Use the full https:// webhook address.';
    case 'LEAD_WEBHOOK_SIGNING_SECRET': return value.length >= 16 ? null : 'Use at least 16 characters.';
  }
}

export async function saveSecretAction(name: SecretName, value: string): Promise<ActionResult<{ note?: string }>> {
  const member = await assertMember();
  if (!SECRET_NAMES.includes(name)) return fail('Unknown setting.');
  const v = value.trim();
  const problem = validateSecret(name, v);
  if (problem) return fail(problem);
  let note: string | undefined;
  if (name === 'RESEND_API_KEY') {
    // Confirm the key works before saving it.
    const res = await new Resend(v).domains.list().catch(() => null);
    if (res?.error && res.error.name !== 'restricted_api_key') return fail('Resend rejected that API key. Copy it again from resend.com → API Keys.');
    if (res?.error?.name === 'restricted_api_key') note = 'Saved. This key can send email but can’t read domain status — that’s fine.';
  }
  try {
    await saveSecret(name, v, member.id);
  } catch {
    return fail('Couldn’t save. Please try again.');
  }
  const supabase = await createClient();
  await logActivity(supabase, { type: 'settings.secret', summary: `Saved ${name.replaceAll('_', ' ').toLowerCase()}`, actorId: member.id });
  done();
  revalidatePath('/admin/settings/email');
  return ok({ note }, note ?? 'Saved securely');
}

export async function removeSecretAction(name: SecretName): Promise<ActionResult> {
  const member = await assertMember();
  if (!SECRET_NAMES.includes(name)) return fail('Unknown setting.');
  await deleteSecret(name);
  const supabase = await createClient();
  await logActivity(supabase, { type: 'settings.secret', summary: `Removed ${name.replaceAll('_', ' ').toLowerCase()}`, actorId: member.id });
  done();
  return ok(undefined, 'Removed');
}

export async function generateWebhookSecret(): Promise<ActionResult<{ secret: string }>> {
  const member = await assertMember();
  const secret = `gws_${crypto.randomBytes(24).toString('base64url')}`;
  await saveSecret('LEAD_WEBHOOK_SIGNING_SECRET', secret, member.id);
  done();
  // Shown once so it can be pasted into Zapier/Make for signature checks.
  return ok({ secret }, 'New signing secret created');
}

const sampleLead = (): LeadSummary => ({
  submissionId: '00000000-0000-4000-8000-000000000000', name: 'Test Lead (sample)', phone: '662.555.0100', email: 'test.lead@example.com',
  service: 'House Washing', address: '123 Main St, Tupelo, MS', message: 'This is a test alert from Settings → Integrations.', formName: 'Quick Quote',
  sourcePage: '/', opportunityId: null, contactId: null, createdAt: new Date().toISOString(), isTest: true,
});

export async function testIntegration(kind: 'email' | 'chat' | 'sms' | 'webhook', smsTo?: string): Promise<ActionResult> {
  const member = await assertMember();
  try {
    if (kind === 'email') {
      const r = await sendSystemEmail({
        to: member.email, kind: 'test', createdBy: member.id, subject: '[Test] Email delivery is working',
        heading: 'It works!', paragraphs: ['This test was sent from Settings → Integrations. If you’re reading it, Garrett Webb Solutions can send email.'],
      });
      return r.ok ? ok(undefined, r.status === 'sent' ? `Test email sent to ${member.email}` : `Test queued — status: ${r.status}`) : fail(r.error);
    }
    if (kind === 'chat') return (await sendChatAlert(sampleLead())) === 'sent' ? ok(undefined, 'Test alert sent — check your chat') : fail('Add the webhook address and turn the alert on first.');
    if (kind === 'sms') {
      if (!smsTo || !/^\+[1-9]\d{7,14}$/.test(smsTo)) return fail('Enter a phone number like +16625846019.');
      return (await sendSmsAlerts(sampleLead(), smsTo)) === 'sent' ? ok(undefined, `Test text sent to ${smsTo}`) : fail('Add your Twilio Account SID, auth token and sending number first.');
    }
    return (await sendLeadWebhook(sampleLead(), true)) === 'sent' ? ok(undefined, 'Test lead sent to your webhook') : fail('Add the webhook address first.');
  } catch (e) {
    return fail(`The test failed: ${e instanceof Error ? e.message : 'unknown error'}`);
  }
}

export async function saveGrowthSettings(input: { googleReviewUrl?: string; annualGoal?: string; speedToLeadMinutes?: number }): Promise<ActionResult> {
  const member = await assertMember();
  const patch: { google_review_url?: string | null; annual_revenue_goal_cents?: number | null; speed_to_lead_minutes?: number; updated_by: string } = { updated_by: member.id };
  if (input.googleReviewUrl !== undefined) {
    const url = input.googleReviewUrl.trim();
    if (url && !/^https:\/\/[^\s]+$/.test(url)) return fail('Paste the full review link starting with https://', { googleReviewUrl: 'Must start with https://' });
    patch.google_review_url = url || null;
  }
  if (input.annualGoal !== undefined) {
    const goalDollars = input.annualGoal.replace(/[$,\s]/g, '');
    if (goalDollars && !/^\d{1,9}$/.test(goalDollars)) return fail('Enter the goal in whole dollars, e.g. 1,000,000', { annualGoal: 'Whole dollars only' });
    patch.annual_revenue_goal_cents = goalDollars ? Number(goalDollars) * 100 : null;
  }
  if (input.speedToLeadMinutes !== undefined) {
    const minutes = Math.round(input.speedToLeadMinutes);
    if (!(minutes >= 5 && minutes <= 1440)) return fail('Pick between 5 minutes and 24 hours.');
    patch.speed_to_lead_minutes = minutes;
  }
  const supabase = await createClient();
  const { error } = await supabase.from('business_settings').update(patch).eq('id', 1);
  if (error) return fail(friendlyDbError(error));
  await logActivity(supabase, { type: 'settings.updated', summary: 'Updated growth settings', actorId: member.id });
  done();
  revalidatePath('/admin');
  revalidatePath('/admin/settings');
  return ok(undefined, 'Saved');
}
