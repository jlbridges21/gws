'use client';

import { createContext, useContext, useId, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import type { FieldSpec, CollectionKey } from '@/content/registry';
import { COLLECTION_REGISTRY } from '@/content/registry';
import type { ImageRef, SiteContent } from '@/content/schema';
import { RichTextInput } from './rich-text-input';
import { getAt } from './path';
import { cn } from '@/lib/utils';

type Ctx = { content: SiteContent; pickImage: (cb: (img: ImageRef) => void) => void };
export const FieldCtx = createContext<Ctx | null>(null);
const useCtx = () => {
  const c = useContext(FieldCtx);
  if (!c) throw new Error('FieldCtx missing');
  return c;
};

type Get = (path: string) => unknown;
type Set = (path: string, value: unknown) => void;
const join = (a: string, b: string) => (a && b ? `${a}.${b}` : a || b);

/** Default value for a newly added list item. */
export function defaultFor(f: FieldSpec): unknown {
  switch (f.kind) {
    case 'text': case 'textarea': case 'richtext': return '';
    case 'boolean': return false;
    case 'number': return undefined;
    case 'select': return f.options?.[0]?.value;
    case 'list': return [];
    case 'link': return { label: '', href: '' };
    case 'reference': return f.multiple ? [] : '';
    default: return undefined;
  }
}
function newItem(fields: FieldSpec[]): unknown {
  if (fields.length === 1 && fields[0].key === '') return defaultFor(fields[0]);
  const o: Record<string, unknown> = {};
  for (const f of fields) {
    const v = defaultFor(f);
    if (v !== undefined) {
      const keys = f.key.split('.');
      let t = o;
      keys.slice(0, -1).forEach((k) => { t[k] = (t[k] as Record<string, unknown>) ?? {}; t = t[k] as Record<string, unknown>; });
      t[keys[keys.length - 1]] = v;
    }
  }
  if (!('id' in o)) o.id = `item-${Math.random().toString(36).slice(2, 9)}`;
  return o;
}

export function FieldsEditor({ fields, get, set, compact }: { fields: FieldSpec[]; get: Get; set: Set; compact?: boolean }) {
  return (
    <div className={cn('space-y-4', compact && 'space-y-3')}>
      {fields.map((f) => <Field key={f.key || f.label} spec={f} get={get} set={set} />)}
    </div>
  );
}

function FieldLabel({ spec, htmlFor, count }: { spec: FieldSpec; htmlFor?: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <Label htmlFor={htmlFor} className="text-[13px]">{spec.label}{spec.required && <span className="text-red-500"> *</span>}</Label>
      {spec.maxLength && count !== undefined && count > spec.maxLength * 0.8 && (
        <span className={cn('text-[11px]', count > spec.maxLength ? 'text-red-600' : 'text-slate-400')}>{count}/{spec.maxLength}</span>
      )}
    </div>
  );
}
const Help = ({ text }: { text?: string }) => (text ? <p className="text-xs text-slate-500">{text}</p> : null);

function Field({ spec, get, set }: { spec: FieldSpec; get: Get; set: Set }) {
  const id = useId();
  const value = get(spec.key);
  switch (spec.kind) {
    case 'text':
      return (
        <div className="space-y-1.5">
          <FieldLabel spec={spec} htmlFor={id} count={String(value ?? '').length} />
          <Input id={id} value={(value as string) ?? ''} maxLength={spec.maxLength ? spec.maxLength * 2 : undefined} onChange={(e) => set(spec.key, e.target.value)} />
          <Help text={spec.help} />
        </div>
      );
    case 'textarea':
      return (
        <div className="space-y-1.5">
          <FieldLabel spec={spec} htmlFor={id} count={String(value ?? '').length} />
          <Textarea id={id} rows={3} value={(value as string) ?? ''} onChange={(e) => set(spec.key, e.target.value)} />
          <Help text={spec.help} />
        </div>
      );
    case 'richtext':
      return (
        <div className="space-y-1.5">
          <FieldLabel spec={spec} htmlFor={id} />
          <RichTextInput id={id} value={(value as string) ?? ''} onChange={(html) => set(spec.key, html)} />
          <Help text={spec.help} />
        </div>
      );
    case 'number':
      return (
        <div className="space-y-1.5">
          <FieldLabel spec={spec} htmlFor={id} />
          <Input id={id} type="number" inputMode="numeric" className="w-32" value={value == null ? '' : String(value)} onChange={(e) => set(spec.key, e.target.value === '' ? undefined : Math.round(Number(e.target.value)))} />
          <Help text={spec.help} />
        </div>
      );
    case 'boolean':
      return (
        <label className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-medium">{spec.label}<Help text={spec.help} /></span>
          <Switch checked={!!value} onCheckedChange={(v) => set(spec.key, v)} />
        </label>
      );
    case 'select':
      return (
        <div className="space-y-1.5">
          <FieldLabel spec={spec} htmlFor={id} />
          <select id={id} value={(value as string) ?? ''} onChange={(e) => set(spec.key, e.target.value)} className="h-8 w-full rounded-lg border border-input bg-white px-2 text-sm">
            {spec.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <Help text={spec.help} />
        </div>
      );
    case 'link':
      return <LinkField spec={spec} value={value as { label: string; href: string } | undefined} onChange={(v) => set(spec.key, v)} />;
    case 'image':
      return <ImageField spec={spec} value={value as ImageRef | undefined} onChange={(v) => set(spec.key, v)} />;
    case 'reference':
      return <ReferenceField spec={spec} value={value as string | string[] | undefined} onChange={(v) => set(spec.key, v)} />;
    case 'list':
      return <ListField spec={spec} value={Array.isArray(value) ? value : []} get={get} set={set} />;
    case 'group':
      return <GroupField spec={spec} value={value as Record<string, unknown> | undefined} get={get} set={set} />;
    default:
      return null;
  }
}

/** An optional nested object edited inline (e.g. the hero's review badge). */
function GroupField({ spec, value, get, set }: { spec: FieldSpec; value?: Record<string, unknown>; get: Get; set: Set }) {
  const { pickImage } = useCtx();
  const fields = spec.itemFields ?? [];
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-[13px] font-medium">{spec.label}</legend>
      <Help text={spec.help} />
      {value ? (
        <div className="space-y-3 rounded-md border bg-slate-50/60 p-3">
          <FieldsEditor compact fields={fields} get={(p) => get(join(spec.key, p))} set={(p, v) => set(join(spec.key, p), v)} />
          <button type="button" className="text-xs text-slate-500 hover:text-red-600" onClick={() => set(spec.key, undefined)}>Remove {spec.label.toLowerCase()}</button>
        </div>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => {
          const needsImage = fields.find((f) => f.kind === 'image');
          const base = newItem(fields) as Record<string, unknown>;
          delete base.id;
          if (needsImage) pickImage((img) => set(spec.key, { ...base, [needsImage.key]: img }));
          else set(spec.key, base);
        }}><Plus /> Add {spec.label.toLowerCase()}</Button>
      )}
    </fieldset>
  );
}

function LinkField({ spec, value, onChange }: { spec: FieldSpec; value?: { label: string; href: string }; onChange: (v: { label: string; href: string } | undefined) => void }) {
  const id = useId();
  const bad = value?.href && !/^(https?:\/\/|\/|tel:|mailto:|#)/i.test(value.href);
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-[13px] font-medium">{spec.label}</legend>
      {value ? (
        <div className="grid gap-2 rounded-md border bg-slate-50/60 p-2.5">
          <div className="grid grid-cols-[70px_1fr] items-center gap-2">
            <Label htmlFor={`${id}-l`} className="text-xs text-slate-500">Text</Label>
            <Input id={`${id}-l`} value={value.label} onChange={(e) => onChange({ ...value, label: e.target.value })} className="h-7" />
            <Label htmlFor={`${id}-h`} className="text-xs text-slate-500">Goes to</Label>
            <Input id={`${id}-h`} value={value.href} placeholder="/contact-us or https://…" onChange={(e) => onChange({ ...value, href: e.target.value })} className="h-7" aria-invalid={!!bad} />
          </div>
          {bad && <p className="text-xs text-red-600">Use a page path like /contact-us, a full https:// address, tel: or mailto:.</p>}
          <button type="button" className="justify-self-start text-xs text-slate-500 hover:text-red-600" onClick={() => onChange(undefined)}>Remove button</button>
        </div>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => onChange({ label: 'Learn more', href: '/' })}><Plus /> Add</Button>
      )}
      <Help text={spec.help} />
    </fieldset>
  );
}

function ImageField({ spec, value, onChange }: { spec: FieldSpec; value?: ImageRef; onChange: (v: ImageRef | undefined) => void }) {
  const { pickImage } = useCtx();
  const id = useId();
  return (
    <div className="space-y-1.5">
      <FieldLabel spec={spec} />
      {value?.src ? (
        <div className="flex gap-3 rounded-md border bg-slate-50/60 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value.src} alt="" className="h-16 w-24 shrink-0 rounded bg-white object-cover" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Input aria-label={`${spec.label} description (alt text)`} placeholder="Describe the photo (alt text)" value={value.alt ?? ''} onChange={(e) => onChange({ ...value, alt: e.target.value })} className="h-7 text-xs" id={id} />
            <div className="flex gap-1">
              <Button type="button" size="xs" variant="outline" onClick={() => pickImage((img) => onChange({ ...img, alt: value.alt || img.alt }))}>Replace</Button>
              <Button type="button" size="xs" variant="ghost" onClick={() => onChange(undefined)}><X /> Remove</Button>
            </div>
          </div>
        </div>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => pickImage((img) => onChange(img))}><ImagePlus /> Choose photo</Button>
      )}
      <Help text={spec.help} />
    </div>
  );
}

function itemTitle(content: SiteContent, collection: CollectionKey, item: Record<string, unknown>) {
  const t = getAt(item, COLLECTION_REGISTRY[collection].titleField);
  return typeof t === 'string' && t ? t : String(item.id);
}

function ReferenceField({ spec, value, onChange }: { spec: FieldSpec; value?: string | string[]; onChange: (v: string | string[]) => void }) {
  const { content } = useCtx();
  const id = useId();
  const items = (spec.collection ? (content.collections[spec.collection] as unknown as Record<string, unknown>[]) : []) ?? [];
  if (!spec.multiple) {
    return (
      <div className="space-y-1.5">
        <FieldLabel spec={spec} htmlFor={id} />
        <select id={id} className="h-8 w-full rounded-lg border border-input bg-white px-2 text-sm" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">— None —</option>
          {items.map((it) => <option key={String(it.id)} value={String(it.id)}>{itemTitle(content, spec.collection!, it).slice(0, 80)}</option>)}
        </select>
        <Help text={spec.help} />
      </div>
    );
  }
  const selected = (value as string[]) ?? [];
  const available = items.filter((it) => !selected.includes(String(it.id)));
  const move = (i: number, d: number) => { const n = [...selected]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return (
    <div className="space-y-1.5">
      <FieldLabel spec={spec} />
      <ul className="space-y-1">
        {selected.map((sid, i) => {
          const it = items.find((x) => String(x.id) === sid);
          return (
            <li key={sid} className="flex items-center gap-1 rounded-md border bg-white px-2 py-1 text-sm">
              <span className={cn('min-w-0 flex-1 truncate', !it && 'text-red-600')}>{it ? itemTitle(content, spec.collection!, it) : `Missing item (${sid})`}</span>
              <Button type="button" size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button type="button" size="icon-xs" variant="ghost" aria-label="Move down" disabled={i === selected.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
              <Button type="button" size="icon-xs" variant="ghost" aria-label="Remove" onClick={() => onChange(selected.filter((x) => x !== sid))}><X /></Button>
            </li>
          );
        })}
      </ul>
      {available.length > 0 && (
        <select aria-label={`Add to ${spec.label}`} className="h-8 w-full rounded-lg border border-dashed border-input bg-white px-2 text-sm text-slate-500" value="" onChange={(e) => e.target.value && onChange([...selected, e.target.value])}>
          <option value="">+ Add…</option>
          {available.map((it) => <option key={String(it.id)} value={String(it.id)}>{itemTitle(content, spec.collection!, it).slice(0, 80)}</option>)}
        </select>
      )}
      <Help text={spec.help} />
    </div>
  );
}

function ListField({ spec, value, get, set }: { spec: FieldSpec; value: unknown[]; get: Get; set: Set }) {
  const { pickImage } = useCtx();
  const [open, setOpen] = useState<number | null>(null);
  const itemFields = spec.itemFields ?? [];
  const isImageList = itemFields[0]?.key === '' && itemFields[0]?.kind === 'image';
  const isPrimitive = itemFields.length === 1 && itemFields[0].key === '' && !isImageList;
  // Image lists may carry extra fields (e.g. caption) alongside the image itself.
  const extraImageFields = isImageList ? itemFields.slice(1) : [];
  const move = (i: number, d: number) => { const n = [...value]; [n[i], n[i + d]] = [n[i + d], n[i]]; set(spec.key, n); setOpen(null); };
  const remove = (i: number) => { set(spec.key, value.filter((_, j) => j !== i)); setOpen(null); };
  const add = () => {
    if (isImageList) return pickImage((img) => set(spec.key, [...value, img]));
    set(spec.key, [...value, newItem(itemFields)]);
    setOpen(value.length);
  };
  const label = (item: unknown, i: number) => {
    if (typeof item === 'string') return item || `${spec.itemLabel ?? 'Item'} ${i + 1}`;
    const o = item as Record<string, unknown>;
    const t = itemFields.find((f) => f.kind === 'text' && f.key)?.key;
    const v = t ? getAt(o, t) : undefined;
    return (typeof v === 'string' && v) || `${spec.itemLabel ?? 'Item'} ${i + 1}`;
  };

  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 flex w-full items-center justify-between text-[13px] font-medium">
        <span>{spec.label} <span className="font-normal text-slate-400">({value.length})</span></span>
      </legend>
      <Help text={spec.help} />
      {isImageList ? (
        <ul className="grid grid-cols-3 gap-2">
          {value.map((img, i) => {
            const im = img as ImageRef;
            return (
              <li key={`${im.src}-${i}`} className="group relative">
                <button type="button" onClick={() => setOpen(open === i ? null : i)} className={cn('block w-full overflow-hidden rounded border', open === i && 'ring-2 ring-[#8cbce0]')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={im.src} alt={im.alt} className="aspect-square w-full bg-slate-50 object-cover" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : isPrimitive ? (
        <ul className="space-y-1">
          {value.map((v, i) => (
            <li key={i} className="flex items-center gap-1">
              <Input value={String(v ?? '')} onChange={(e) => { const n = [...value]; n[i] = e.target.value; set(spec.key, n); }} className="h-8" aria-label={`${spec.itemLabel ?? 'Item'} ${i + 1}`} />
              <Button type="button" size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button type="button" size="icon-xs" variant="ghost" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
              <Button type="button" size="icon-xs" variant="ghost" aria-label="Remove" onClick={() => remove(i)}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="space-y-1.5">
          {value.map((item, i) => (
            <li key={(item as { id?: string })?.id ?? i} className="rounded-md border bg-white">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                  {open === i ? <ChevronDown className="size-4 shrink-0 text-slate-400" /> : <ChevronRight className="size-4 shrink-0 text-slate-400" />}
                  <span className="truncate">{label(item, i)}</span>
                </button>
                <Button type="button" size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                <Button type="button" size="icon-xs" variant="ghost" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                <Button type="button" size="icon-xs" variant="ghost" aria-label="Remove" onClick={() => { if (confirm(`Remove “${label(item, i)}”?`)) remove(i); }}><Trash2 /></Button>
              </div>
              {open === i && (
                <div className="border-t bg-slate-50/50 p-3">
                  <FieldsEditor compact fields={itemFields} get={(p) => get(join(`${spec.key}.${i}`, p))} set={(p, v) => set(join(`${spec.key}.${i}`, p), v)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {isImageList && open !== null && value[open] != null && (
        <div className="space-y-2 rounded-md border bg-slate-50/60 p-2.5">
          <ImageField spec={{ key: '', label: `${spec.itemLabel ?? 'Photo'} ${open + 1}`, kind: 'image' }} value={value[open] as ImageRef} onChange={(v) => { if (!v) return remove(open); const n = [...value]; n[open] = { ...(value[open] as object), ...v }; set(spec.key, n); }} />
          {extraImageFields.length > 0 && <FieldsEditor compact fields={extraImageFields} get={(p) => get(join(`${spec.key}.${open}`, p))} set={(p, v) => set(join(`${spec.key}.${open}`, p), v)} />}
          <div className="flex gap-1">
            <Button type="button" size="xs" variant="outline" disabled={open === 0} onClick={() => move(open, -1)}><ArrowUp /> Earlier</Button>
            <Button type="button" size="xs" variant="outline" disabled={open === value.length - 1} onClick={() => move(open, 1)}><ArrowDown /> Later</Button>
            <Button type="button" size="xs" variant="ghost" onClick={() => remove(open)}><Trash2 /> Remove</Button>
          </div>
        </div>
      )}
      <Button type="button" size="sm" variant="outline" onClick={add}><Plus /> Add {(spec.itemLabel ?? 'item').toLowerCase()}</Button>
    </fieldset>
  );
}
