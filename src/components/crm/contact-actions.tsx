'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Plus, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { deletePersonalData, setContactArchived } from '@/app/admin/(platform)/contacts/actions';
import type { ContactPick } from '@/app/admin/(platform)/opportunities/actions';
import type { Stage, TeamMemberLite } from '@/lib/crm/types';
import { ContactFormDialog, type ContactFormValues } from './contact-form-dialog';
import { OpportunityFormDialog } from './opportunity-form-dialog';

export function ContactActions({
  contactId,
  name,
  archived,
  anonymized,
  members,
  initial,
}: {
  contactId: string;
  name: string;
  archived: boolean;
  anonymized: boolean;
  members: TeamMemberLite[];
  initial: ContactFormValues;
}) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [gdprOpen, setGdprOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [pending, start] = useTransition();

  const toggleArchive = () =>
    start(async () => {
      const res = await setContactArchived(contactId, !archived);
      setArchiveOpen(false);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? 'Saved');
      router.refresh();
    });

  const anonymize = () =>
    start(async () => {
      const res = await deletePersonalData(contactId, confirm);
      if (!res.ok) return void toast.error(res.error);
      toast.success('Personal data deleted');
      setGdprOpen(false);
      router.refresh();
    });

  return (
    <>
      {!anonymized && (
        <Button variant="outline" onClick={() => setEdit(true)}>
          <Pencil /> Edit
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {!anonymized && (
            <DropdownMenuItem onClick={() => setArchiveOpen(true)}>
              {archived ? <ArchiveRestore /> : <Archive />} {archived ? 'Restore contact' : 'Archive contact'}
            </DropdownMenuItem>
          )}
          {!anonymized && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setGdprOpen(true)}>
                <ShieldAlert /> Delete personal data…
              </DropdownMenuItem>
            </>
          )}
          {anonymized && <DropdownMenuItem disabled>Personal data was deleted</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>

      <ContactFormDialog open={edit} onOpenChange={setEdit} members={members} contactId={contactId} initial={initial} />

      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{archived ? `Restore ${name}?` : `Archive ${name}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {archived
                ? 'The contact will show up in the contact list again.'
                : 'Archived contacts are hidden from the contact list and stop receiving automation emails. Nothing is deleted — you can restore them any time.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={toggleArchive} disabled={pending}>
              {archived ? 'Restore' : 'Archive'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={gdprOpen}
        onOpenChange={(o) => {
          setGdprOpen(o);
          if (!o) setConfirm('');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="size-4" /> Delete personal data
            </DialogTitle>
            <DialogDescription>Use this when a customer asks you to delete their information. This can’t be undone.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm text-slate-700">
            <div>
              <p className="font-medium text-slate-900">This will permanently:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                <li>Erase the name, email, phone, company and address on this contact</li>
                <li>Erase everything they typed into website forms, and delete uploaded photos</li>
                <li>Delete internal notes written about this contact</li>
                <li>Stop all automations and cancel unsent emails</li>
                <li>Archive the contact</li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-slate-900">This will keep:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                <li>Opportunities and their values (renamed), so reports stay accurate</li>
                <li>Copies of emails already sent and the activity history. These records are retained for legal and audit reasons and can’t be changed.</li>
              </ul>
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="gdpr-confirm" className="font-medium text-slate-900">
                Type <span className="font-mono">DELETE</span> to confirm
              </label>
              <Input id="gdpr-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGdprOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={anonymize} disabled={pending || confirm.trim().toUpperCase() !== 'DELETE'}>
              {pending ? 'Deleting…' : 'Delete personal data'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AddOpportunityForContact({ contact, stages, members, disabled }: { contact: ContactPick; stages: Stage[]; members: TeamMemberLite[]; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={disabled}>
        <Plus /> Add
      </Button>
      <OpportunityFormDialog open={open} onOpenChange={setOpen} stages={stages} members={members} presetContact={contact} />
    </>
  );
}
