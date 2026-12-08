'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, RotateCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { cancelJobAction, retryJobAction } from '../actions';

export function RetryJobButton({ jobId, unconfirmed }: { jobId: string; unconfirmed: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => setOpen(true)}><RotateCw /> Retry</Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{unconfirmed ? 'This email may have already been delivered' : 'Send this email again?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {unconfirmed
                ? 'We couldn’t confirm whether the provider accepted it. Retrying could send a duplicate. Check the provider dashboard first if you can.'
                : 'A new copy is prepared with the latest details and sent now. The failed attempt stays in the history.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setOpen(false);
                start(async () => {
                  const r = await retryJobAction(jobId);
                  if (r.ok) {
                    toast.success(r.message ?? 'Retried');
                    router.refresh();
                  } else toast.error(r.error);
                });
              }}
            >
              {unconfirmed ? 'Send anyway' : 'Retry'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function CancelJobButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(true)}><Ban /> Cancel</Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this scheduled email?</AlertDialogTitle>
            <AlertDialogDescription>It won’t be sent. This can’t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setOpen(false);
                start(async () => {
                  const r = await cancelJobAction(jobId);
                  if (r.ok) {
                    toast.success(r.message ?? 'Canceled');
                    router.refresh();
                  } else toast.error(r.error);
                });
              }}
            >
              Cancel email
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
