import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { claimAccess } from '@/lib/auth';

/** Email links (invitation, password recovery). Verifies the one-time token server-side. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  if (!tokenHash || !type || !['invite', 'recovery', 'magiclink', 'signup', 'email'].includes(type)) {
    return NextResponse.redirect(new URL('/admin/login?error=link_expired', url));
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.user) return NextResponse.redirect(new URL('/admin/login?error=link_expired', url));
  if (!(await claimAccess(data.user))) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL('/admin/login?error=not_authorized', url));
  }
  const dest = type === 'invite' || type === 'recovery' ? '/admin/auth/set-password' : '/admin';
  return NextResponse.redirect(new URL(dest, url));
}
