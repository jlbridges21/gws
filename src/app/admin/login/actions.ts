'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { claimAccess } from '@/lib/auth';
import { appUrl, isProduction } from '@/lib/env';

const safeNext = (n?: string | null) => (n && n.startsWith('/admin') && !n.startsWith('//') ? n : '/admin');

export async function signInWithPassword(_: unknown, formData: FormData) {
  const parsed = z.object({ email: z.email(), password: z.string().min(1) }).safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: 'Enter your email and password.' };
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  // Durable brute-force limit (relaxed outside production so automated tests can sign in repeatedly).
  const max = isProduction() ? 20 : 1000;
  const { data: allowed } = await createAdminClient().rpc('rate_limit_hit', { p_key: `login:${ip}`, p_window_seconds: 900, p_max: max });
  if (allowed === false) return { error: 'Too many attempts. Please wait a few minutes and try again.' };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: 'Incorrect email or password.' };
  if (!(await claimAccess(data.user))) {
    await supabase.auth.signOut();
    return { error: 'This account doesn’t have access. Ask an administrator for an invitation.' };
  }
  redirect(safeNext(formData.get('next') as string | null));
}

export async function signInWithGoogle(formData: FormData) {
  const supabase = await createClient();
  const next = safeNext(formData.get('next') as string | null);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${appUrl()}/admin/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect('/admin/login?error=oauth_failed');
  redirect(data.url);
}

export async function requestPasswordReset(_: unknown, formData: FormData) {
  const email = z.email().safeParse(formData.get('email'));
  if (!email.success) return { error: 'Enter a valid email address.' };
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const admin = createAdminClient();
  const { data: allowed } = await admin.rpc('rate_limit_hit', { p_key: `reset:${ip}`, p_window_seconds: 3600, p_max: 5 });
  if (allowed === false) return { ok: true };
  // Only team members get reset emails; the response is identical either way.
  const { data: member } = await admin.from('team_members').select('id').ilike('email', email.data).eq('status', 'active').maybeSingle();
  if (member) {
    const { sendAccountEmail } = await import('@/lib/team/account-emails');
    await sendAccountEmail('recovery', email.data).catch((e) => console.error('[password-reset] send failed', e instanceof Error ? e.message : e));
  }
  return { ok: true };
}
