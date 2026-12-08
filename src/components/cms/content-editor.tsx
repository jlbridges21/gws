'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Monitor, Plus, Rocket, Smartphone, Tablet, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { ImageRef, PageKey, SiteContent } from '@/content/schema';
import { PAGE_KEYS, pageEntries } from '@/content/schema';
import { COLLECTION_REGISTRY, PAGE_FIELDS, PAGE_REGISTRY, SECTION_REGISTRY, type CollectionKey } from '@/content/registry';
import { authorPath, categoryPath, postPath, serviceAreaPath } from '@/content/paths';
import { useDraft, SaveStatus } from './use-draft';
import { DraftPicker, type DraftOption } from './draft-picker';
import { FieldCtx, FieldsEditor } from './fields';
import { MediaPicker } from './media-picker';
import { PublishDialog } from './publish-dialog';
import { getAt, setAt } from './path';
import { BLOG_FIELDS, BLOG_HEADER_FIELDS, BUSINESS_FIELDS, FOOTER_FIELDS, HEADER_FIELDS } from './global-specs';
import { publishDraft } from '@/app/admin/(platform)/sites/versions/actions';
import { cn } from '@/lib/utils';

type Target =
  | { kind: 'page'; page: PageKey; section?: string; settings?: boolean }
  | { kind: 'collection'; collection: CollectionKey; item?: string }
  | { kind: 'global'; key: 'business' | 'header' | 'footer' | 'blog' };

const DEVICES = { desktop: { w: 1440, icon: Monitor, label: 'Desktop' }, tablet: { w: 768, icon: Tablet, label: 'Tablet' }, mobile: { w: 390, icon: Smartphone, label: 'Mobile' } } as const;
type Device = keyof typeof DEVICES;

const COLLECTION_ORDER: CollectionKey[] = ['services', 'serviceAreas', 'localServices', 'testimonials', 'gallery', 'posts', 'categories', 'authors'];

function initialTarget(i: { page?: string; section?: string; collection?: string; item?: string; global?: string }): Target {
  if (i.page === 'business' || i.global === 'business') return { kind: 'global', key: 'business' };
  if (i.global === 'header' || i.global === 'footer' || i.global === 'blog') return { kind: 'global', key: i.global };
  if (i.collection && i.collection in COLLECTION_REGISTRY) return { kind: 'collection', collection: i.collection as CollectionKey, item: i.item };
  if (i.page && (PAGE_KEYS as readonly string[]).includes(i.page)) return { kind: 'page', page: i.page as PageKey, section: i.section };
  return { kind: 'page', page: 'home' };
}

/** Which public path to show in the preview for the current target. */
function previewPath(c: SiteContent, t: Target, lastPage: PageKey): string {
  if (t.kind === 'page') return c.pages[t.page]?.path ?? '/';
  if (t.kind === 'global') return t.key === 'blog' ? c.blog.indexPath : (c.pages[lastPage]?.path ?? '/');
  const item = t.item;
  switch (t.collection) {
    case 'serviceAreas': { const a = c.collections.serviceAreas.find((x) => x.id === item) ?? c.collections.serviceAreas[0]; return a ? serviceAreaPath(a.slug) : c.pages.serviceArea.path; }
    case 'posts': { const p = c.collections.posts.find((x) => x.id === item); return p ? postPath(p.slug) : c.blog.indexPath; }
    case 'localServices': { const l = c.collections.localServices.find((x) => x.id === item) ?? c.collections.localServices[0]; return l ? `/${l.slug}` : c.pages.serviceArea.path; }
    case 'categories': { const x = c.collections.categories.find((i) => i.id === item); return x ? categoryPath(x.slug) : c.blog.indexPath; }
    case 'authors': { const x = c.collections.authors.find((i) => i.id === item); return x ? authorPath(x.id) : c.blog.indexPath; }
    case 'gallery': return c.pages.gallery.path;
    default: return c.pages.home.path;
  }
}

export function ContentEditor({ draft, drafts, content, initial }: { draft: { id: string; name: string; revision: number }; drafts: DraftOption[]; content: SiteContent; initial: { page?: string; section?: string; collection?: string; item?: string; global?: string } }) {
  const router = useRouter();
  const iframe = useRef<HTMLIFrameElement>(null);
  const refreshPreview = useCallback(() => iframe.current?.contentWindow?.postMessage({ type: 'gws:refresh' }, window.location.origin), []);
  const d = useDraft({ id: draft.id, revision: draft.revision, content, onSaved: refreshPreview });
  const [target, setTargetState] = useState<Target>(() => initialTarget(initial));
  const [lastPage, setLastPage] = useState<PageKey>(target.kind === 'page' ? target.page : 'home');
  const setTarget = useCallback((t: Target) => { setTargetState(t); if (t.kind === 'page') setLastPage(t.page); }, []);
  const [device, setDevice] = useState<Device>('desktop');
  const [picker, setPicker] = useState<((img: ImageRef) => void) | null>(null);
  const [publishing, setPublishing] = useState(false);
  const c = d.content;

  // Keep the URL shareable/reload-safe.
  useEffect(() => {
    const p = new URLSearchParams({ version: draft.id });
    if (target.kind === 'page') { p.set('page', target.page); if (target.section) p.set('section', target.section); }
    if (target.kind === 'collection') { p.set('collection', target.collection); if (target.item) p.set('item', target.item); }
    if (target.kind === 'global') p.set('global', target.key);
    window.history.replaceState(null, '', `?${p.toString()}`);
  }, [target, draft.id]);

  // Click-to-edit: the preview reports which section was clicked.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== iframe.current?.contentWindow) return;
      const m = e.data as { type?: string; pageKey?: string; sectionId?: string };
      if (m?.type === 'gws:select-section' && m.sectionId) {
        const pk = (m.pageKey && (PAGE_KEYS as readonly string[]).includes(m.pageKey) ? m.pageKey : lastPage) as PageKey;
        if (c.pages[pk]?.sections.some((s) => s.id === m.sectionId)) setTarget({ kind: 'page', page: pk, section: m.sectionId });
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [c, lastPage, setTarget]);

  const path = previewPath(c, target, lastPage);
  const src = `/admin/preview/${draft.id}${path === '/' ? '' : path}?editor=1`;
  const sectionId = target.kind === 'page' ? target.section : undefined;
  useEffect(() => {
    const t = setTimeout(() => iframe.current?.contentWindow?.postMessage({ type: 'gws:highlight', sectionId: sectionId ?? null }, window.location.origin), 300);
    return () => clearTimeout(t);
  }, [sectionId, src]);

  const ctx = useMemo(() => ({ content: c, pickImage: (cb: (img: ImageRef) => void) => setPicker(() => cb) }), [c]);

  return (
    <FieldCtx value={ctx}>
      <div className="-mx-4 -my-6 flex h-[calc(100dvh-7.5rem)] min-h-[560px] flex-col sm:-mx-6 lg:-mx-8 lg:-my-8 lg:h-[calc(100dvh-8.5rem)]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-y bg-white px-3 py-2">
          <DraftPicker drafts={drafts} current={draft.id} />
          <SaveStatus state={d.state} error={d.error} />
          {d.state === 'conflict' && <Button size="sm" variant="outline" onClick={() => d.reload()}>Reload draft</Button>}
          <div className="mx-auto hidden items-center rounded-lg border p-0.5 md:flex" role="group" aria-label="Preview size">
            {(Object.keys(DEVICES) as Device[]).map((k) => {
              const D = DEVICES[k];
              return (
                <button key={k} type="button" onClick={() => setDevice(k)} aria-pressed={device === k} title={D.label}
                  className={cn('rounded-md px-2 py-1 text-slate-500 hover:text-slate-900', device === k && 'bg-slate-100 text-slate-900')}><D.icon className="size-4" /><span className="sr-only">{D.label}</span></button>
              );
            })}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <a href={src.replace('?editor=1', '')} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-sm text-slate-600 hover:bg-slate-100"><Eye className="size-4" /> Preview <ExternalLink className="size-3" /></a>
            <Button size="sm" onClick={async () => { await d.flush(); setPublishing(true); }} disabled={d.state === 'conflict' || d.state === 'error'}><Rocket /> Publish</Button>
          </div>
        </div>
        {d.error && d.state !== 'saved' && <p role="alert" className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">{d.error}</p>}

        <div className="flex min-h-0 flex-1 flex-col-reverse lg:flex-row">
          {/* Preview */}
          <div className="relative min-h-[50vh] flex-1 overflow-auto bg-slate-100 lg:min-h-0">
            <div className="mx-auto h-full transition-[width]" style={{ width: device === 'desktop' ? '100%' : DEVICES[device].w, maxWidth: '100%' }}>
              <iframe ref={iframe} key={draft.id} src={src} title="Draft preview" className={cn('h-full w-full border-0 bg-white', device !== 'desktop' && 'shadow-lg')} />
            </div>
            <p className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/70 px-3 py-1 text-xs text-white">Draft preview — click a section to edit it</p>
          </div>

          {/* Editing panel */}
          <aside className="flex max-h-[60vh] w-full shrink-0 flex-col border-l bg-white lg:max-h-none lg:w-[400px]" aria-label="Edit content">
            <Navigator c={c} target={target} setTarget={setTarget} />
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <Panel c={c} target={target} setTarget={setTarget} update={d.update} />
            </div>
          </aside>
        </div>
      </div>

      <MediaPicker open={!!picker} onOpenChange={(o) => !o && setPicker(null)} onPick={(img) => { picker?.(img); setPicker(null); }} />
      <PublishDialog open={publishing} onOpenChange={setPublishing} draftName={draft.name} onPublish={async () => {
        await d.flush();
        const r = await publishDraft(draft.id, d.getRevision());
        if (r.ok) { toast.success('Published — the live website is updated'); setPublishing(false); router.push('/admin/sites'); }
        return r;
      }} />
    </FieldCtx>
  );
}

function Navigator({ c, target, setTarget }: { c: SiteContent; target: Target; setTarget: (t: Target) => void }) {
  const value = target.kind === 'page' ? `page:${target.page}` : target.kind === 'collection' ? `collection:${target.collection}` : `global:${target.key}`;
  return (
    <div className="border-b p-3">
      <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="cms-target">Editing</label>
      <select id="cms-target" value={value} className="h-9 w-full rounded-lg border border-input bg-white px-2 text-sm font-medium"
        onChange={(e) => {
          const [k, v] = e.target.value.split(':');
          if (k === 'page') setTarget({ kind: 'page', page: v as PageKey });
          else if (k === 'collection') setTarget({ kind: 'collection', collection: v as CollectionKey });
          else setTarget({ kind: 'global', key: v as 'business' | 'header' | 'footer' | 'blog' });
        }}>
        <optgroup label="Pages">
          {pageEntries(c).map(([k, p]) => <option key={k} value={`page:${k}`}>{PAGE_REGISTRY[k].label || p.title}</option>)}
        </optgroup>
        <optgroup label="Content used across pages">
          {COLLECTION_ORDER.map((k) => <option key={k} value={`collection:${k}`}>{COLLECTION_REGISTRY[k].label}</option>)}
        </optgroup>
        <optgroup label="Site-wide">
          <option value="global:business">Business information</option>
          <option value="global:header">Header & menu</option>
          <option value="global:footer">Footer</option>
          <option value="global:blog">Blog settings</option>
        </optgroup>
      </select>
    </div>
  );
}

type Update = (mutate: (draft: SiteContent) => void) => void;

function Panel({ c, target, setTarget, update }: { c: SiteContent; target: Target; setTarget: (t: Target) => void; update: Update }) {
  if (target.kind === 'page') {
    const page = c.pages[target.page] ?? c.pages.home;
    const back = () => setTarget({ kind: 'page', page: target.page });
    if (target.settings) {
      return (
        <>
          <BackLink onClick={back} label={`${PAGE_REGISTRY[target.page].label} sections`} />
          <h2 className="mb-1 text-base font-semibold">Page settings</h2>
          <p className="mb-4 text-xs text-slate-500">Address: {page.path} (page addresses are fixed to protect search rankings)</p>
          <FieldsEditor fields={PAGE_FIELDS} get={(p) => getAt(page, p)} set={(p, v) => update((d) => setAt(d.pages[target.page]! as unknown as Record<string, unknown>, p, v))} />
        </>
      );
    }
    const idx = page.sections.findIndex((s) => s.id === target.section);
    if (target.section && idx >= 0) {
      const s = page.sections[idx];
      const spec = SECTION_REGISTRY[s.type];
      return (
        <>
          <BackLink onClick={back} label={`${PAGE_REGISTRY[target.page].label} sections`} />
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">{spec.name}</h2>
              <p className="text-xs text-slate-500">{spec.description}</p>
            </div>
            <label className="flex shrink-0 items-center gap-2 text-xs text-slate-600">Shown<Switch checked={!s.hidden} onCheckedChange={(v) => update((d) => { d.pages[target.page]!.sections[idx].hidden = !v; })} /></label>
          </div>
          {spec.fields.length === 0 ? <p className="text-sm text-slate-500">This section has nothing to edit — you can only show or hide it.</p> : (
            <FieldsEditor fields={spec.fields}
              get={(p) => getAt(s.data, p)}
              set={(p, v) => update((d) => setAt(d.pages[target.page]!.sections[idx].data as unknown as Record<string, unknown>, p, v))} />
          )}
        </>
      );
    }
    return (
      <>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">{PAGE_REGISTRY[target.page].label}</h2>
          <Button size="xs" variant="outline" onClick={() => setTarget({ ...target, settings: true, section: undefined })}>Page & SEO settings</Button>
        </div>
        <p className="mb-3 text-xs text-slate-500">Choose a section to edit, or click it in the preview.</p>
        <ul className="space-y-1">
          {page.sections.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2 rounded-md border px-2.5 py-2 hover:bg-slate-50">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setTarget({ kind: 'page', page: target.page, section: s.id })}>
                <span className={cn('block truncate text-sm font-medium', s.hidden && 'text-slate-400 line-through')}>{SECTION_REGISTRY[s.type].name}</span>
                <span className="block truncate text-xs text-slate-500">{sectionSummary(s.data) || `Section ${i + 1}`}</span>
              </button>
              <button type="button" title={s.hidden ? 'Show section' : 'Hide section'} aria-label={s.hidden ? 'Show section' : 'Hide section'} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                onClick={() => update((d) => { d.pages[target.page]!.sections[i].hidden = !s.hidden; })}>{s.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </li>
          ))}
        </ul>
      </>
    );
  }

  if (target.kind === 'global') {
    const conf = {
      business: { title: 'Business information', fields: BUSINESS_FIELDS, root: (x: SiteContent) => x.business as unknown as Record<string, unknown>, note: 'Used on the website, in Google structured data and in email merge fields once published.' },
      header: { title: 'Header & menu', fields: [...HEADER_FIELDS, ...BLOG_HEADER_FIELDS], root: (x: SiteContent) => x.navigation as unknown as Record<string, unknown>, note: 'The blog listing pages use their own compact menu (bottom).' },
      footer: { title: 'Footer', fields: FOOTER_FIELDS, root: (x: SiteContent) => x.navigation as unknown as Record<string, unknown>, note: undefined },
      blog: { title: 'Blog settings', fields: BLOG_FIELDS, root: (x: SiteContent) => x.blog as unknown as Record<string, unknown>, note: 'Write and edit posts under “Blog posts”.' },
    }[target.key];
    return (
      <>
        <h2 className="text-base font-semibold">{conf.title}</h2>
        {conf.note && <p className="mb-4 mt-0.5 text-xs text-slate-500">{conf.note}</p>}
        <FieldsEditor fields={conf.fields} get={(p) => getAt(conf.root(c), p)} set={(p, v) => update((d) => setAt(conf.root(d), p, v))} />
      </>
    );
  }

  return <CollectionPanel c={c} target={target} setTarget={setTarget} update={update} />;
}

function CollectionPanel({ c, target, setTarget, update }: { c: SiteContent; target: Extract<Target, { kind: 'collection' }>; setTarget: (t: Target) => void; update: Update }) {
  const spec = COLLECTION_REGISTRY[target.collection];
  const items = c.collections[target.collection] as unknown as Record<string, unknown>[];
  const idx = items.findIndex((i) => i.id === target.item);
  const list = (x: SiteContent) => x.collections[target.collection] as unknown as Record<string, unknown>[];
  const title = (it: Record<string, unknown>) => String(getAt(it, spec.titleField) || it.id);

  if (target.item && idx >= 0) {
    const item = items[idx];
    return (
      <>
        <BackLink onClick={() => setTarget({ kind: 'collection', collection: target.collection })} label={spec.label} />
        <div className="mb-4 flex items-start justify-between gap-2">
          <h2 className="min-w-0 text-base font-semibold">{title(item)}</h2>
          <Button size="xs" variant="ghost" onClick={() => {
            if (!confirm(`Delete this ${spec.itemLabel.toLowerCase()} from the draft? Sections that show it will skip it. You can undo by not publishing this draft.`)) return;
            update((d) => { list(d).splice(idx, 1); });
            setTarget({ kind: 'collection', collection: target.collection });
          }}><Trash2 /> Delete</Button>
        </div>
        <FieldsEditor fields={spec.fields} get={(p) => getAt(item, p)} set={(p, v) => update((d) => setAt(list(d)[idx], p, v))} />
      </>
    );
  }

  const move = (i: number, dir: number) => update((d) => { const l = list(d); [l[i], l[i + dir]] = [l[i + dir], l[i]]; });
  return (
    <>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-base font-semibold">{spec.label}</h2>
        <Button size="xs" onClick={() => {
          const created = newCollectionItem(target.collection, c);
          if (!created) return;
          update((d) => { list(d).push(created); });
          setTarget({ kind: 'collection', collection: target.collection, item: String(created.id) });
        }}><Plus /> Add {spec.itemLabel.toLowerCase()}</Button>
      </div>
      <p className="mb-3 text-xs text-slate-500">{collectionHelp(target.collection)}</p>
      <ul className="space-y-1">
        {items.map((it, i) => (
          <li key={String(it.id)} className="flex items-center gap-1 rounded-md border px-2 py-1.5 hover:bg-slate-50">
            {target.collection === 'gallery' && getAt(it, 'image.src') ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={String(getAt(it, 'image.src'))} alt="" className="size-9 shrink-0 rounded object-cover" />
            ) : null}
            <button type="button" className="min-w-0 flex-1 truncate text-left text-sm" onClick={() => setTarget({ kind: 'collection', collection: target.collection, item: String(it.id) })}>
              {title(it)}{it.published === false && <span className="ml-1 text-xs text-slate-400">(unpublished)</span>}
            </button>
            <Button size="icon-xs" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
            <Button size="icon-xs" variant="ghost" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
          </li>
        ))}
      </ul>
    </>
  );
}

function collectionHelp(k: CollectionKey) {
  return {
    services: 'Services appear in the footer and wherever sections list them.',
    serviceAreas: 'Each city gets its own page (/pressure-washing-<city>-ms) and appears in the service area lists.',
    localServices: 'Pages for one service in one city (e.g. /gutter-cleaning-tupelo-ms). Photos, process and pricing come from the service’s own page; write local details here. Add these only for towns where you get enough work to say something specific.',
    testimonials: 'Reviews are chosen per section (e.g. Home › Testimonials).',
    gallery: 'Before & after photos shown on Our Work.',
    posts: 'Blog articles. New posts appear on the blog pages automatically.',
    categories: 'Blog categories.',
    authors: 'Blog authors.',
  }[k];
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`;

/** New collection items start as copies of a sensible template so they’re valid immediately. */
function newCollectionItem(k: CollectionKey, c: SiteContent): Record<string, unknown> | null {
  const placeholderImage = c.business.logo;
  switch (k) {
    case 'services': return { id: uid('service'), name: 'New service' };
    case 'testimonials': return { id: uid('review'), author: 'Customer name', quote: 'Review text', rating: 5, large: false };
    case 'gallery': return { id: uid('photo'), image: { ...placeholderImage, alt: 'New project photo' } };
    case 'categories': { const name = 'New category'; return { id: uid('cat'), slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 5)}`, name, seo: { title: name, description: '', noindex: false } }; }
    case 'authors': return { id: uid('author'), name: 'New author', seo: { title: 'New author', description: '', noindex: false } };
    case 'serviceAreas': {
      const name = window.prompt('City name (e.g. Booneville)');
      if (!name?.trim()) return null;
      const slug = slugify(name);
      if (c.collections.serviceAreas.some((a) => a.slug === slug)) { window.alert('That city already exists.'); return null; }
      const base = structuredClone(c.collections.serviceAreas[0]) as unknown as Record<string, unknown>;
      // Start from an existing city page so the layout is complete; the copy is clearly marked for editing.
      return {
        ...base, id: uid('area'), slug, name: name.trim(), published: false,
        hero: { ...(base.hero as object), heading: `Pressure Washing in ${name.trim()}, MS` },
        seo: { title: `Pressure Washing in ${name.trim()}, MS | Garrett-Webb Solutions`, description: '', noindex: false },
      };
    }
    case 'localServices': {
      const base = c.collections.localServices[0];
      if (!base) { window.alert('Add service pages first.'); return null; }
      const city = window.prompt('City name (must already be a service area, e.g. Saltillo)');
      if (!city?.trim()) return null;
      const area = c.collections.serviceAreas.find((a) => a.name.toLowerCase() === city.trim().toLowerCase());
      if (!area) { window.alert('Add that city under Service Areas first.'); return null; }
      const page = c.pages[base.serviceKey];
      const slug = `${(page?.path ?? '/service').slice(1)}-${area.slug}-ms`;
      if (c.collections.localServices.some((l) => l.slug === slug)) { window.alert('That page already exists. Change the service after creating it.'); return null; }
      const label = `${page?.title ?? 'Service'} in ${area.name}, ${area.state}`;
      return {
        ...structuredClone(base), id: uid('local'), slug, areaId: area.id, published: false, heading: label,
        introHtml: `<p>Write what makes ${area.name} different here.</p>`, localHtml: '', faq: [],
        seo: { title: `${label} | Garrett-Webb Solutions`, description: '', noindex: false },
      };
    }
    case 'posts': {
      const title = window.prompt('Post title');
      if (!title?.trim()) return null;
      const slug = slugify(title);
      if (c.collections.posts.some((p) => p.slug === slug)) { window.alert('A post with that title already exists.'); return null; }
      const today = new Date().toISOString().slice(0, 10);
      return {
        id: uid('post'), slug, title: title.trim(), excerpt: '', coverImage: { ...placeholderImage, alt: title.trim() }, date: today,
        authorId: c.collections.authors[0]?.id ?? '', categoryId: c.collections.categories[0]?.id ?? '', tags: [], body: '<p>Write your article here.</p>',
        seo: { title: title.trim(), description: '', noindex: false }, published: false,
      };
    }
  }
}

function sectionSummary(data: unknown): string {
  const d = data as Record<string, unknown>;
  for (const k of ['heading', 'cardHeading', 'title']) if (typeof d?.[k] === 'string' && d[k]) return String(d[k]).replace(/<[^>]+>/g, '');
  return '';
}

function BackLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="mb-3 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"><ArrowLeft className="size-3.5" /> {label}</button>
  );
}
