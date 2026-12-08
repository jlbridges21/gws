'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Info, Loader2, Plus, Save, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { EmailEditor, type EmailDraft, type TeamMemberOption } from '@/components/email/email-editor';
import { NativeSelect } from '@/components/email/native-select';
import { SentEmailPreviewButton } from '@/components/email/sent-email-preview';
import { JobStatusBadge } from '@/components/email/status-badge';
import { checkLocal } from '@/lib/email/client-checks';
import { setAutomationStatusAction } from '@/app/admin/(platform)/automations/actions';
import { addRecipientAction, deleteRecipientAction, saveNotificationTemplateAction, sendTestNotificationAction, setNotificationsEnabledAction, setRecipientEnabledAction } from '../actions';

type Recipient = { id: string; email: string; name: string | null; enabled: boolean };

export function NotificationsPanel({ formKey, enabled, recipients, members, currentMemberId }: { formKey: string; enabled: boolean; recipients: Recipient[]; members: TeamMemberOption[]; currentMemberId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Recipient | null>(null);
  const [testTo, setTestTo] = useState(currentMemberId);
  const [test, setTest] = useState<{ jobId: string; status: string; reason: string | null } | null>(null);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (r.message) toast.success(r.message);
        after?.();
        router.refresh();
      } else toast.error(r.error ?? 'Something went wrong.');
    });

  return (
    <div className="grid max-w-3xl gap-6">
      <section className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <Switch checked={enabled} disabled={pending} onCheckedChange={(c) => run(() => setNotificationsEnabledAction(formKey, c))} className="mt-0.5" aria-label="Team notifications" />
        <div className="text-sm">
          <p className="font-medium text-slate-900">Email the team about new submissions</p>
          <p className="text-slate-500">Each recipient gets their own copy, so addresses aren’t shared with each other.</p>
        </div>
      </section>

      <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-900">Recipients</h2>
        {recipients.length === 0 ? (
          <p className="text-sm text-slate-500">No one receives notifications yet. Add an address below.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {recipients.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                <Switch size="sm" checked={r.enabled} disabled={pending} onCheckedChange={(c) => run(() => setRecipientEnabledAction(r.id, formKey, c))} aria-label={`Send to ${r.email}`} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className={r.enabled ? 'text-slate-900' : 'text-slate-400 line-through'}>{r.email}</p>
                  {r.name && <p className="text-xs text-slate-500">{r.name}</p>}
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${r.email}`} onClick={() => setRemoving(r)}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            setFieldError(null);
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setFieldError('Enter a valid email address.');
            run(() => addRecipientAction(formKey, email, name), () => { setEmail(''); setName(''); });
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="rcp-email">Email</Label>
            <Input id="rcp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" aria-invalid={!!fieldError} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rcp-name">Name <span className="font-normal text-slate-400">(optional)</span></Label>
            <Input id="rcp-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button type="submit" disabled={pending}><Plus /> Add</Button>
          {fieldError && <p className="text-sm text-red-600 sm:col-span-3">{fieldError}</p>}
        </form>
        <p className="flex gap-2 rounded-md bg-slate-50 p-2.5 text-xs text-slate-600">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Using a shared forwarding address AND the individual founders may cause duplicate emails.
        </p>
      </section>

      <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Send test notification</h2>
          <p className="text-sm text-slate-500">Sends the saved notification email with sample submission details. No contact or lead is created.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect value={testTo} onChange={(e) => setTestTo(e.target.value)} aria-label="Send test to">
            {members.map((m) => <option key={m.id} value={m.id}>{m.id === currentMemberId ? `Me (${m.email})` : m.name ? `${m.name} (${m.email})` : m.email}</option>)}
          </NativeSelect>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await sendTestNotificationAction(formKey, testTo);
                if (!r.ok) return void toast.error(r.error);
                setTest(r.data!);
                if (r.data!.status === 'sent') toast.success(`Test sent to ${r.data!.to}`);
                else toast.message(`Test ${r.data!.status}`, { description: r.data!.reason ?? undefined });
              })
            }
          >
            {pending ? <Loader2 className="animate-spin" /> : <Send />} Send test
          </Button>
          {test && (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <JobStatusBadge status={test.status} />
              {test.reason && <span className="text-slate-500">{test.reason}</span>}
              <SentEmailPreviewButton jobId={test.jobId} label="View test" />
            </span>
          )}
        </div>
      </section>

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.email}?</AlertDialogTitle>
            <AlertDialogDescription>They’ll stop receiving notifications for this form. You can add them again later.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { const r = removing!; setRemoving(null); run(() => deleteRecipientAction(r.id, formKey)); }}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function NotificationEmailForm({
  formKey, initial, versionLabel, sharedWith, members, currentMemberId, defaults, sampleTo,
}: {
  formKey: string;
  initial: EmailDraft;
  versionLabel: string;
  sharedWith: string[];
  members: TeamMemberOption[];
  currentMemberId: string;
  defaults: { senderName: string; senderEmail: string | null; replyTo: string | null };
  sampleTo: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(value) !== baseline;
  const issues = checkLocal(value, 'internal_notification');
  return (
    <div className="grid max-w-4xl gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <div className="text-sm">
          <p className="text-slate-500">{versionLabel}</p>
          {sharedWith.length > 0 && <p className="text-amber-700">This email is shared with: {sharedWith.join(', ')}. Changes apply to those forms too.</p>}
        </div>
        <Button
          disabled={!dirty || pending || issues > 0}
          onClick={() =>
            start(async () => {
              const r = await saveNotificationTemplateAction(formKey, value);
              if (r.ok) {
                toast.success(r.message ?? 'Saved');
                setBaseline(JSON.stringify(value));
                router.refresh();
              } else toast.error(r.error, { duration: 8000 });
            })
          }
        >
          <Save /> {pending ? 'Saving…' : dirty ? 'Save email' : 'Saved'}
        </Button>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <EmailEditor value={value} onChange={setValue} mergeKind="internal_notification" members={members} currentMemberId={currentMemberId} defaults={defaults} showReplyToCustomer sampleTo={sampleTo} formKey={formKey} />
      </div>
    </div>
  );
}

export function AutomationToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const change = (status: 'active' | 'disabled') =>
    start(async () => {
      const r = await setAutomationStatusAction(id, status);
      if (r.ok) {
        toast.success(r.message ?? 'Updated');
        router.refresh();
      } else toast.error(r.error);
    });
  return (
    <>
      <Switch checked={active} disabled={pending} onCheckedChange={(c) => (c ? change('active') : setConfirm(true))} aria-label={`${name} on/off`} />
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Turn off “{name}”?</AlertDialogTitle>
            <AlertDialogDescription>No one new will be enrolled, and emails that haven’t been sent yet are canceled. Turning it back on won’t resend them.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it on</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { setConfirm(false); change('disabled'); }}>Turn off</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
