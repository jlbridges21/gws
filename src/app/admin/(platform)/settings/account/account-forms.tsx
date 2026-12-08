'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { changePassword, updateProfile } from '../actions';

export function AccountForms({ email, fullName }: { email: string; fullName: string }) {
  const [name, setName] = useState(fullName);
  const [pw, setPw] = useState('');
  const [pending, start] = useTransition();
  return (
    <>
      <form className="space-y-4 rounded-lg border bg-white p-5" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateProfile({ fullName: name }); if (r.ok) toast.success('Profile updated'); else toast.error(r.error); }); }}>
        <h2 className="text-base font-semibold">Profile</h2>
        <div className="space-y-1.5"><Label>Email</Label><Input value={email} disabled /></div>
        <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></div>
        <Button type="submit" disabled={pending}>Save</Button>
      </form>
      <form className="space-y-4 rounded-lg border bg-white p-5" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await changePassword({ password: pw }); if (r.ok) { setPw(''); toast.success('Password updated'); } else toast.error(r.error); }); }}>
        <div>
          <h2 className="text-base font-semibold">Password</h2>
          <p className="mt-0.5 text-sm text-slate-500">Optional if you sign in with Google.</p>
        </div>
        <div className="space-y-1.5"><Label htmlFor="pw">New password</Label><Input id="pw" type="password" autoComplete="new-password" minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <Button type="submit" disabled={pending || pw.length < 10}>Update password</Button>
      </form>
    </>
  );
}
