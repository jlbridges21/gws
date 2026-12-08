'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Lock, Plus, Rocket, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { FormField, SiteContent } from '@/content/schema';
import { CORE_FIELD_IDS } from '@/lib/forms/contract';
import { useDraft, SaveStatus } from './use-draft';
import { DraftPicker, type DraftOption } from './draft-picker';
import { PublishDialog } from './publish-dialog';
import { publishDraft } from '@/app/admin/(platform)/sites/versions/actions';
import { cn } from '@/lib/utils';

const TYPE_LABEL: Record<string, string> = { text: 'Short text', email: 'Email', tel: 'Phone', textarea: 'Long text', select: 'Dropdown', multiselect: 'Multiple choice', checkboxes: 'Checkboxes', radio: 'Single choice', file: 'Photo upload' };
const HAS_OPTIONS = new Set(['select', 'multiselect', 'checkboxes', 'radio']);
const LOCKED = new Set<string>([CORE_FIELD_IDS.name]);

export function FormFieldsEditor({ draft, drafts, content, formKey }: { draft: { id: string; name: string; revision: number }; drafts: DraftOption[]; content: SiteContent; formKey: string }) {
  const router = useRouter();
  const d = useDraft({ id: draft.id, revision: draft.revision, content });
  const [open, setOpen] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const form = d.content.forms[formKey];
  const setForm = (fn: (f: SiteContent['forms'][string]) => void) => d.update((c) => fn(c.forms[formKey]));
  const setField = (i: number, patch: Partial<FormField>) => setForm((f) => { f.fields[i] = { ...f.fields[i], ...patch }; });
  const contactable = form.fields.some((f) => f.enabled && (f.type === 'email' || f.type === 'tel'));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-2.5">
        <DraftPicker drafts={drafts} current={draft.id} />
        <SaveStatus state={d.state} error={d.error} />
        {d.state === 'conflict' && <Button size="sm" variant="outline" onClick={() => d.reload()}>Reload draft</Button>}
        <Button size="sm" className="ml-auto" onClick={async () => { await d.flush(); setPublishing(true); }}><Rocket /> Publish</Button>
      </div>
      <p className="text-sm text-slate-500">Form wording is part of the website, so changes appear after you publish this draft. Field ids stay the same, so past submissions always show correctly.</p>
      {!contactable && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">Keep the email or phone field turned on so you can reply to inquiries.</p>}

      <section className="grid gap-4 rounded-lg border bg-white p-5 md:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="f-name">Form name (internal)</Label><Input id="f-name" value={form.formName} onChange={(e) => setForm((f) => { f.formName = e.target.value; })} maxLength={80} /></div>
        <div className="space-y-1.5"><Label htmlFor="f-submit">Button text</Label><Input id="f-submit" value={form.submitLabel} onChange={(e) => setForm((f) => { f.submitLabel = e.target.value; })} maxLength={60} /></div>
        <div className="space-y-1.5 md:col-span-2"><Label htmlFor="f-success">Message after sending</Label><Textarea id="f-success" rows={2} value={form.successMessage} onChange={(e) => setForm((f) => { f.successMessage = e.target.value; })} maxLength={400} /></div>
      </section>

      <section className="rounded-lg border bg-white">
        <h3 className="border-b px-5 py-3 text-sm font-semibold">Fields</h3>
        <ul className="divide-y">
          {form.fields.map((field, i) => {
            const isOpen = open === field.id;
            const locked = LOCKED.has(field.id);
            return (
              <li key={field.id} className={cn(!field.enabled && 'bg-slate-50/70')}>
                <div className="flex items-center gap-2 px-4 py-2.5">
                  <button type="button" onClick={() => setOpen(isOpen ? null : field.id)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    {isOpen ? <ChevronDown className="size-4 text-slate-400" /> : <ChevronRight className="size-4 text-slate-400" />}
                    <span className={cn('truncate text-sm font-medium', !field.enabled && 'text-slate-400')}>{field.label}{field.required && field.enabled && <span className="text-red-500"> *</span>}</span>
                    <span className="hidden rounded bg-slate-100 px-1.5 text-[11px] text-slate-500 sm:inline">{TYPE_LABEL[field.type] ?? field.type}</span>
                  </button>
                  <Button size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => setForm((f) => { [f.fields[i - 1], f.fields[i]] = [f.fields[i], f.fields[i - 1]]; })}><ArrowUp /></Button>
                  <Button size="icon-xs" variant="ghost" aria-label="Move down" disabled={i === form.fields.length - 1} onClick={() => setForm((f) => { [f.fields[i + 1], f.fields[i]] = [f.fields[i], f.fields[i + 1]]; })}><ArrowDown /></Button>
                  {locked ? <span title="This field is always shown" className="px-1 text-slate-300"><Lock className="size-4" /></span> : (
                    <Switch aria-label={field.enabled ? `Turn off ${field.label}` : `Turn on ${field.label}`} checked={field.enabled} onCheckedChange={(v) => setField(i, { enabled: v, required: v ? field.required : false })} />
                  )}
                </div>
                {isOpen && (
                  <div className="grid gap-4 border-t bg-slate-50/50 px-5 py-4 md:grid-cols-2">
                    <div className="space-y-1.5"><Label htmlFor={`l-${field.id}`}>Label</Label><Input id={`l-${field.id}`} value={field.label} onChange={(e) => setField(i, { label: e.target.value })} maxLength={120} /></div>
                    {field.type !== 'file' && !HAS_OPTIONS.has(field.type) && (
                      <div className="space-y-1.5"><Label htmlFor={`p-${field.id}`}>Placeholder</Label><Input id={`p-${field.id}`} value={field.placeholder ?? ''} onChange={(e) => setField(i, { placeholder: e.target.value || undefined })} maxLength={120} /></div>
                    )}
                    <div className="space-y-1.5 md:col-span-2"><Label htmlFor={`h-${field.id}`}>Help text (optional)</Label><Input id={`h-${field.id}`} value={field.help ?? ''} onChange={(e) => setField(i, { help: e.target.value || undefined })} maxLength={300} /></div>
                    <label className="flex items-center justify-between gap-3 text-sm">Required<Switch checked={field.required} disabled={!field.enabled || locked} onCheckedChange={(v) => setField(i, { required: v })} /></label>
                    <label className="flex items-center justify-between gap-3 text-sm">Half width on desktop<Switch checked={field.width === 'half'} onCheckedChange={(v) => setField(i, { width: v ? 'half' : 'full' })} /></label>
                    {HAS_OPTIONS.has(field.type) && <OptionsEditor options={field.options ?? []} onChange={(options) => setField(i, { options })} />}
                    <p className="text-xs text-slate-400 md:col-span-2">Field id: <code>{field.id}</code> (used to store answers; never changes)</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <PublishDialog open={publishing} onOpenChange={setPublishing} draftName={draft.name} onPublish={async () => {
        await d.flush();
        const r = await publishDraft(draft.id, d.getRevision());
        if (r.ok) { toast.success('Published'); setPublishing(false); router.refresh(); }
        return r;
      }} />
    </div>
  );
}

function OptionsEditor({ options, onChange }: { options: string[]; onChange: (o: string[]) => void }) {
  const [next, setNext] = useState('');
  return (
    <div className="space-y-1.5 md:col-span-2">
      <Label>Choices</Label>
      <ul className="space-y-1">
        {options.map((o, i) => (
          <li key={i} className="flex items-center gap-1">
            <Input value={o} onChange={(e) => onChange(options.map((x, j) => (j === i ? e.target.value : x)))} className="h-8" aria-label={`Choice ${i + 1}`} />
            <Button size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => { const n = [...options]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }}><ArrowUp /></Button>
            <Button size="icon-xs" variant="ghost" aria-label="Remove choice" onClick={() => onChange(options.filter((_, j) => j !== i))}><X /></Button>
          </li>
        ))}
      </ul>
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (next.trim()) { onChange([...options, next.trim()]); setNext(''); } }}>
        <Input value={next} onChange={(e) => setNext(e.target.value)} placeholder="Add a choice" className="h-8" />
        <Button size="sm" variant="outline" type="submit"><Plus /> Add</Button>
      </form>
      <p className="text-xs text-slate-500">Renaming a choice doesn’t change past submissions — they keep the answer exactly as it was sent.</p>
    </div>
  );
}
