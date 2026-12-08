import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMember } from '@/lib/auth';
import { AuthShell } from '../auth/layout-shell';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  not_authorized: 'This account hasn’t been invited. Ask an administrator to send you an invitation.',
  link_expired: 'That sign-in link is invalid or has expired. Request a new one.',
  oauth_failed: 'Google sign-in didn’t complete. Please try again.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  if (await getMember()) redirect('/admin');
  return (
    <AuthShell title="Sign in" subtitle="Garrett Webb Solutions team access">
      <LoginForm initialError={error ? ERRORS[error] ?? 'Sign-in failed.' : undefined} next={next} />
    </AuthShell>
  );
}
