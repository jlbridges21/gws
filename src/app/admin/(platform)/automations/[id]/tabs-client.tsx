'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Power, PowerOff, UserMinus, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { ContactPicker } from '@/components/email/contact-picker';
import type { ContactHit } from '@/lib/email/actions';
import { manualEnrollAction, manualUnenrollAction } from '../actions';
import { ConfirmStatusDialog, useStatusChange } from '../list-client';

export function StatusControls({ id, name, status }: { id: string; name: string; status: string }) {
  const { pending, change } = useStatusChange();
  const [confirm, setConfirm] = useState<null | 'disabled' | 'archived'>(null);
  if (status === 'archived') {
    return <Button variant="outline" disabled={pending} onClick={() => change(id, 'draft')}>Restore as draft</Button>;
  }
  return (
    <>
      {status === 'active' ? (
        <Button variant="outline" disabled={pending} onClick={() => setConfirm('disabled')}><PowerOff /> Turn off</Button>
      ) : (
        <Button disabled={pending} onClick={() => change(id, 'active')}><Power /> Turn on</Button>
      )}
      <Button variant="ghost" disabled={pending} onClick={() => setConfirm('archived')}><Archive /> Archive</Button>
      {confirm && <ConfirmStatusDialog open onOpenChange={(o) => !o && setConfirm(null)} status={confirm} name={name} onConfirm={() => change(id, confirm)} />}
    </>
  );
}

export function UnenrollButton({ enrollmentId, automationId, name }: { enrollmentId: string; automationId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} disabled={pending}><UserMinus /> Remove</Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {name} from this automation?</AlertDialogTitle>
            <AlertDialogDescription>Emails that haven’t been sent to them yet will be canceled. This can’t be undone, but you can enroll them again manually.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                start(async () => {
                  setOpen(false);
                  const r = await manualUnenrollAction(enrollmentId, automationId);
                  if (r.ok) {
                    toast.success(r.message ?? 'Removed');
                    router.refresh();
                  } else toast.error(r.error);
                })
              }
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function ManualEnroll({ automationId, disabled }: { automationId: string; disabled: boolean }) {
  const router = useRouter();
  const [contact, setContact] = useState<ContactHit | null>(null);
  const [pending, start] = useTransition();
  if (disabled) {
    return <p className="rounded-lg border border-dashed border-slate-200 p-6 text-sm text-slate-500">Save this automation with at least one email (and make sure it isn’t archived) before enrolling people.</p>;
  }
  return (
    <div className="grid max-w-xl gap-4 rounded-lg border border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-900">Enroll a contact</h2>
        <p className="mt-1 text-sm text-slate-500">
          They’ll receive this automation’s emails on its schedule, starting now — even if the automation is off or they’ve been through it before.
          Their most recent open opportunity is linked so stage-based cancellation rules apply.
        </p>
      </div>
      <ContactPicker selectedId={contact?.id} onPick={setContact} />
      <div className="flex items-center gap-3">
        <Button
          disabled={!contact || !contact.email || pending}
          onClick={() =>
            start(async () => {
              const r = await manualEnrollAction(automationId, contact!.id);
              if (r.ok) {
                toast.success(r.message ?? 'Enrolled');
                setContact(null);
                router.push(`/admin/automations/${automationId}?tab=enrollments`);
              } else toast.error(r.error);
            })
          }
        >
          <UserPlus /> Enroll {contact ? contact.name : 'contact'}
        </Button>
        {contact && !contact.email && <span className="text-sm text-red-600">This contact has no email address.</span>}
      </div>
    </div>
  );
}
