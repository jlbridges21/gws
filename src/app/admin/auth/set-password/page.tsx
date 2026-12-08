import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { AuthShell } from '../layout-shell';
import { SetPasswordForm } from './set-password-form';

export const metadata: Metadata = { title: 'Set password', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function SetPasswordPage() {
  const member = await requireMember();
  return (
    <AuthShell title="Choose a password" subtitle={member.email}>
      <SetPasswordForm />
    </AuthShell>
  );
}
