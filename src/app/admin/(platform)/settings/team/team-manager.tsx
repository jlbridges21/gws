'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Copy, MailPlus, RotateCw, UserMinus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { initials } from '@/lib/format';
import { cancelInvitation, inviteMember, resendInvitation, revokeMember } from './actions';

type MemberRow = { id: string; email: string; name: string | null; avatarUrl: string | null; status: 'active' | 'revoked'; joined: string; lastSeen: string; revokedOn: string | null };
type InviteRow = { id: string; email: string; sent: string; expired: boolean };

function ManualLink({ link, onClose }: { link: string; onClose: () => void }) {
  return (
    <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="font-medium">The invitation email couldn’t be sent.</p>
      <p className="mt-1">Share this one-time link with them directly (it expires in 24 hours):</p>
      <div className="mt-2 flex gap-2">
        <Input readOnly value={link} className="h-8 bg-white text-xs" onFocus={(e) => e.currentTarget.select()} />
        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(link); toast.success('Link copied'); }}><Copy /> Copy</Button>
      </div>
      <button className="mt-2 text-xs underline" onClick={onClose}>Done</button>
    </div>
  );
}

export function TeamManager({ meId, members, invites }: { meId: string; members: MemberRow[]; invites: InviteRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [manualLink, setManualLink] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const active = members.filter((m) => m.status === 'active');
  const revoked = members.filter((m) => m.status === 'revoked');

  const submitInvite = () =>
    start(async () => {
      setError(null);
      const r = await inviteMember(email);
      if (!r.ok) return setError(r.error);
      setEmail('');
      setOpen(false);
      if (r.data?.link) setManualLink(r.data.link);
      toast.success(r.message ?? 'Invitation created');
    });

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Team members</h2>
            <p className="text-sm text-slate-500">Everyone on the team has full access. People can sign in with Google or a password using the invited email address.</p>
          </div>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(null); }}>
            <DialogTrigger render={<Button><MailPlus /> Invite</Button>} />
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite a team member</DialogTitle>
                <DialogDescription>They’ll get an email with a one-time link. They must sign in using this exact email address.</DialogDescription>
              </DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); submitInvite(); }} className="space-y-2">
                <Input type="email" required autoFocus placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" />
                {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                <DialogFooter>
                  <Button type="submit" disabled={pending || !email}>{pending ? 'Sending…' : 'Send invitation'}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        {manualLink && <ManualLink link={manualLink} onClose={() => setManualLink(null)} />}
        <ul className="divide-y rounded-lg border bg-white">
          {active.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-3">
              {m.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full object-cover" />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(m.name ?? m.email)}</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{m.name ?? m.email} {m.id === meId && <span className="text-slate-400">(you)</span>}</p>
                <p className="truncate text-xs text-slate-500">{m.email} · Joined {m.joined} · Last sign-in {m.lastSeen}</p>
              </div>
              <Badge variant="secondary" className="hidden sm:inline-flex">Administrator</Badge>
              <AlertDialog>
                <AlertDialogTrigger render={<Button variant="ghost" size="sm" disabled={active.length <= 1} title={active.length <= 1 ? 'The last administrator can’t be removed' : undefined}><UserMinus /> Remove</Button>} />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove {m.id === meId ? 'your own' : `${m.name ?? m.email}'s`} access?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {m.id === meId
                        ? 'You will be signed out immediately and can only regain access if another team member invites you again.'
                        : 'They will lose access immediately, even if they are signed in right now. Their past activity stays in the history. You can invite them again later.'}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      onClick={() => start(async () => {
                        const r = await revokeMember(m.id);
                        if (!r.ok) return void toast.error(r.error);
                        toast.success(r.message ?? 'Access removed');
                        if (m.id === meId) router.push('/admin/login');
                      })}
                    >
                      Remove access
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">Pending invitations</h2>
        {invites.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-white px-4 py-6 text-center text-sm text-slate-500">No pending invitations.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-white">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{i.email}</p>
                  <p className="text-xs text-slate-500">Sent {i.sent}{i.expired && <span className="text-amber-700"> · Expired</span>}</p>
                </div>
                <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => {
                  const r = await resendInvitation(i.id);
                  if (!r.ok) return void toast.error(r.error);
                  if (r.data?.link) setManualLink(r.data.link);
                  toast.success(r.message ?? 'Invitation resent');
                })}><RotateCw /> Resend</Button>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => {
                  const r = await cancelInvitation(i.id);
                  if (r.ok) toast.success('Invitation canceled'); else toast.error(r.error);
                })}><X /> Cancel</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {revoked.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold text-slate-500">Former members</h2>
          <ul className="divide-y rounded-lg border bg-white">
            {revoked.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-3 text-sm text-slate-500">
                <span className="min-w-0 flex-1 truncate">{m.name ?? m.email} · {m.email}</span>
                <span className="text-xs">Removed {m.revokedOn}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">To restore someone’s access, invite their email address again.</p>
        </section>
      )}
    </div>
  );
}
