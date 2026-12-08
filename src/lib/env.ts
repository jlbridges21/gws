import 'server-only';
import { z } from 'zod';

/**
 * Server-side environment. Public (NEXT_PUBLIC_*) values are safe in the browser;
 * everything else must stay server-only.
 */
const schema = z.object({
  APP_ENV: z.enum(['development', 'test', 'preview', 'staging', 'production']).default('development'),
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3000'),
  NEXT_PUBLIC_APP_URL: z.url().default('http://app.localhost:3000'),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  RESEND_API_KEY: z.string().optional(),
  RESEND_WEBHOOK_SECRET: z.string().optional(),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  CRON_SECRET: z.string().min(16).optional(),
  UNSUBSCRIBE_SECRET: z.string().min(16).optional(),
  /** live = real delivery; sandbox = only team members & allowlist; log = never call provider */
  EMAIL_DELIVERY_MODE: z.enum(['live', 'sandbox', 'log']).optional(),
  EMAIL_SANDBOX_ALLOWLIST: z.string().optional(),
  INITIAL_ADMIN_EMAILS: z.string().optional(),
});

let cached: z.infer<typeof schema> | null = null;

export function env() {
  if (cached) return cached;
  const raw = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY,
  };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid server environment configuration: ${missing}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProduction = () => env().APP_ENV === 'production';

/** Email delivery mode: production defaults to live, everything else to sandbox. */
export function emailMode(): 'live' | 'sandbox' | 'log' {
  const e = env();
  if (e.EMAIL_DELIVERY_MODE) {
    // Non-production environments can never be switched to live delivery.
    if (e.EMAIL_DELIVERY_MODE === 'live' && e.APP_ENV !== 'production') return 'sandbox';
    return e.EMAIL_DELIVERY_MODE;
  }
  return e.APP_ENV === 'production' ? 'live' : 'sandbox';
}

export const siteUrl = () => env().NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
export const appUrl = () => env().NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
