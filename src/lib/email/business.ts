import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { siteUrl } from '@/lib/env';
import { displayPhone } from '@/lib/phone';

export const DEFAULT_BUSINESS_NAME = 'Garrett Webb Solutions';
export const DEFAULT_BUSINESS_PHONE = '662.584.6019';

export type BusinessInfo = {
  name: string;
  phone: string;
  phoneDigits: string;
  email: string;
  website: string;
  reviewUrl: string;
  timezone: string;
  senderName: string;
  senderEmail: string | null;
  defaultReplyTo: string | null;
  mailingAddress: string | null;
  sendingEnabled: boolean;
};

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Read the live website content defensively (its schema is owned by the website editor). */
export async function loadLiveContent(db: SupabaseClient<Database>): Promise<Record<string, unknown> | null> {
  try {
    const { data } = await db.rpc('get_live_site');
    const content = (data as { content?: unknown } | null)?.content;
    return content && typeof content === 'object' ? (content as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function loadBusinessInfo(db: SupabaseClient<Database>): Promise<BusinessInfo> {
  const [{ data: s }, content] = await Promise.all([db.from('business_settings').select('*').eq('id', 1).maybeSingle(), loadLiveContent(db)]);
  const biz = (content?.business ?? {}) as Record<string, unknown>;
  const phoneRaw = str(biz.phone) ?? str(biz.phoneNumber) ?? DEFAULT_BUSINESS_PHONE;
  let digits = phoneRaw.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1);
  return {
    name: str(biz.name) ?? str(biz.businessName) ?? s?.sender_name ?? DEFAULT_BUSINESS_NAME,
    phone: displayPhone(phoneRaw) || phoneRaw,
    phoneDigits: digits,
    email: str(biz.email) ?? s?.default_reply_to ?? s?.sender_email ?? '',
    website: siteUrl(),
    // Google review link from Settings → Integrations; falls back to the Google profile search link, then the website.
    reviewUrl: str(s?.google_review_url) ?? str((biz.socials as Record<string, unknown> | undefined)?.google) ?? siteUrl(),
    timezone: s?.timezone ?? 'America/Chicago',
    senderName: str(s?.sender_name) ?? DEFAULT_BUSINESS_NAME,
    senderEmail: str(s?.sender_email),
    defaultReplyTo: str(s?.default_reply_to),
    mailingAddress: str(s?.mailing_address),
    sendingEnabled: !!s?.email_sending_enabled,
  };
}

export function businessValues(b: BusinessInfo): Record<string, string> {
  return {
    'business.name': b.name,
    'business.phone': b.phone,
    'business.phone_digits': b.phoneDigits,
    'business.email': b.email,
    'business.website': b.website,
    'business.review_url': b.reviewUrl,
  };
}

/** Form display names from the live website content (falls back to the key). */
export function formNamesFromContent(content: Record<string, unknown> | null): Record<string, string> {
  const out: Record<string, string> = {};
  const forms = content?.forms;
  const take = (key: unknown, f: unknown) => {
    if (typeof key !== 'string' || !f || typeof f !== 'object') return;
    const o = f as Record<string, unknown>;
    const name = str(o.name) ?? str(o.title) ?? str(o.label);
    if (name) out[key] = name;
  };
  if (Array.isArray(forms)) forms.forEach((f) => take((f as Record<string, unknown>)?.key ?? (f as Record<string, unknown>)?.id, f));
  else if (forms && typeof forms === 'object') Object.entries(forms).forEach(([k, f]) => take((f as Record<string, unknown>)?.key ?? k, f));
  return out;
}

export function prettyFormKey(key: string) {
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
