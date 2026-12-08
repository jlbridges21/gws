import 'server-only';
import crypto from 'node:crypto';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Integration secrets (API keys, tokens, webhook URLs) can come from:
 *   1. a server environment variable (Vercel) — always wins, or
 *   2. Settings → Integrations, stored AES-256-GCM encrypted in `integration_secrets`
 *      (service-role only; never sent to the browser).
 * Encryption key: INTEGRATIONS_ENCRYPTION_KEY if set, otherwise derived from the
 * Supabase service-role key (rotating that key means re-entering saved secrets).
 */
export const SECRET_NAMES = ['RESEND_API_KEY', 'RESEND_WEBHOOK_SECRET', 'TWILIO_AUTH_TOKEN', 'LEAD_ALERT_WEBHOOK_URL', 'LEAD_WEBHOOK_URL', 'LEAD_WEBHOOK_SIGNING_SECRET'] as const;
export type SecretName = (typeof SECRET_NAMES)[number];

function key(): Buffer {
  const base = process.env.INTEGRATIONS_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!base) throw new Error('No encryption key available for integration secrets.');
  return Buffer.from(crypto.hkdfSync('sha256', base, 'gws-integration-secrets', 'v1', 32));
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.');
}

export function decryptSecret(payload: string): string | null {
  try {
    const [v, iv, tag, data] = payload.split('.');
    if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}

let cache: { at: number; values: Map<string, string> } | null = null;
const TTL = 30_000;

async function loadSaved(): Promise<Map<string, string>> {
  if (cache && Date.now() - cache.at < TTL) return cache.values;
  const values = new Map<string, string>();
  try {
    const { data } = await createAdminClient().from('integration_secrets').select('name, ciphertext');
    for (const r of data ?? []) {
      const v = decryptSecret(r.ciphertext);
      if (v) values.set(r.name, v);
    }
  } catch (e) {
    console.error('[secrets] could not load saved secrets', e instanceof Error ? e.message : e);
  }
  cache = { at: Date.now(), values };
  return values;
}

export async function getSecret(name: SecretName): Promise<string | undefined> {
  const fromEnv = process.env[name];
  if (fromEnv) return fromEnv;
  return (await loadSaved()).get(name);
}

export type SecretStatus = { source: 'env' | 'saved' | 'none'; hint: string | null };

export async function secretStatus(name: SecretName): Promise<SecretStatus> {
  if (process.env[name]) return { source: 'env', hint: mask(process.env[name]!) };
  const v = (await loadSaved()).get(name);
  return v ? { source: 'saved', hint: mask(v) } : { source: 'none', hint: null };
}

function mask(v: string) {
  return v.length <= 6 ? '••••' : `••••${v.slice(-4)}`;
}

export async function saveSecret(name: SecretName, value: string, memberId: string) {
  const db = createAdminClient();
  const { error } = await db.from('integration_secrets').upsert({ name, ciphertext: encryptSecret(value), last4: value.slice(-4), updated_at: new Date().toISOString(), updated_by: memberId });
  cache = null;
  if (error) throw new Error(error.message);
}

export async function deleteSecret(name: SecretName) {
  await createAdminClient().from('integration_secrets').delete().eq('name', name);
  cache = null;
}
