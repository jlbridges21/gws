'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { createDraft, createRedesignDraft, importOriginalWebsite, updateRedesignDraft } from './versions/actions';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';

export function CreateDraftButton({ variant = 'ghost' }: { variant?: 'ghost' | 'default' | 'outline' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant={variant}><Plus /> Create draft</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a draft</DialogTitle>
          <DialogDescription>Starts as an exact copy of the live website. Nothing changes publicly until you publish.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); start(async () => {
          const r = await createDraft({ name });
          if (!r.ok) return void toast.error(r.error);
          toast.success('Draft created');
          setOpen(false);
          router.push(`/admin/sites/content?version=${r.data?.id}`);
        }); }}>
          <Input autoFocus required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Homepage updates" aria-label="Draft name" />
          <DialogFooter className="mt-4"><Button type="submit" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create and edit'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ImportOriginalButton() {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button disabled={busy} onClick={() => start(async () => {
      const r = await importOriginalWebsite();
      if (r.ok) { toast.success('Website imported'); router.refresh(); } else toast.error(r.error);
    })}>{busy ? 'Importing…' : 'Import original website'}</Button>
  );
}

export function AddRedesignDraftButton() {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button disabled={busy} onClick={() => start(async () => {
      const r = await createRedesignDraft();
      if (r.ok) { toast.success(r.message ?? 'Modern redesign added as a draft'); router.refresh(); } else toast.error(r.error);
    })}><Sparkles /> {busy ? 'Building the redesign…' : 'Add the modern redesign draft'}</Button>
  );
}

export function UpdateRedesignDraftButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button disabled={busy}><Sparkles /> {busy ? 'Updating…' : 'Update the draft'}</Button>} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Update the redesign draft?</AlertDialogTitle>
          <AlertDialogDescription>The draft is rebuilt with the latest redesign: new service pages, search improvements and design fixes. Any edits you made to this draft are replaced. The live website doesn’t change.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => start(async () => {
            const r = await updateRedesignDraft(id);
            if (r.ok) { toast.success(r.message ?? 'Redesign draft updated'); router.refresh(); } else toast.error(r.error);
          })}>Update draft</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
