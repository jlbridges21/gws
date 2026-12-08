'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, MoreHorizontal, RotateCcw, ThumbsDown, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { moveOpportunity, setOpportunityArchived, setOpportunityStatus, updateOpportunity, type ContactPick } from '@/app/admin/(platform)/opportunities/actions';
import type { Stage, TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { Field } from './contact-form-dialog';
import { ContactPicker } from './contact-picker';
import { SimpleSelect } from './simple-select';
import { StageDot } from './bits';

export function StatusControls({ oppId, status, archived }: { oppId: string; status: 'open' | 'won' | 'lost'; archived: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [lostOpen, setLostOpen] = useState(false);
  const [wonOpen, setWonOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [archiveOpen, setArchiveOpen] = useState(false);

  const run = (s: 'open' | 'won' | 'lost', r?: string) =>
    start(async () => {
      const res = await setOpportunityStatus(oppId, s, r ?? null);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? 'Saved');
      setLostOpen(false);
      setWonOpen(false);
      setReason('');
      router.refresh();
    });

  const archive = () =>
    start(async () => {
      const res = await setOpportunityArchived(oppId, !archived);
      setArchiveOpen(false);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? 'Saved');
      router.refresh();
    });

  return (
    <>
      {!archived &&
        (status === 'open' ? (
          <>
            <Button onClick={() => setWonOpen(true)} disabled={pending} className="bg-emerald-600 hover:bg-emerald-600/90">
              <Trophy /> Mark won
            </Button>
            <Button variant="outline" onClick={() => setLostOpen(true)} disabled={pending}>
              <ThumbsDown /> Mark lost
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => run('open')} disabled={pending}>
            <RotateCcw /> Reopen
          </Button>
        ))}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => setArchiveOpen(true)}>
            {archived ? <ArchiveRestore /> : <Archive />} {archived ? 'Restore opportunity' : 'Archive opportunity'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={wonOpen} onOpenChange={setWonOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mark this opportunity as won?</AlertDialogTitle>
            <AlertDialogDescription>Its value will count toward “Won value” on the dashboard for today. Automations set to stop on a win will stop. You can reopen it later.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => run('won')} disabled={pending}>
              Mark won
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={lostOpen} onOpenChange={setLostOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as lost</DialogTitle>
            <DialogDescription>Optionally note why, so the team can learn from it. You can reopen it later.</DialogDescription>
          </DialogHeader>
          <Field id="lost-reason" label="Reason (optional)">
            <Textarea id="lost-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="For example: went with another company, price, no response" />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLostOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => run('lost', reason)} disabled={pending}>
              Mark lost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{archived ? 'Restore this opportunity?' : 'Archive this opportunity?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {archived
                ? 'It will appear on the board and in reports again.'
                : 'Use this for duplicates or mistakes. Archived opportunities are hidden from the board and reports, and their unsent automation emails are canceled. Nothing is deleted.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={archive} disabled={pending}>
              {archived ? 'Restore' : 'Archive'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function StageSelect({ oppId, stageId, stages, disabled }: { oppId: string; stageId: string; stages: Stage[]; disabled?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(stageId);
  const [pending, start] = useTransition();
  const [prevStage, setPrevStage] = useState(stageId);
  if (stageId !== prevStage) {
    setPrevStage(stageId);
    setValue(stageId);
  }
  return (
    <SimpleSelect
      aria-label="Stage"
      disabled={disabled || pending}
      value={value}
      onChange={(v) => {
        if (!v || v === value) return;
        const prev = value;
        setValue(v);
        start(async () => {
          const res = await moveOpportunity(oppId, v, null);
          if (!res.ok) {
            setValue(prev);
            return void toast.error(res.error);
          }
          toast.success(`Moved to ${stages.find((s) => s.id === v)?.name}`);
          router.refresh();
        });
      }}
      options={stages.map((s) => ({
        value: s.id,
        label: (
          <span className="flex items-center gap-2">
            <StageDot color={s.color} /> {s.name}
          </span>
        ),
      }))}
    />
  );
}

export type OppEditValues = { name: string; value: string; service: string; assigned_to: string; source: string };

export function OpportunityDetailsForm({ oppId, initial, contact, members, disabled }: { oppId: string; initial: OppEditValues; contact: ContactPick | null; members: TeamMemberLite[]; disabled?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [c, setC] = useState<ContactPick | null>(contact);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(initial) || (c?.id ?? null) !== (contact?.id ?? null);

  // Pick up fresh server values after a save/refresh.
  const sourceKey = JSON.stringify(initial) + (contact?.id ?? '');
  const [prevKey, setPrevKey] = useState(sourceKey);
  if (sourceKey !== prevKey) {
    setPrevKey(sourceKey);
    setV(initial);
    setC(contact);
  }

  const save = () =>
    start(async () => {
      setErrors({});
      if (!c) return void setErrors({ contact: 'Choose a contact' });
      const res = await updateOpportunity(oppId, { ...v, contact_id: c.id });
      if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        return void toast.error(res.error);
      }
      toast.success('Opportunity saved');
      router.refresh();
    });

  const set = (k: keyof OppEditValues) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <fieldset disabled={disabled} className="grid gap-4">
        <Field id="o-contact" label="Contact" error={errors.contact}>
          <ContactPicker value={c} onChange={setC} id="o-contact" />
        </Field>
        <Field id="o-name" label="Opportunity name" error={errors.name}>
          <Input id="o-name" value={v.name} onChange={set('name')} maxLength={200} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="o-value" label="Value ($)" error={errors.value}>
            <Input id="o-value" value={v.value} onChange={set('value')} inputMode="decimal" />
          </Field>
          <Field id="o-service" label="Service">
            <Input id="o-service" value={v.service} onChange={set('service')} maxLength={200} />
          </Field>
          <Field id="o-assigned" label="Assigned to">
            <SimpleSelect
              id="o-assigned"
              value={v.assigned_to}
              onChange={(x) => setV((s) => ({ ...s, assigned_to: x }))}
              options={[{ value: '', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: memberName(m) }))]}
            />
          </Field>
          <Field id="o-source" label="Lead source">
            <Input id="o-source" value={v.source} onChange={set('source')} maxLength={120} />
          </Field>
        </div>
      </fieldset>
      {!disabled && (
        <div className="flex justify-end gap-2">
          {dirty && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setV(initial);
                setC(contact);
                setErrors({});
              }}
            >
              Discard
            </Button>
          )}
          <Button type="submit" disabled={!dirty || pending}>
            {pending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      )}
    </form>
  );
}
