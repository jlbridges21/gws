'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { enrollInAutomation, removeFromAutomation } from '@/app/admin/(platform)/contacts/actions';
import { formatDateTime, formatRelative } from '@/lib/format';
import { ENROLLMENT_TONES } from '@/lib/crm/labels';
import { Pill } from './bits';
import { SimpleSelect } from './simple-select';

export type EnrollmentView = {
  id: string;
  automation_id: string;
  automationName: string;
  status: string;
  cancel_reason: string | null;
  created_at: string;
  completed_at: string | null;
  canceled_at: string | null;
  opportunityName?: string | null;
};

export type AutomationOption = { id: string; name: string; status: string };

const STATUS_LABEL: Record<string, string> = { active: 'Active', draft: 'Draft', disabled: 'Off' };

export function EnrollmentsPanel({
  enrollments,
  automations,
  contactId,
  opportunityId,
  canEnroll,
  cannotEnrollReason,
  tz,
}: {
  enrollments: EnrollmentView[];
  automations: AutomationOption[];
  contactId: string | null;
  opportunityId?: string | null;
  canEnroll: boolean;
  cannotEnrollReason?: string;
  tz: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('');
  const [removing, setRemoving] = useState<EnrollmentView | null>(null);
  const [pending, start] = useTransition();

  const enroll = () =>
    start(async () => {
      if (!contactId) return;
      const res = await enrollInAutomation({ automationId: choice, contactId, opportunityId: opportunityId ?? null });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? 'Enrolled');
      setOpen(false);
      setChoice('');
      router.refresh();
    });

  const remove = (e: EnrollmentView) =>
    start(async () => {
      const res = await removeFromAutomation(e.id, { contactId, opportunityId });
      setRemoving(null);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? 'Removed');
      router.refresh();
    });

  const selected = automations.find((a) => a.id === choice);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">Automated email sequences this person is or was part of.</p>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={!canEnroll || !contactId} title={!canEnroll ? cannotEnrollReason : undefined}>
          <Plus /> Enroll
        </Button>
      </div>
      {!canEnroll && cannotEnrollReason && <p className="mb-3 text-xs text-slate-500">{cannotEnrollReason}</p>}
      {enrollments.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">Not enrolled in any automation.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {enrollments.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <Link href={`/admin/automations/${e.automation_id}`} className="flex items-center gap-1.5 text-sm font-medium text-slate-900 hover:text-[#203056] hover:underline">
                  <Workflow className="size-3.5 text-slate-400" /> <span className="truncate">{e.automationName}</span>
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enrolled <time title={formatDateTime(e.created_at, tz)}>{formatRelative(e.created_at, tz)}</time>
                  {e.opportunityName ? ` · ${e.opportunityName}` : ''}
                  {e.status === 'completed' && e.completed_at ? ` · finished ${formatRelative(e.completed_at, tz)}` : ''}
                  {e.status === 'canceled' && e.cancel_reason ? ` · ${e.cancel_reason}` : ''}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Pill tone={ENROLLMENT_TONES[e.status] ?? 'slate'} className="capitalize">
                  {e.status}
                </Pill>
                {e.status === 'active' && (
                  <Button size="xs" variant="ghost" onClick={() => setRemoving(e)}>
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enroll in automation</DialogTitle>
            <DialogDescription>The automation’s emails will be scheduled for this contact right away, starting with the first step.</DialogDescription>
          </DialogHeader>
          {automations.length === 0 ? (
            <p className="text-sm text-slate-500">
              There are no automations yet.{' '}
              <Link href="/admin/automations" className="text-[#203056] underline">
                Create one
              </Link>
              .
            </p>
          ) : (
            <div className="grid gap-2">
              <SimpleSelect
                aria-label="Automation"
                value={choice}
                onChange={setChoice}
                placeholder="Choose an automation"
                options={automations.map((a) => ({ value: a.id, label: `${a.name}${a.status !== 'active' ? ` (${STATUS_LABEL[a.status] ?? a.status})` : ''}` }))}
              />
              {selected && selected.status !== 'active' && <p className="text-xs text-amber-700">This automation is currently {STATUS_LABEL[selected.status]?.toLowerCase() ?? selected.status}. Manually enrolling still schedules its emails.</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={enroll} disabled={!choice || pending}>
              {pending ? 'Enrolling…' : 'Enroll'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from “{removing?.automationName}”?</AlertDialogTitle>
            <AlertDialogDescription>Any emails from this automation that haven’t been sent yet will be canceled. Emails already sent are not affected.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep enrolled</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => removing && remove(removing)} disabled={pending}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
