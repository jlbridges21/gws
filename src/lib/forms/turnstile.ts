import 'server-only';
import { env } from '@/lib/env';

/** Server-side Cloudflare Turnstile verification (siteverify). */
export async function verifyTurnstile(token: string | undefined, ip?: string): Promise<boolean> {
  const secret = env().TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || token.length > 4096) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== 'unknown') body.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (e) {
    // If Cloudflare is unreachable, fail closed (visitor can retry or call).
    console.error('[turnstile] verification error', e instanceof Error ? e.message : e);
    return false;
  }
}
