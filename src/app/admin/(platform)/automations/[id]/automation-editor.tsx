'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Clock, Info, Mail, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { EmailEditor, type TeamMemberOption } from '@/components/email/email-editor';
import { NativeSelect } from '@/components/email/native-select';
import { EMPTY_DOC, mergeKindForTrigger, scheduleSummary, waitError, type AutomationForm, type EditorStep, type WaitUnit } from '@/lib/email/automation';
import { validateTemplate } from '@/lib/email/template';
import { cn } from '@/lib/utils';
import { saveAutomationAction } from '../actions';

const newId = () => `step-${Math.random().toString(36).slice(2, 10)}`;

export function AutomationEditor({
  initial,
  readOnly,
  versionLabel,
  activeEnrollments,
  forms,
  stages,
  members,
  currentMemberId,
  defaults,
  mailingAddressMissing,
}: {
  initial: AutomationForm;
  readOnly: boolean;
  versionLabel: string;
  activeEnrollments: number;
  forms: { key: string; name: string }[];
  stages: { id: string; name: string }[];
  members: TeamMemberOption[];
  currentMemberId: string;
  defaults: { senderName: string; senderEmail: string | null; replyTo: string | null };
  mailingAddressMissing: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<AutomationForm>(() =>
    initial.steps.length
      ? initial
      : { ...initial, steps: [{ id: newId(), type: 'email', templateId: null, content: { subject: '', preheader: '', doc: EMPTY_DOC, category: 'transactional' } }] },
  );
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelExisting, setCancelExisting] = useState(false);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(form) !== baseline;
  const kind = mergeKindForTrigger(form.triggerType);

  const set = (patch: Partial<AutomationForm>) => setForm((f) => ({ ...f, ...patch }));
  const setStep = (id: string, patch: Partial<EditorStep>) => setForm((f) => ({ ...f, steps: f.steps.map((s) => (s.id === id ? ({ ...s, ...patch } as EditorStep) : s)) }));
  const move = (i: number, d: -1 | 1) =>
    setForm((f) => {
      const steps = [...f.steps];
      const j = i + d;
      if (j < 0 || j >= steps.length) return f;
      [steps[i], steps[j]] = [steps[j], steps[i]];
      return { ...f, steps };
    });
  const insertAt = (i: number, type: 'email' | 'wait') =>
    setForm((f) => {
      const steps = [...f.steps];
      const s: EditorStep =
        type === 'wait'
          ? { id: newId(), type: 'wait', amount: 1, unit: 'days' }
          : { id: newId(), type: 'email', templateId: null, content: { subject: '', preheader: '', doc: EMPTY_DOC, category: 'transactional' } };
      steps.splice(i, 0, s);
      if (type === 'email') setTimeout(() => setEditing(s.id), 0);
      return { ...f, steps };
    });

  const stepIssues = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of form.steps) {
      if (s.type === 'wait') {
        const e = waitError(s.amount, s.unit);
        if (e) m.set(s.id, [e]);
      } else {
        const list = validateTemplate({ subject: s.content.subject, preheader: s.content.preheader, doc: s.content.doc }, kind).map((i) => i.message);
        if (list.length) m.set(s.id, list);
      }
    }
    return m;
  }, [form.steps, kind]);
  const hasPromo = form.steps.some((s) => s.type === 'email' && s.content.category === 'promotional');

  const doSave = (cancel: boolean) =>
    start(async () => {
      const r = await saveAutomationAction(form, { cancelExisting: cancel });
      if (r.ok) {
        toast.success(r.message ?? 'Saved');
        setBaseline(JSON.stringify(form));
        setCancelExisting(false);
        router.refresh();
      } else toast.error(r.error, { duration: 8000 });
    });
  const onSave = () => {
    if (stepIssues.size) return toast.error('Fix the highlighted steps before saving.');
    if (activeEnrollments > 0) setConfirmOpen(true);
    else doSave(false);
  };

  const editingStep = form.steps.find((s) => s.id === editing && s.type === 'email') as Extract<EditorStep, { type: 'email' }> | undefined;
  const emailNumber = (id: string) => form.steps.filter((s) => s.type === 'email').findIndex((s) => s.id === id) + 1;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="grid min-w-0 gap-6">
        <fieldset disabled={readOnly} className="grid gap-6">
          <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4">
            <div className="grid gap-1.5">
              <Label htmlFor="auto-name">Name</Label>
              <Input id="auto-name" value={form.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Starts when</Label>
              <div className="grid gap-2 sm:grid-cols-3">
                {([
                  ['form_submitted', 'A website form is submitted'],
                  ['stage_entered', 'An opportunity enters a stage'],
                  ['manual', 'Manual enrollment only'],
                ] as const).map(([v, l]) => (
                  <label key={v} className={cn('flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm', form.triggerType === v ? 'border-[#203056] bg-[#203056]/[0.04]' : 'border-slate-200')}>
                    <input type="radio" name="trigger" checked={form.triggerType === v} onChange={() => set({ triggerType: v })} /> {l}
                  </label>
                ))}
              </div>
              {form.triggerType === 'form_submitted' && (
                <div className="grid gap-1.5 sm:max-w-sm">
                  <Label htmlFor="trigger-form">Which form</Label>
                  <NativeSelect id="trigger-form" value={form.triggerFormKey ?? ''} onChange={(e) => set({ triggerFormKey: e.target.value || null })}>
                    <option value="">Any website form</option>
                    {forms.map((f) => <option key={f.key} value={f.key}>{f.name}</option>)}
                  </NativeSelect>
                </div>
              )}
              {form.triggerType === 'stage_entered' && (
                <div className="grid gap-1.5 sm:max-w-sm">
                  <Label htmlFor="trigger-stage">Stage</Label>
                  <NativeSelect id="trigger-stage" value={form.triggerStageId ?? ''} onChange={(e) => set({ triggerStageId: e.target.value || null })} aria-invalid={!form.triggerStageId}>
                    <option value="">Choose a stage…</option>
                    {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </NativeSelect>
                </div>
              )}
              {kind === 'automation' && <p className="text-xs text-slate-500">Form details (like the requested service) aren’t available as fields for this kind of trigger.</p>}
            </div>
            <label className="flex items-start gap-3">
              <Switch checked={form.allowReenrollment} onCheckedChange={(c) => set({ allowReenrollment: c })} className="mt-0.5" />
              <span className="text-sm">
                <span className="font-medium text-slate-900">Allow repeats</span>
                <span className="block text-slate-500">Allow a contact to go through this again for each new inquiry/qualifying event. (Someone is never in it twice at the same time.)</span>
              </span>
            </label>
          </section>

          <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Stop sending when…</h2>
              <p className="text-sm text-slate-500">Remaining emails are canceled for a person when any of these happen.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <CheckRow checked={form.cancelOnWon} onChange={(c) => set({ cancelOnWon: c })} label="Their opportunity is marked won" />
              <CheckRow checked={form.cancelOnLost} onChange={(c) => set({ cancelOnLost: c })} label="Their opportunity is marked lost" />
              <CheckRow checked={form.cancelOnArchived} onChange={(c) => set({ cancelOnArchived: c })} label="The contact is archived" />
            </div>
            {stages.length > 0 && (
              <div className="grid gap-1.5">
                <span className="text-sm text-slate-700">Their opportunity enters one of these stages:</span>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {stages.map((s) => (
                    <CheckRow
                      key={s.id}
                      checked={form.cancelOnStageIds.includes(s.id)}
                      onChange={(c) => set({ cancelOnStageIds: c ? [...form.cancelOnStageIds, s.id] : form.cancelOnStageIds.filter((x) => x !== s.id) })}
                      label={s.name}
                    />
                  ))}
                </div>
              </div>
            )}
            <ul className="grid gap-1 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
              <li>Always applies: the person unsubscribes or their address is blocked (bounce/spam complaint) — promotional emails stop.</li>
              <li>Always applies: a team member removes them from this automation.</li>
              <li>Always applies: this automation is turned off or archived.</li>
            </ul>
          </section>

          <section className="grid gap-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Steps</h2>
                <p className="text-sm text-slate-500">{scheduleSummary(form.steps)}</p>
              </div>
            </div>
            {hasPromo && mailingAddressMissing && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Promotional emails need your mailing address in Settings → Email before this automation can be turned on.</p>
            )}
            <ol className="grid gap-2">
              {form.steps.map((s, i) => (
                <li key={s.id}>
                  <div className={cn('flex items-start gap-3 rounded-lg border bg-white p-3', stepIssues.has(s.id) ? 'border-amber-300' : 'border-slate-200')}>
                    <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', s.type === 'email' ? 'bg-[#203056]/10 text-[#203056]' : 'bg-slate-100 text-slate-500')}>
                      {s.type === 'email' ? <Mail className="size-4" /> : <Clock className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      {s.type === 'email' ? (
                        <>
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                            Email {emailNumber(s.id)} · {s.content.category === 'promotional' ? 'Promotional' : 'Service email'}
                          </p>
                          <p className="truncate font-medium text-slate-900">{s.content.subject || <span className="text-slate-400">No subject yet</span>}</p>
                          {s.content.preheader && <p className="truncate text-sm text-slate-500">{s.content.preheader}</p>}
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-900">Wait</span>
                          <Input
                            type="number"
                            min={1}
                            className="h-8 w-20"
                            value={Number.isFinite(s.amount) ? s.amount : ''}
                            onChange={(e) => setStep(s.id, { amount: e.target.value === '' ? NaN : Math.floor(Number(e.target.value)) })}
                            aria-label="Wait amount"
                          />
                          <NativeSelect value={s.unit} onChange={(e) => setStep(s.id, { unit: e.target.value as WaitUnit })} aria-label="Wait unit">
                            <option value="minutes">minutes</option>
                            <option value="hours">hours</option>
                            <option value="days">days</option>
                          </NativeSelect>
                        </div>
                      )}
                      {stepIssues.has(s.id) && <p className="mt-1 text-xs text-amber-700">{stepIssues.get(s.id)!.slice(0, 2).join(' ')}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {s.type === 'email' && <Button type="button" variant="outline" size="sm" onClick={() => setEditing(s.id)}><Pencil /> {readOnly ? 'View' : 'Edit email'}</Button>}
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Move down" disabled={i === form.steps.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove step" onClick={() => set({ steps: form.steps.filter((x) => x.id !== s.id) })}><Trash2 /></Button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => insertAt(form.steps.length, 'wait')}><Clock /> Add wait</Button>
              <Button type="button" variant="outline" onClick={() => insertAt(form.steps.length, 'email')}><Plus /> Add email</Button>
            </div>
          </section>
        </fieldset>
      </div>

      <aside className="grid h-fit gap-3 lg:sticky lg:top-6">
        <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">{versionLabel}</p>
          {!readOnly && (
            <Button size="lg" onClick={onSave} disabled={pending || !dirty}>
              <Save /> {pending ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
            </Button>
          )}
          <p className="flex gap-2 text-xs text-slate-500">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            People already in this automation keep the version they started with. Saving only affects people enrolled afterward.
          </p>
          {readOnly && <p className="text-sm text-slate-600">Archived automations can’t be edited. Duplicate it to make changes.</p>}
        </div>
      </aside>

      <Sheet open={!!editingStep} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
          {editingStep && (
            <>
              <SheetHeader>
                <SheetTitle>Email {emailNumber(editingStep.id)}</SheetTitle>
                <SheetDescription>Changes are kept here until you save the automation.</SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-6">
                <fieldset disabled={readOnly}>
                  <EmailEditor
                    key={editingStep.id}
                    value={editingStep.content}
                    onChange={(content) => setStep(editingStep.id, { content })}
                    mergeKind={kind}
                    members={members}
                    currentMemberId={currentMemberId}
                    defaults={defaults}
                    showCategory
                  />
                </fieldset>
                <div className="mt-4 flex justify-end">
                  <Button onClick={() => setEditing(null)}>Done</Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {activeEnrollments} {activeEnrollments === 1 ? 'person is' : 'people are'} in this automation right now. They keep the version they started with; only new enrollments use your changes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={cancelExisting} onCheckedChange={(c) => setCancelExisting(!!c)} className="mt-0.5" />
            <span>Also cancel the remaining emails for everyone currently in progress</span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant={cancelExisting ? 'destructive' : 'default'} onClick={() => { setConfirmOpen(false); doSave(cancelExisting); }}>
              {cancelExisting ? 'Save and cancel existing' : 'Save'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function CheckRow({ checked, onChange, label }: { checked: boolean; onChange: (c: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <Checkbox checked={checked} onCheckedChange={(c) => onChange(!!c)} /> {label}
    </label>
  );
}
