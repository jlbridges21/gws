import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { AccountForms } from './account-forms';

export const metadata: Metadata = { title: 'Account' };

export default async function AccountPage() {
  const me = await requireMember();
  return (
    <div className="max-w-xl space-y-6">
      <AccountForms email={me.email} fullName={me.fullName ?? ''} />
      <form action="/admin/auth/signout" method="post" className="rounded-lg border bg-white p-5">
        <h2 className="text-base font-semibold">Sign out</h2>
        <p className="mb-3 mt-0.5 text-sm text-slate-500">Ends your session on this device.</p>
        <button type="submit" className="h-8 rounded-lg border px-3 text-sm font-medium hover:bg-slate-50">Sign out</button>
      </form>
    </div>
  );
}
