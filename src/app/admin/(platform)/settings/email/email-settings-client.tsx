'use client';
import { useState, useTransition } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Loader2, Plus, Search, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { NativeSelect } from '@/components/email/native-select';
import { SentEmailPreviewButton } from '@/components/email/sent-email-preview';
import { JobStatusBadge } from '@/components/email/status-badge';
import { addSuppressionAction, removeSuppressionAction, saveSenderSettingsAction, sendSettingsTestAction, setSendingEnabledAction } from './actions';

export function SendingSwitch({ enabled, hasSender }: { enabled: boolean; hasSender: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<null | boolean>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3">
      <Switch checked={enabled} disabled={pending} onCheckedChange={(c) => setConfirm(c)} className="mt-0.5" aria-label="Send emails" />
      <div className="text-sm">
        <p className="font-semibold text-slate-900">Send emails {enabled ? 'is on' : 'is off'}</p>
        <p className="text-slate-500">
          {enabled ? 'Notifications, automations and test emails are delivered (subject to the delivery mode below).' : 'No email is sent. Anything due is marked “Suppressed” and won’t be sent later.'}
        </p>
        {!hasSender && <p className="mt-1 text-amber-700">Set a sender email below before turning this on.</p>}
      </div>
      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm ? 'Turn email sending on?' : 'Turn email sending off?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm
                ? 'Team notifications and automation emails will start going out. Emails that were suppressed while sending was off are not resent.'
                : 'Every email that comes due while sending is off — including team notifications and customer confirmations — is marked “Suppressed” and will not be sent later.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant={confirm ? 'default' : 'destructive'}
              onClick={() => {
                const v = !!confirm;
                setConfirm(null);
                start(async () => {
                  const r = await setSendingEnabledAction(v);
                  if (r.ok) {
                    toast.success(r.message ?? 'Updated');
                    router.refresh();
                  } else toast.error(r.error);
                });
              }}
            >
              {confirm ? 'Turn on' : 'Turn off'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type SenderValues = { senderName: string; senderEmail: string; defaultReplyTo: string; mailingAddress: string };

export function SenderForm({ initial }: { initial: SenderValues }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const field = (k: keyof SenderValues) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }), 'aria-invalid': !!errors[k] });
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveSenderSettingsAction(v);
          if (r.ok) {
            setErrors({});
            toast.success(r.message ?? 'Saved');
            router.refresh();
          } else {
            setErrors(r.fieldErrors ?? {});
            toast.error(r.error);
          }
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="s-name">Sender name</Label>
        <Input id="s-name" maxLength={100} {...field('senderName')} />
        <Err m={errors.senderName} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="s-email">Sender email</Label>
        <Input id="s-email" type="email" placeholder="notifications@garrettwebbsolutions.com" {...field('senderEmail')} />
        <Err m={errors.senderEmail} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="s-reply">Default reply-to</Label>
        <Input id="s-reply" type="email" placeholder="Where customer replies go" {...field('defaultReplyTo')} />
        <Err m={errors.defaultReplyTo} />
      </div>
      <div className="grid gap-1.5 sm:row-span-2">
        <Label htmlFor="s-addr">Mailing address <span className="font-normal text-slate-400">(promotional emails)</span></Label>
        <Textarea id="s-addr" rows={3} maxLength={300} placeholder="Street, City, State ZIP" {...field('mailingAddress')} />
        <p className="text-xs text-slate-500">Required by law in promotional emails. Not shown on the website.</p>
        <Err m={errors.mailingAddress} />
      </div>
      <div className="flex items-end">
        <Button type="submit" disabled={!dirty || pending}>{pending ? 'Saving…' : 'Save sender settings'}</Button>
      </div>
    </form>
  );
}

const Err = ({ m }: { m?: string }) => (m ? <p className="text-xs text-red-600">{m}</p> : null);

export function SettingsTestButton() {
  const [pending, start] = useTransition();
  const [res, setRes] = useState<{ jobId: string; status: string; reason: string | null } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await sendSettingsTestAction();
            if (!r.ok) return void toast.error(r.error);
            setRes(r.data!);
            if (r.data!.status === 'sent') toast.success(`Test sent to ${r.data!.to}`);
            else toast.message(`Test ${r.data!.status}`, { description: r.data!.reason ?? undefined });
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <Send />} Send me a test email
      </Button>
      {res && (
        <>
          <JobStatusBadge status={res.status} />
          {res.reason && <span className="text-sm text-slate-500">{res.reason}</span>}
          <SentEmailPreviewButton jobId={res.jobId} label="View" />
        </>
      )}
    </div>
  );
}

export function SuppressionSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(initial);
  return (
    <form className="relative" role="search" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `${pathname}?q=${encodeURIComponent(q.trim())}` : pathname); }}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search addresses" className="w-60 pl-8" aria-label="Search the do-not-email list" />
    </form>
  );
}

export function SuppressionAdd() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [scope, setScope] = useState<'all' | 'promotional'>('all');
  const [note, setNote] = useState('');
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-2 rounded-md bg-slate-50 p-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await addSuppressionAction(email, scope, note);
          if (r.ok) {
            toast.success(r.message ?? 'Added');
            setEmail('');
            setNote('');
            router.refresh();
          } else toast.error(r.error);
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="sup-email">Email address</Label>
        <Input id="sup-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="sup-scope">Stop</Label>
        <NativeSelect id="sup-scope" value={scope} onChange={(e) => setScope(e.target.value as 'all' | 'promotional')}>
          <option value="all">All emails</option>
          <option value="promotional">Promotional only</option>
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="sup-note">Note <span className="font-normal text-slate-400">(optional)</span></Label>
        <Input id="sup-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Button type="submit" disabled={pending}><Plus /> Add</Button>
    </form>
  );
}

export function SuppressionRemove({ id, email, reason }: { id: string; email: string; reason: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} disabled={pending}><Trash2 /> Remove</Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Email {email} again?</AlertDialogTitle>
            <AlertDialogDescription>
              {reason === 'unsubscribe'
                ? 'This person unsubscribed. Only remove them if they asked to receive emails again.'
                : reason === 'bounce' || reason === 'complaint'
                  ? 'The provider reported a problem with this address. Sending to it again can hurt delivery for all your emails.'
                  : 'Emails to this address will be allowed again.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setOpen(false);
                start(async () => {
                  const r = await removeSuppressionAction(id);
                  if (r.ok) {
                    toast.success(r.message ?? 'Removed');
                    router.refresh();
                  } else toast.error(r.error);
                });
              }}
            >
              Remove from list
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
