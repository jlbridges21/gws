import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { claimAccess } from '@/lib/auth';

/** OAuth (Google) return URL. Access is granted only to invited/authorized emails. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next');
  const dest = next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
  if (!code) return NextResponse.redirect(new URL('/admin/login?error=oauth_failed', url));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL('/admin/login?error=oauth_failed', url));
  if (!(await claimAccess(data.user))) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL('/admin/login?error=not_authorized', url));
  }
  return NextResponse.redirect(new URL(dest, url));
}
