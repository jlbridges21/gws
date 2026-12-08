import type { Metadata } from 'next';
import Image from 'next/image';
import { maskEmail, resolveUnsubscribeToken } from '@/lib/email/unsubscribe-service';
import { UnsubscribeForm } from './unsubscribe-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Email preferences · Garrett Webb Solutions', robots: { index: false, follow: false } };

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sample = token === 'sample';
  const resolved = sample ? null : await resolveUnsubscribeToken(token);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-100 px-4 py-12 font-sans">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/site-assets/brand/logo.png" alt="" width={40} height={40} className="size-10 rounded-full" />
          <span className="text-sm font-semibold text-slate-900">Garrett Webb Solutions</span>
        </div>
        {sample ? (
          <div>
            <h1 className="text-xl font-semibold text-slate-900">This is a sample link</h1>
            <p className="mt-2 text-sm text-slate-600">
              This unsubscribe link came from a preview or test email, so nothing was changed. In real emails, this link lets the recipient stop
              promotional emails.
            </p>
          </div>
        ) : resolved ? (
          <UnsubscribeForm token={token} masked={maskEmail(resolved.email)} />
        ) : (
          <div>
            <h1 className="text-xl font-semibold text-slate-900">This link isn’t valid</h1>
            <p className="mt-2 text-sm text-slate-600">The unsubscribe link may be incomplete. Try opening it again from the email, or reply to the email and we’ll remove you.</p>
          </div>
        )}
      </div>
    </main>
  );
}
