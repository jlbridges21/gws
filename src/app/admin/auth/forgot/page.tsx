import type { Metadata } from 'next';
import { AuthShell } from '../layout-shell';
import { ForgotForm } from './forgot-form';

export const metadata: Metadata = { title: 'Reset password', robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="Reset your password" subtitle="We’ll email you a secure link.">
      <ForgotForm />
    </AuthShell>
  );
}
