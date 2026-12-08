'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, Check, GitMerge } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { markContactReviewed, mergeContacts } from '@/app/admin/(platform)/contacts/actions';
import { contactDisplayName } from '@/lib/crm/types';
import { displayPhone } from '@/lib/phone';
import { formatDate } from '@/lib/format';

export type ConflictContact = { id: string; full_name: string | null; email: string | null; phone: string | null; created_at: string; archived_at: string | null; matchedOn: string[] };

type Pending = { keep: string; merge: string; keepName: string; mergeName: string; goTo: string } | null;

export function ReviewPanel({ contactId, contactName, reason, conflicts, tz }: { contactId: string; contactName: string; reason: string | null; conflicts: ConflictContact[]; tz: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [merge, setMerge] = useState<Pending>(null);

  const reviewed = () =>
    start(async () => {
      const res = await markContactReviewed(contactId);
      if (!res.ok) return void toast.error(res.error);
      toast.success('Marked as reviewed');
      router.refresh();
    });

  const doMerge = () =>
    start(async () => {
      if (!merge) return;
      const res = await mergeContacts(merge.keep, merge.merge);
      if (!res.ok) return void toast.error(res.error);
      toast.success('Contacts merged');
      const goTo = merge.goTo;
      setMerge(null);
      if (goTo === contactId) router.refresh();
      else router.push(`/admin/contacts/${goTo}`);
    });

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5" aria-labelledby="review-title">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <h2 id="review-title" className="text-sm font-semibold text-amber-900">
            Needs review: possible duplicate
          </h2>
          <p className="mt-1 text-sm text-amber-800">{reason || 'This contact’s email or phone matches other contacts. Check whether they are the same person.'}</p>

          {conflicts.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {conflicts.map((c) => {
                const otherName = contactDisplayName(c);
                return (
                  <li key={c.id} className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link href={`/admin/contacts/${c.id}`} className="text-sm font-medium text-[#203056] hover:underline">
                        {otherName}
                      </Link>
                      <p className="truncate text-xs text-slate-500">
                        {[c.email, c.phone ? displayPhone(c.phone) : null].filter(Boolean).join(' · ')} · added {formatDate(c.created_at, tz)}
                        {c.archived_at ? ' · archived' : ''}
                      </p>
                      {c.matchedOn.length > 0 && <p className="text-xs text-amber-700">Same {c.matchedOn.join(' and ')}</p>}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setMerge({ keep: contactId, merge: c.id, keepName: contactName, mergeName: otherName, goTo: contactId })}>
                        <GitMerge /> Merge into this contact
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setMerge({ keep: c.id, merge: contactId, keepName: otherName, mergeName: contactName, goTo: c.id })}>
                        Keep that one instead
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-amber-800">The matching contacts are no longer available.</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={reviewed} disabled={pending}>
              <Check /> These are different people — mark reviewed
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog open={!!merge} onOpenChange={(o) => !o && setMerge(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Merge contacts?</AlertDialogTitle>
            <AlertDialogDescription>
              Everything from <strong>{merge?.mergeName}</strong> — form submissions, opportunities, notes, emails and automations — will move to <strong>{merge?.keepName}</strong>. Missing details are filled in from{' '}
              {merge?.mergeName}. {merge?.mergeName} will then be archived (nothing is deleted).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doMerge} disabled={pending}>
              {pending ? 'Merging…' : 'Merge'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
