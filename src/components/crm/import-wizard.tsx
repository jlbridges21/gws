'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, FileUp, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { checkImportDuplicates, finishImport, importChunk, startImport } from '@/app/admin/(platform)/settings/data/actions';
import { decodeCsvBytes, parseCsvText, type ParsedCsv } from '@/lib/crm/import/parse';
import { fieldsFor, mappingProblems, suggestMapping, type ColumnMapping, type ImportKind } from '@/lib/crm/import/mapping';
import { buildContactRow, buildOpportunityRow, distinctValues, suggestMemberMap, type BuiltRow, type ContactDraft, type OpportunityDraft } from '@/lib/crm/import/build';
import { nameKey } from '@/lib/crm/import/normalize';
import type { Stage, TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SimpleSelect } from './simple-select';
import { Pill, StageDot } from './bits';

type Step = 'upload' | 'map' | 'preview' | 'importing' | 'done';
type Built = BuiltRow<ContactDraft> | BuiltRow<OpportunityDraft>;
type Dupes = { emails: Set<string>; phones: Set<string>; externalIds: Set<string> };

const CHUNK = 100;
const MAX_ROWS = 50000;
const STEPS: { key: Step; label: string }[] = [
  { key: 'upload', label: 'Upload' },
  { key: 'map', label: 'Match columns' },
  { key: 'preview', label: 'Review' },
  { key: 'done', label: 'Import' },
];

function chunks<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

function isDuplicate(b: Built, kind: ImportKind, d: Dupes | null): boolean {
  if (!d || !b.draft) return false;
  if (kind === 'contacts') {
    const c = b.draft as ContactDraft;
    return (!!c.external_id && d.externalIds.has(c.external_id)) || (!!c.email_normalized && d.emails.has(c.email_normalized)) || (!!c.phone_normalized && d.phones.has(c.phone_normalized));
  }
  const o = b.draft as OpportunityDraft;
  return !!o.external_id && d.externalIds.has(o.external_id);
}

export function ImportWizard({ initialKind, members, stages, tz }: { initialKind: ImportKind; members: TeamMemberLite[]; stages: Stage[]; tz: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<ImportKind>(initialKind);
  const [step, setStep] = useState<Step>('upload');
  const [file, setFile] = useState<{ name: string; encoding: string } | null>(null);
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [memberMap, setMemberMap] = useState<Record<string, string | null>>({});
  const [stageMapping, setStageMapping] = useState<Record<string, string>>({});
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update_blanks'>('skip');
  const [createMissing, setCreateMissing] = useState(true);
  const [dupes, setDupes] = useState<Dupes | null>(null);
  const [checking, setChecking] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<{ batchId: string; created: number; updated: number; skipped: number; errors: number; total: number; contactsCreated: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = (k: ImportKind = kind) => {
    setKind(k);
    setStep('upload');
    setFile(null);
    setCsv(null);
    setMapping({});
    setMemberMap({});
    setStageMapping({});
    setDupes(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const onFile = async (f: File | undefined | null) => {
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) return void toast.error('That file is larger than 25 MB. Split it into smaller files.');
    const buf = new Uint8Array(await f.arrayBuffer());
    const { text, encoding } = decodeCsvBytes(buf);
    const parsed = parseCsvText(text);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) return void toast.error('That file has no rows to import. Make sure it is a CSV export with a header row.');
    if (parsed.rows.length > MAX_ROWS) return void toast.error(`That file has ${parsed.rows.length.toLocaleString()} rows. Import at most ${MAX_ROWS.toLocaleString()} at a time.`);
    setFile({ name: f.name, encoding });
    setCsv(parsed);
    const m = suggestMapping(parsed.headers, kind);
    setMapping(m);
    setMemberMap(suggestMemberMap(distinctValues(parsed.rows, m.assigned), members));
    if (kind === 'opportunities') setStageMapping(suggestStages(distinctValues(parsed.rows, m.stage), stages));
    setStep('map');
  };

  const assignedValues = useMemo(() => (csv ? distinctValues(csv.rows, mapping.assigned) : []), [csv, mapping.assigned]);
  const stageValues = useMemo(() => (csv && kind === 'opportunities' ? distinctValues(csv.rows, mapping.stage) : []), [csv, mapping.stage, kind]);

  const built: Built[] = useMemo(() => {
    if (!csv || step === 'upload' || step === 'map') return [];
    const ctx = { tz, memberMap };
    return csv.rows.map((r, i) => (kind === 'contacts' ? buildContactRow(r, mapping, ctx, csv.headerRow + i + 1) : buildOpportunityRow(r, mapping, ctx, csv.headerRow + i + 1)));
  }, [csv, mapping, memberMap, tz, kind, step]);

  const problems = mappingProblems(mapping, kind);
  const valid = built.filter((b) => b.draft);
  const invalidCount = built.length - valid.length;
  const dupCount = valid.filter((b) => isDuplicate(b, kind, dupes)).length;

  const goPreview = async () => {
    setStep('preview');
    setDupes(null);
    setChecking(true);
    // Compute rows outside the memo to check duplicates against existing records.
    const ctx = { tz, memberMap };
    const rows = csv!.rows.map((r, i) => (kind === 'contacts' ? buildContactRow(r, mapping, ctx, i + 2) : buildOpportunityRow(r, mapping, ctx, i + 2)));
    const emails = new Set<string>();
    const phones = new Set<string>();
    const ext = new Set<string>();
    for (const b of rows) {
      if (!b.draft) continue;
      if (kind === 'contacts') {
        const c = b.draft as ContactDraft;
        if (c.email_normalized) emails.add(c.email_normalized);
        if (c.phone_normalized) phones.add(c.phone_normalized);
        if (c.external_id) ext.add(c.external_id);
      } else {
        const o = b.draft as OpportunityDraft;
        if (o.external_id) ext.add(o.external_id);
      }
    }
    const found: Dupes = { emails: new Set(), phones: new Set(), externalIds: new Set() };
    const e = [...emails], p = [...phones], x = [...ext];
    const n = Math.max(e.length, p.length, x.length);
    for (let i = 0; i < n; i += 500) {
      const res = await checkImportDuplicates({ kind, emails: e.slice(i, i + 500), phones: p.slice(i, i + 500), externalIds: x.slice(i, i + 500) });
      if (!res.ok) {
        toast.error(res.error);
        break;
      }
      res.data!.emails.forEach((v) => found.emails.add(v));
      res.data!.phones.forEach((v) => found.phones.add(v));
      res.data!.externalIds.forEach((v) => found.externalIds.add(v));
    }
    setDupes(found);
    setChecking(false);
  };

  const runImport = async () => {
    if (!csv || !file) return;
    setStep('importing');
    const stageLabels = Object.fromEntries(stageValues.map((s) => [s.key, s.label]));
    const start = await startImport({
      kind,
      filename: file.name,
      totalRows: built.length,
      mapping,
      duplicateMode,
      createMissingContacts: createMissing,
      stageMapping: kind === 'opportunities' ? Object.fromEntries(Object.entries(stageMapping).filter(([, v]) => v)) : {},
      stageLabels,
    });
    if (!start.ok) {
      toast.error(start.error);
      setStep('preview');
      return;
    }
    const batchId = start.data!.batchId;
    const totals = { created: 0, updated: 0, skipped: 0, errors: 0, contactsCreated: 0 };
    const parts = chunks(built, CHUNK);
    setProgress({ done: 0, total: built.length });
    let failed = false;
    for (const part of parts) {
      const res = await importChunk({
        batchId,
        rows: part.filter((b) => b.draft).map((b) => ({ rowNumber: b.rowNumber, raw: b.raw, draft: b.draft })),
        invalid: part.filter((b) => !b.draft).map((b) => ({ rowNumber: b.rowNumber, raw: b.raw, error: b.errors.join('; ') })),
      });
      if (!res.ok) {
        toast.error(res.error);
        failed = true;
        break;
      }
      totals.created += res.data!.created;
      totals.updated += res.data!.updated;
      totals.skipped += res.data!.skipped;
      totals.errors += res.data!.errors;
      totals.contactsCreated += res.data!.contactsCreated;
      setProgress((p) => ({ ...p, done: Math.min(p.total, p.done + part.length) }));
    }
    const fin = await finishImport(batchId, failed);
    setResult({ batchId, ...totals, total: built.length, ...(fin.ok && fin.data ? { created: fin.data.created, updated: fin.data.updated, skipped: fin.data.skipped, errors: fin.data.errors } : {}) });
    setStep('done');
    if (!failed) toast.success('Import finished');
    router.refresh();
  };

  const stepIndex = STEPS.findIndex((s) => s.key === (step === 'importing' ? 'done' : step));

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit rounded-lg border border-slate-200 bg-white p-0.5" role="tablist" aria-label="What to import">
          {(['contacts', 'opportunities'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              disabled={step === 'importing'}
              onClick={() => kind !== k && reset(k)}
              className={cn('h-7 rounded-md px-3 text-sm font-medium text-slate-600 hover:text-slate-900', kind === k && 'bg-[#203056] text-white hover:text-white')}
            >
              {k === 'contacts' ? 'Import contacts' : 'Import opportunities'}
            </button>
          ))}
        </div>
        <ol className="flex items-center gap-2 text-xs text-slate-500" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s.key} className={cn('flex items-center gap-2', i <= stepIndex && 'font-medium text-[#203056]')} aria-current={i === stepIndex ? 'step' : undefined}>
              <span className={cn('flex size-5 items-center justify-center rounded-full border text-[10px]', i <= stepIndex ? 'border-[#203056] bg-[#203056] text-white' : 'border-slate-300')}>{i + 1}</span>
              <span className="hidden sm:inline">{s.label}</span>
              {i < STEPS.length - 1 && <span className="h-px w-4 bg-slate-300" aria-hidden />}
            </li>
          ))}
        </ol>
      </div>

      {step === 'upload' && (
        <div>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void onFile(e.dataTransfer.files?.[0]);
            }}
            className={cn('flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors', dragOver ? 'border-[#203056] bg-[#203056]/[0.03]' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50')}
          >
            <FileUp className="mb-3 size-8 text-slate-400" />
            <span className="text-sm font-medium text-slate-900">Choose a CSV file or drag it here</span>
            <span className="mt-1 max-w-md text-sm text-slate-500">
              {kind === 'contacts'
                ? 'For example, a contacts export from GoHighLevel. You’ll match the columns in the next step.'
                : 'For example, an opportunities export from GoHighLevel. Contacts are matched by ID, email, phone or name.'}
            </span>
            <input ref={inputRef} type="file" accept=".csv,text/csv,application/vnd.ms-excel" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          <p className="mt-3 text-xs text-slate-500">Importing never sends emails, never starts automations and never notifies the team.</p>
        </div>
      )}

      {step === 'map' && csv && (
        <div className="space-y-6">
          <p className="text-sm text-slate-600">
            <span className="font-medium text-slate-900">{file?.name}</span> · {csv.rows.length.toLocaleString()} rows · {csv.headers.length} columns. We matched the columns we recognised — check them below.
          </p>
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Field</th>
                  <th className="px-3 py-2 font-medium">Column in your file</th>
                  <th className="hidden px-3 py-2 font-medium md:table-cell">Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fieldsFor(kind).map((f) => {
                  const h = mapping[f.key];
                  const sample = h ? (csv.rows.find((r) => r[h])?.[h] ?? '') : '';
                  return (
                    <tr key={f.key}>
                      <td className="px-3 py-2 align-middle">
                        <span className="text-slate-900">{f.label}</span>
                        {f.help && <span className="block text-xs text-slate-500">{f.help}</span>}
                      </td>
                      <td className="w-64 px-3 py-2">
                        <SimpleSelect
                          aria-label={`Column for ${f.label}`}
                          value={h ?? ''}
                          onChange={(v) => {
                            const next = { ...mapping, [f.key]: v || null };
                            setMapping(next);
                            if (f.key === 'assigned') setMemberMap(suggestMemberMap(distinctValues(csv.rows, v || null), members));
                            if (f.key === 'stage') setStageMapping(suggestStages(distinctValues(csv.rows, v || null), stages));
                          }}
                          options={[{ value: '', label: <span className="text-slate-400">Don’t import</span> }, ...csv.headers.map((x) => ({ value: x, label: x }))]}
                        />
                      </td>
                      <td className="hidden max-w-56 truncate px-3 py-2 text-slate-500 md:table-cell">{sample || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {kind === 'opportunities' && stageValues.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-slate-900">Pipeline stages</h3>
              <p className="mb-2 text-sm text-slate-500">Choose where each stage from your file goes. Rows with no stage go to the starred starting stage.</p>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {stageValues.map((s) => (
                  <li key={s.key} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm text-slate-900">
                      {s.label} <span className="text-xs text-slate-500">({s.count})</span>
                    </span>
                    <SimpleSelect
                      className="sm:w-64"
                      aria-label={`Stage for ${s.label}`}
                      value={stageMapping[s.key] ?? ''}
                      onChange={(v) => setStageMapping((m) => ({ ...m, [s.key]: v }))}
                      options={[
                        { value: 'new', label: `Create new stage “${s.label.slice(0, 40)}”` },
                        ...stages.map((st) => ({
                          value: st.id,
                          label: (
                            <span className="flex items-center gap-2">
                              <StageDot color={st.color} /> {st.name}
                            </span>
                          ),
                        })),
                      ]}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {assignedValues.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-slate-900">Assigned team members</h3>
              <p className="mb-2 text-sm text-slate-500">Match the names in your file to your team. Anything not matched is left unassigned.</p>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {assignedValues.map((v) => (
                  <li key={v.key} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm text-slate-900">
                      {v.label} <span className="text-xs text-slate-500">({v.count})</span>
                    </span>
                    <SimpleSelect
                      className="sm:w-64"
                      aria-label={`Team member for ${v.label}`}
                      value={memberMap[v.key] ?? ''}
                      onChange={(x) => setMemberMap((m) => ({ ...m, [v.key]: x || null }))}
                      options={[{ value: '', label: 'Leave unassigned' }, ...members.map((m) => ({ value: m.id, label: memberName(m) }))]}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">When a record already exists</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ['skip', 'Skip it', kind === 'contacts' ? 'Contacts with the same email, phone or record ID are left untouched.' : 'Opportunities with the same record ID are left untouched.'],
                  ['update_blanks', 'Fill in blanks only', 'Existing records keep their information; only empty fields are filled from the file.'],
                ] as const
              ).map(([v, label, help]) => (
                <label key={v} className={cn('flex cursor-pointer gap-3 rounded-lg border p-3', duplicateMode === v ? 'border-[#203056] bg-[#203056]/[0.03]' : 'border-slate-200 hover:bg-slate-50')}>
                  <input type="radio" name="dup" value={v} checked={duplicateMode === v} onChange={() => setDuplicateMode(v)} className="mt-1 accent-[#203056]" />
                  <span>
                    <span className="block text-sm font-medium text-slate-900">{label}</span>
                    <span className="block text-xs text-slate-500">{help}</span>
                  </span>
                </label>
              ))}
            </div>
            {kind === 'opportunities' && (
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <Checkbox checked={createMissing} onCheckedChange={(v) => setCreateMissing(!!v)} className="mt-0.5" />
                <span>
                  Create a contact when no matching contact is found
                  <span className="block text-xs text-slate-500">If unchecked, those rows are skipped and listed in the error report.</span>
                </span>
              </label>
            )}
          </section>

          {problems.length > 0 && (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {problems.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          )}
          <div className="flex justify-between gap-2">
            <Button variant="outline" onClick={() => reset()}>
              <ArrowLeft /> Choose another file
            </Button>
            <Button onClick={() => void goPreview()} disabled={problems.length > 0 || (kind === 'opportunities' && stageValues.some((s) => !stageMapping[s.key]))}>
              Review import <ArrowRight />
            </Button>
          </div>
        </div>
      )}

      {step === 'preview' && csv && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat label="Rows in file" value={built.length} />
            <Stat label={duplicateMode === 'skip' ? 'Already exist (skipped)' : 'Already exist (blanks filled)'} value={checking ? '…' : dupCount} tone="amber" />
            <Stat label="Ready to add" value={checking ? '…' : valid.length - dupCount} tone="emerald" />
            <Stat label="Can’t be imported" value={invalidCount} tone={invalidCount ? 'rose' : undefined} />
          </div>
          {kind === 'opportunities' && <p className="text-xs text-slate-500">Contacts are matched when the import runs. {createMissing ? 'Missing contacts will be created.' : 'Rows without a matching contact will be listed in the error report.'}</p>}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs whitespace-nowrap text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Row</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  {kind === 'contacts' ? (
                    <>
                      <th className="px-3 py-2 font-medium">Name</th>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">Phone</th>
                      <th className="px-3 py-2 font-medium">Source</th>
                      <th className="px-3 py-2 font-medium">Created</th>
                    </>
                  ) : (
                    <>
                      <th className="px-3 py-2 font-medium">Opportunity</th>
                      <th className="px-3 py-2 font-medium">Contact</th>
                      <th className="px-3 py-2 font-medium">Value</th>
                      <th className="px-3 py-2 font-medium">Stage</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {built.slice(0, 20).map((b) => {
                  const dup = isDuplicate(b, kind, dupes);
                  return (
                    <tr key={b.rowNumber} className={cn(!b.draft && 'bg-rose-50/40')}>
                      <td className="px-3 py-2 text-slate-500 tabular-nums">{b.rowNumber}</td>
                      <td className="px-3 py-2">
                        {!b.draft ? (
                          <span className="text-xs text-rose-700">{b.errors.join('; ')}</span>
                        ) : dup ? (
                          <Pill tone="amber">{duplicateMode === 'skip' ? 'Exists — skip' : 'Exists — fill blanks'}</Pill>
                        ) : (
                          <Pill tone="emerald">Ready</Pill>
                        )}
                        {b.warnings.length > 0 && <span className="mt-0.5 block text-xs text-amber-700">{b.warnings.join('; ')}</span>}
                      </td>
                      {kind === 'contacts' ? <ContactCells b={b as BuiltRow<ContactDraft>} /> : <OppCells b={b as BuiltRow<OpportunityDraft>} stages={stages} stageMapping={stageMapping} labels={stageValues} />}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {built.length > 20 && <p className="text-xs text-slate-500">Showing the first 20 of {built.length.toLocaleString()} rows.</p>}
          <div className="flex justify-between gap-2">
            <Button variant="outline" onClick={() => setStep('map')}>
              <ArrowLeft /> Back
            </Button>
            <Button onClick={() => void runImport()} disabled={checking || valid.length === 0}>
              <Upload /> Start import
            </Button>
          </div>
        </div>
      )}

      {step === 'importing' && (
        <div className="rounded-xl border border-slate-200 p-6 text-center" aria-live="polite">
          <Loader2 className="mx-auto mb-3 size-6 animate-spin text-[#203056]" />
          <p className="text-sm font-medium text-slate-900">Importing… keep this page open.</p>
          <div className="mx-auto mt-4 h-2 max-w-md overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#203056] transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {progress.done.toLocaleString()} of {progress.total.toLocaleString()} rows
          </p>
        </div>
      )}

      {step === 'done' && result && (
        <div className="rounded-xl border border-slate-200 p-6">
          <div className="flex items-start gap-3">
            {result.errors ? <AlertTriangle className="size-6 shrink-0 text-amber-500" /> : <CheckCircle2 className="size-6 shrink-0 text-emerald-600" />}
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-slate-900">Import finished</p>
              <p className="mt-1 text-sm text-slate-600">
                {result.created.toLocaleString()} added · {result.updated.toLocaleString()} updated · {result.skipped.toLocaleString()} skipped · {result.errors.toLocaleString()} with problems
                {kind === 'opportunities' && result.contactsCreated > 0 && ` · ${result.contactsCreated.toLocaleString()} new contacts created`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {result.errors > 0 && (
                  <Button variant="outline" render={<a href={`/admin/settings/data/export/import-errors?batch=${result.batchId}`} download />} nativeButton={false}>
                    <Download /> Download error report
                  </Button>
                )}
                <Button variant="outline" render={<a href={kind === 'contacts' ? '/admin/contacts?sort=created' : '/admin/opportunities?view=list'} />} nativeButton={false}>
                  View {kind}
                </Button>
                <Button onClick={() => reset()}>Import another file</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function suggestStages(values: { key: string; label: string }[], stages: Stage[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const v of values) {
    const hit = stages.find((s) => nameKey(s.name) === v.key);
    out[v.key] = hit ? hit.id : 'new';
  }
  return out;
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: 'amber' | 'emerald' | 'rose' }) {
  const color = tone === 'amber' ? 'text-amber-700' : tone === 'emerald' ? 'text-emerald-700' : tone === 'rose' ? 'text-rose-700' : 'text-slate-900';
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={cn('mt-1 text-xl font-semibold tabular-nums', color)}>{typeof value === 'number' ? value.toLocaleString() : value}</p>
    </div>
  );
}

function ContactCells({ b }: { b: BuiltRow<ContactDraft> }) {
  const d = b.draft;
  const cell = 'max-w-48 truncate px-3 py-2 text-slate-700';
  if (!d) return <td colSpan={5} className="max-w-96 truncate px-3 py-2 text-xs text-slate-500">{Object.values(b.raw).filter(Boolean).slice(0, 4).join(' · ')}</td>;
  return (
    <>
      <td className={cell}>{d.full_name ?? '—'}</td>
      <td className={cell}>{d.email ?? '—'}</td>
      <td className={cell}>{d.phone ?? '—'}</td>
      <td className={cell}>{d.source ?? '—'}</td>
      <td className={cell}>{d.created_at ? d.created_at.slice(0, 10) : 'Today'}</td>
    </>
  );
}

function OppCells({ b, stages, stageMapping, labels }: { b: BuiltRow<OpportunityDraft>; stages: Stage[]; stageMapping: Record<string, string>; labels: { key: string; label: string }[] }) {
  const d = b.draft;
  const cell = 'max-w-48 truncate px-3 py-2 text-slate-700';
  if (!d) return <td colSpan={5} className="max-w-96 truncate px-3 py-2 text-xs text-slate-500">{Object.values(b.raw).filter(Boolean).slice(0, 4).join(' · ')}</td>;
  const target = d.stage_key ? stageMapping[d.stage_key] : undefined;
  const stageName = !d.stage_key
    ? `${stages.find((s) => s.is_initial)?.name ?? stages[0]?.name ?? '—'} (default)`
    : target === 'new'
      ? `${labels.find((l) => l.key === d.stage_key)?.label ?? d.stage_key} (new)`
      : (stages.find((s) => s.id === target)?.name ?? '—');
  return (
    <>
      <td className={cell}>{d.name}</td>
      <td className={cell}>{d.contact.full_name ?? d.contact.email ?? d.contact.phone ?? d.contact.external_id ?? '—'}</td>
      <td className={cn(cell, 'tabular-nums')}>{formatMoney(d.value_cents)}</td>
      <td className={cell}>{stageName}</td>
      <td className={cn(cell, 'capitalize')}>{d.status}</td>
    </>
  );
}
