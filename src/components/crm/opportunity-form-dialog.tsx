'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createOpportunity, type ContactPick } from '@/app/admin/(platform)/opportunities/actions';
import type { Stage, TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { cn } from '@/lib/utils';
import { Field } from './contact-form-dialog';
import { ContactPicker } from './contact-picker';
import { SimpleSelect } from './simple-select';
import { StageDot } from './bits';

export function OpportunityFormDialog({
  open,
  onOpenChange,
  stages,
  members,
  presetContact,
  defaultStageId,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stages: Stage[];
  members: TeamMemberLite[];
  presetContact?: ContactPick | null;
  defaultStageId?: string;
}) {
  const router = useRouter();
  const initialStage = defaultStageId ?? stages.find((s) => s.is_initial)?.id ?? stages[0]?.id ?? '';
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [contact, setContact] = useState<ContactPick | null>(presetContact ?? null);
  const [nc, setNc] = useState({ first_name: '', last_name: '', email: '', phone: '' });
  const [v, setV] = useState({ name: '', value: '', service: '', stage_id: initialStage, assigned_to: '', source: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setMode('existing');
      setContact(presetContact ?? null);
      setNc({ first_name: '', last_name: '', email: '', phone: '' });
      setV({ name: '', value: '', service: '', stage_id: initialStage, assigned_to: '', source: '' });
      setErrors({});
    }
  }

  const submit = () =>
    start(async () => {
      setErrors({});
      const res = await createOpportunity({
        ...v,
        contact_id: mode === 'existing' ? (contact?.id ?? null) : null,
        new_contact: mode === 'new' ? nc : null,
      });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      toast.success(res.message ?? 'Opportunity added');
      onOpenChange(false);
      if (res.data && 'id' in res.data) router.push(`/admin/opportunities/${(res.data as { id: string }).id}`);
      else router.refresh();
    });

  const setF = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const setN = (k: keyof typeof nc) => (e: React.ChangeEvent<HTMLInputElement>) => setNc((s) => ({ ...s, [k]: e.target.value }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add opportunity</DialogTitle>
          <DialogDescription>Track a potential job. Adding an opportunity by hand doesn’t send any email.</DialogDescription>
        </DialogHeader>
        <form
          id="opp-form"
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Contact</span>
              {!presetContact && (
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs" role="tablist" aria-label="Contact">
                  {(['existing', 'new'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => setMode(m)}
                      className={cn('rounded-md px-2.5 py-1 font-medium text-slate-600', mode === m && 'bg-white text-slate-900 shadow-sm')}
                    >
                      {m === 'existing' ? 'Existing contact' : 'New contact'}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {mode === 'existing' ? (
              presetContact ? (
                <ContactPicker value={contact} onChange={() => undefined} />
              ) : (
                <ContactPicker value={contact} onChange={setContact} id="contact" />
              )
            ) : (
              <div className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
                <Field id="nc_first" label="First name" error={errors['new_contact.first_name']}>
                  <Input id="nc_first" value={nc.first_name} onChange={setN('first_name')} autoComplete="off" />
                </Field>
                <Field id="nc_last" label="Last name">
                  <Input id="nc_last" value={nc.last_name} onChange={setN('last_name')} autoComplete="off" />
                </Field>
                <Field id="nc_email" label="Email" error={errors['new_contact.email']}>
                  <Input id="nc_email" type="email" value={nc.email} onChange={setN('email')} autoComplete="off" />
                </Field>
                <Field id="nc_phone" label="Phone" error={errors['new_contact.phone']}>
                  <Input id="nc_phone" type="tel" value={nc.phone} onChange={setN('phone')} autoComplete="off" />
                </Field>
              </div>
            )}
            {errors.contact && <p className="text-xs text-rose-600">{errors.contact}</p>}
          </div>
          <Field id="opp_name" label="Opportunity name" error={errors.name} hint="For example: “House wash + driveway”">
            <Input id="opp_name" value={v.name} onChange={setF('name')} aria-invalid={!!errors.name} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="opp_value" label="Value ($)" error={errors.value}>
              <Input id="opp_value" inputMode="decimal" placeholder="0" value={v.value} onChange={setF('value')} aria-invalid={!!errors.value} />
            </Field>
            <Field id="opp_service" label="Service">
              <Input id="opp_service" value={v.service} onChange={setF('service')} />
            </Field>
            <Field id="opp_stage" label="Stage" error={errors.stage_id}>
              <SimpleSelect
                id="opp_stage"
                value={v.stage_id}
                onChange={(x) => setV((s) => ({ ...s, stage_id: x }))}
                options={stages.map((s) => ({
                  value: s.id,
                  label: (
                    <span className="flex items-center gap-2">
                      <StageDot color={s.color} />
                      {s.name}
                    </span>
                  ),
                }))}
              />
            </Field>
            <Field id="opp_assigned" label="Assigned to">
              <SimpleSelect
                id="opp_assigned"
                value={v.assigned_to}
                onChange={(x) => setV((s) => ({ ...s, assigned_to: x }))}
                options={[{ value: '', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: memberName(m) }))]}
              />
            </Field>
          </div>
          <Field id="opp_source" label="Lead source" hint="For example: Referral, Facebook, Repeat customer">
            <Input id="opp_source" value={v.source} onChange={setF('source')} />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="opp-form" disabled={pending}>
            {pending ? 'Adding…' : 'Add opportunity'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
