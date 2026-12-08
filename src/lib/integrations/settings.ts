import 'server-only';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';

export const CHAT_KINDS = ['slack', 'google_chat', 'discord', 'teams'] as const;
export type ChatKind = (typeof CHAT_KINDS)[number];

const e164 = z.string().regex(/^\+[1-9]\d{7,14}$/, 'Use international format, e.g. +16625846019');

/** Non-secret connector configuration. Secrets live in integration_secrets (see secrets.ts). */
export const INTEGRATION_SCHEMAS = {
  google_ads: z.object({ conversionId: z.string().regex(/^AW-\d{6,12}$/, 'Looks like AW-1234567890').optional(), leadLabel: z.string().max(60).optional(), callLabel: z.string().max(60).optional() }),
  meta_pixel: z.object({ pixelId: z.string().regex(/^\d{8,20}$/, 'Pixel IDs are 8–20 digits').optional() }),
  lead_alerts: z.object({ kind: z.enum(CHAT_KINDS).optional() }),
  twilio: z.object({ accountSid: z.string().regex(/^AC[a-f0-9]{32}$/i, 'Starts with AC followed by 32 characters').optional(), fromNumber: e164.optional(), alertNumbers: z.array(e164).max(10).optional() }),
  lead_webhook: z.object({}),
} as const;
export type IntegrationKey = keyof typeof INTEGRATION_SCHEMAS;
export type IntegrationConfig<K extends IntegrationKey> = z.infer<(typeof INTEGRATION_SCHEMAS)[K]>;
export type Integrations = { [K in IntegrationKey]: { enabled: boolean; config: IntegrationConfig<K> } };

export async function getIntegrations(): Promise<Integrations> {
  const { data } = await createAdminClient().from('integration_settings').select('key, enabled, config');
  const out = {} as Record<string, { enabled: boolean; config: unknown }>;
  for (const k of Object.keys(INTEGRATION_SCHEMAS) as IntegrationKey[]) {
    const row = data?.find((r) => r.key === k);
    const parsed = INTEGRATION_SCHEMAS[k].safeParse(row?.config ?? {});
    out[k] = { enabled: !!row?.enabled, config: parsed.success ? parsed.data : {} };
  }
  return out as Integrations;
}
