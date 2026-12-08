'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { requestPasswordReset } from '../../login/actions';

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  if (state && 'ok' in state) {
    return (
      <div className="space-y-4 text-sm text-slate-600">
        <p>If that email belongs to a team member, a reset link is on its way. Check your inbox.</p>
        <Link href="/admin/login" className="font-medium text-[#203056] hover:underline">Back to sign in</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" className="h-10" />
      </div>
      {state && 'error' in state && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <Button type="submit" className="h-10 w-full" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</Button>
      <Link href="/admin/login" className="block text-center text-sm text-slate-500 hover:text-slate-900">Back to sign in</Link>
    </form>
  );
}
