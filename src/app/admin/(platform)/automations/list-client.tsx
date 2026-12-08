'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, Copy, MoreHorizontal, Pencil, Plus, Power, PowerOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { createAutomationAction, duplicateAutomationAction, setAutomationStatusAction } from './actions';

export function CreateAutomationButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await createAutomationAction();
          if (r.ok) router.push(`/admin/automations/${r.data!.id}`);
          else toast.error(r.error);
        })
      }
    >
      <Plus /> Create automation
    </Button>
  );
}

export function useStatusChange() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (id: string, status: 'active' | 'disabled' | 'archived' | 'draft') =>
    start(async () => {
      const r = await setAutomationStatusAction(id, status);
      if (r.ok) {
        toast.success(r.message ?? 'Updated');
        router.refresh();
      } else toast.error(r.error);
    });
  return { pending, change };
}

export function ConfirmStatusDialog({ open, onOpenChange, status, name, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; status: 'disabled' | 'archived'; name: string; onConfirm: () => void }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{status === 'archived' ? `Archive “${name}”?` : `Turn off “${name}”?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {status === 'archived'
              ? 'No one new will be enrolled and every email that hasn’t been sent yet is canceled. Archived automations can’t be edited, but you can still view their history.'
              : 'No one new will be enrolled, and emails that haven’t been sent yet are canceled. Turning it back on won’t resend them.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => { onOpenChange(false); onConfirm(); }}>
            {status === 'archived' ? 'Archive' : 'Turn off'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function AutomationRowActions({ id, name, status }: { id: string; name: string; status: string }) {
  const router = useRouter();
  const { pending, change } = useStatusChange();
  const [confirm, setConfirm] = useState<null | 'disabled' | 'archived'>(null);
  const [dupPending, startDup] = useTransition();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`} disabled={pending || dupPending} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem render={<Link href={`/admin/automations/${id}`} />}><Pencil /> {status === 'archived' ? 'View' : 'Edit'}</DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              startDup(async () => {
                const r = await duplicateAutomationAction(id);
                if (r.ok) {
                  toast.success(r.message ?? 'Duplicated');
                  router.push(`/admin/automations/${r.data!.id}`);
                } else toast.error(r.error);
              })
            }
          >
            <Copy /> Duplicate
          </DropdownMenuItem>
          {status !== 'archived' && (
            <>
              {status === 'active' ? (
                <DropdownMenuItem onClick={() => setConfirm('disabled')}><PowerOff /> Turn off</DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => change(id, 'active')}><Power /> Turn on</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirm('archived')}><Archive /> Archive</DropdownMenuItem>
            </>
          )}
          {status === 'archived' && <DropdownMenuItem onClick={() => change(id, 'draft')}><Power /> Restore as draft</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      {confirm && <ConfirmStatusDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} status={confirm} name={name} onConfirm={() => change(id, confirm)} />}
    </>
  );
}
