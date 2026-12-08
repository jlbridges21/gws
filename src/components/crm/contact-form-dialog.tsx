'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createContact, findDuplicateContacts, updateContact, type DuplicateCandidate } from '@/app/admin/(platform)/contacts/actions';
import type { TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { displayPhone } from '@/lib/phone';
import { SimpleSelect } from './simple-select';

export type ContactFormValues = {
  first_name: string;
  last_name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  source: string;
  assigned_to: string;
};

const EMPTY: ContactFormValues = { first_name: '', last_name: '', company: '', email: '', phone: '', address: '', source: '', assigned_to: '' };

export function Field({ id, label, error, children, hint }: { id: string; label: string; error?: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function ContactFormDialog({
  open,
  onOpenChange,
  members,
  contactId,
  initial,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  members: TeamMemberLite[];
  /** When set, the dialog edits this contact. */
  contactId?: string;
  initial?: Partial<ContactFormValues>;
  onCreated?: (id: string) => void;
}) {
  const router = useRouter();
  const [values, setValues] = useState<ContactFormValues>({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dupes, setDupes] = useState<DuplicateCandidate[] | null>(null);
  const [pending, start] = useTransition();
  const editing = !!contactId;

  // Reset the form each time the dialog opens (state adjusted during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValues({ ...EMPTY, ...initial });
      setErrors({});
      setDupes(null);
    }
  }

  const set = (k: keyof ContactFormValues) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (k === 'email' || k === 'phone') setDupes(null);
  };

  const save = (force: boolean) =>
    start(async () => {
      setErrors({});
      if (!force) {
        const d = await findDuplicateContacts({ email: values.email, phone: values.phone, excludeId: contactId ?? null });
        if (d.ok && d.data && d.data.length > 0) {
          setDupes(d.data);
          return;
        }
      }
      const res = editing ? await updateContact(contactId!, values) : await createContact(values);
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(res.message ?? 'Saved');
      onOpenChange(false);
      if (!editing && res.data && 'id' in res.data) {
        const newId = (res.data as { id: string }).id;
        if (onCreated) onCreated(newId);
        else router.push(`/admin/contacts/${newId}`);
      } else router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit contact' : 'Add contact'}</DialogTitle>
          <DialogDescription>{editing ? 'Update this person’s details.' : 'Add a customer or lead by hand. Adding a contact never sends any email.'}</DialogDescription>
        </DialogHeader>
        <form
          id="contact-form"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save(!!dupes);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="first_name" label="First name" error={errors.first_name}>
              <Input id="first_name" value={values.first_name} onChange={set('first_name')} autoComplete="off" aria-invalid={!!errors.first_name} autoFocus />
            </Field>
            <Field id="last_name" label="Last name" error={errors.last_name}>
              <Input id="last_name" value={values.last_name} onChange={set('last_name')} autoComplete="off" />
            </Field>
            <Field id="email" label="Email" error={errors.email}>
              <Input id="email" type="email" value={values.email} onChange={set('email')} autoComplete="off" aria-invalid={!!errors.email} />
            </Field>
            <Field id="phone" label="Phone" error={errors.phone}>
              <Input id="phone" type="tel" value={values.phone} onChange={set('phone')} autoComplete="off" aria-invalid={!!errors.phone} />
            </Field>
          </div>
          <Field id="company" label="Company" error={errors.company}>
            <Input id="company" value={values.company} onChange={set('company')} autoComplete="off" />
          </Field>
          <Field id="address" label="Address" error={errors.address}>
            <Input id="address" value={values.address} onChange={set('address')} autoComplete="off" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="source" label="Lead source" error={errors.source} hint="For example: Referral, Facebook, Yard sign">
              <Input id="source" value={values.source} onChange={set('source')} autoComplete="off" />
            </Field>
            <Field id="assigned_to" label="Assigned to">
              <SimpleSelect
                id="assigned_to"
                value={values.assigned_to}
                onChange={(v) => setValues((s) => ({ ...s, assigned_to: v }))}
                options={[{ value: '', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: memberName(m) }))]}
              />
            </Field>
          </div>

          {dupes && dupes.length > 0 && (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
              <p className="flex items-center gap-2 font-medium text-amber-900">
                <AlertTriangle className="size-4" /> This might be a duplicate
              </p>
              <p className="mt-1 text-amber-800">These contacts have the same email or phone:</p>
              <ul className="mt-2 space-y-1">
                {dupes.map((d) => (
                  <li key={d.id}>
                    <Link href={`/admin/contacts/${d.id}`} className="font-medium text-[#203056] underline-offset-2 hover:underline" onClick={() => onOpenChange(false)}>
                      {d.full_name || d.email || d.phone || 'Unnamed contact'}
                    </Link>
                    <span className="text-amber-800">
                      {' '}
                      — same {d.matchedOn.join(' and ')}
                      {d.matchedOn.includes('phone') && d.phone ? ` (${displayPhone(d.phone)})` : ''}
                      {d.archived_at ? ' · archived' : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-amber-800">Open the existing contact instead, or save anyway if this really is a different person.</p>
            </div>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="contact-form" disabled={pending}>
            {pending ? 'Saving…' : dupes ? (editing ? 'Save anyway' : 'Create anyway') : editing ? 'Save changes' : 'Add contact'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
