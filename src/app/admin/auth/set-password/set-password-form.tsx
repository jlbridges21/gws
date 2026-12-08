'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { setPassword } from './actions';

export function SetPasswordForm() {
  const [state, action, pending] = useActionState(setPassword, undefined);
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required className="h-10" />
        <p className="text-xs text-slate-500">At least 10 characters.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Confirm password</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="h-10" />
      </div>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <Button type="submit" className="h-10 w-full" disabled={pending}>{pending ? 'Saving…' : 'Save password'}</Button>
      <Link href="/admin" className="block text-center text-sm text-slate-500 hover:text-slate-900">Skip — I’ll use Google sign-in</Link>
    </form>
  );
}
