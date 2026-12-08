import 'server-only';
import { Resend } from 'resend';
import { emailMode, env } from '@/lib/env';
import { getSecret } from '@/lib/integrations/secrets';

export type DomainCheck = { state: 'verified' | 'not_verified' | 'not_found' | 'unknown' | 'no_key' | 'no_sender'; detail: string };

/** Ask Resend for the sender domain's verification status. Never claims "verified" without evidence. */
export async function checkSenderDomain(senderEmail: string | null): Promise<DomainCheck> {
  const key = await getSecret('RESEND_API_KEY');
  if (!senderEmail) return { state: 'no_sender', detail: 'No sender email set.' };
  if (!key) return { state: 'no_key', detail: 'No email provider API key on this server, so the domain can’t be checked.' };
  const domain = senderEmail.split('@')[1]?.toLowerCase();
  try {
    const res = await Promise.race([
      new Resend(key).domains.list(),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000)),
    ]);
    if (res.error) {
      return { state: 'unknown', detail: res.error.name === 'restricted_api_key' ? 'Unknown — the API key is limited to sending, so it can’t read domain status.' : 'Unknown — the provider didn’t return domain status.' };
    }
    const d = res.data?.data.find((x) => x.name.toLowerCase() === domain || domain?.endsWith(`.${x.name.toLowerCase()}`));
    if (!d) return { state: 'not_found', detail: `${domain} isn’t set up in the email provider yet.` };
    if (d.status === 'verified') return { state: 'verified', detail: `${d.name} is verified.` };
    return { state: 'not_verified', detail: `${d.name} is ${d.status.replace(/_/g, ' ')}. Emails may not send until it’s verified.` };
  } catch {
    return { state: 'unknown', detail: 'Unknown — couldn’t reach the email provider.' };
  }
}

export async function configStatus() {
  const e = env();
  const [apiKey, webhookSecret] = await Promise.all([getSecret('RESEND_API_KEY'), getSecret('RESEND_WEBHOOK_SECRET')]);
  return {
    mode: emailMode(),
    configuredMode: e.EMAIL_DELIVERY_MODE ?? null,
    appEnv: e.APP_ENV,
    apiKey: !!apiKey,
    webhookSecret: !!webhookSecret,
    cronSecret: !!e.CRON_SECRET,
    unsubscribeSecret: !!e.UNSUBSCRIBE_SECRET,
    sandboxAllowlistCount: (e.EMAIL_SANDBOX_ALLOWLIST ?? '').split(',').filter((s) => s.trim()).length,
  };
}
