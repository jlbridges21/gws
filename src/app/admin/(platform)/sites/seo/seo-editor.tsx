'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, ExternalLink, ImageIcon, Rocket, X } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { ImageRef, Seo, SiteContent } from '@/content/schema';
import { authorPath, categoryPath, serviceAreaPath, postPath } from '@/content/paths';
import { useDraft, SaveStatus } from '@/components/cms/use-draft';
import { DraftPicker, type DraftOption } from '@/components/cms/draft-picker';
import { MediaPicker } from '@/components/cms/media-picker';
import { PublishDialog } from '@/components/cms/publish-dialog';
import { publishDraft } from '../versions/actions';
import { cn } from '@/lib/utils';

type Entry = { key: string; group: string; label: string; path: string; get: (c: SiteContent) => Seo; set: (c: SiteContent, s: Seo) => void };

function entries(c: SiteContent): Entry[] {
  const out: Entry[] = [];
  for (const [k, p] of Object.entries(c.pages) as [keyof SiteContent['pages'], SiteContent['pages'][keyof SiteContent['pages']]][]) {
    out.push({ key: `page:${k}`, group: 'Pages', label: p.title, path: p.path, get: (x) => x.pages[k].seo, set: (x, s) => { x.pages[k].seo = s; } });
  }
  c.collections.serviceAreas.forEach((a) => out.push({ key: `area:${a.id}`, group: 'Service areas', label: `${a.name}, ${a.state}`, path: serviceAreaPath(a.slug), get: (x) => x.collections.serviceAreas.find((i) => i.id === a.id)!.seo, set: (x, s) => { x.collections.serviceAreas.find((i) => i.id === a.id)!.seo = s; } }));
  out.push({ key: 'blog:index', group: 'Blog', label: 'Blog home', path: c.blog.indexPath, get: (x) => x.blog.seo, set: (x, s) => { x.blog.seo = s; } });
  out.push({ key: 'blog:tags', group: 'Blog', label: 'Tag pages (all)', path: '/blog/tag/…', get: (x) => x.blog.tagSeo, set: (x, s) => { x.blog.tagSeo = s; } });
  c.collections.categories.forEach((cat) => out.push({ key: `cat:${cat.id}`, group: 'Blog', label: `Category: ${cat.name}`, path: categoryPath(cat.slug), get: (x) => x.collections.categories.find((i) => i.id === cat.id)!.seo, set: (x, s) => { x.collections.categories.find((i) => i.id === cat.id)!.seo = s; } }));
  c.collections.authors.forEach((a) => out.push({ key: `author:${a.id}`, group: 'Blog', label: `Author: ${a.name}`, path: authorPath(a.id), get: (x) => x.collections.authors.find((i) => i.id === a.id)!.seo, set: (x, s) => { x.collections.authors.find((i) => i.id === a.id)!.seo = s; } }));
  c.collections.posts.forEach((p) => out.push({ key: `post:${p.id}`, group: 'Articles', label: p.title, path: postPath(p.slug), get: (x) => x.collections.posts.find((i) => i.id === p.id)!.seo, set: (x, s) => { x.collections.posts.find((i) => i.id === p.id)!.seo = s; } }));
  return out;
}

function Counter({ n, lo, hi }: { n: number; lo: number; hi: number }) {
  const tone = n === 0 ? 'text-slate-400' : n < lo ? 'text-amber-600' : n > hi ? 'text-amber-600' : 'text-emerald-600';
  const hint = n === 0 ? '' : n < lo ? ' · a little short' : n > hi ? ' · may be cut off in Google' : ' · good length';
  return <span className={cn('text-xs', tone)}>{n} characters{hint}</span>;
}

export function SeoEditor({ draft, drafts, content, siteUrl, initialEntry }: { draft: { id: string; name: string; revision: number }; drafts: DraftOption[]; content: SiteContent; siteUrl: string; initialEntry?: string }) {
  const router = useRouter();
  const d = useDraft({ id: draft.id, revision: draft.revision, content });
  const list = useMemo(() => entries(d.content), [d.content]);
  const [sel, setSel] = useState(initialEntry && list.some((e) => e.key === initialEntry) ? initialEntry : 'site');
  const [picker, setPicker] = useState<null | 'entry' | 'default'>(null);
  const [confirmNoindex, setConfirmNoindex] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const entry = list.find((e) => e.key === sel) ?? null;
  const seo = entry?.get(d.content);
  const setSeo = (patch: Partial<Seo>) => entry && d.update((c) => entry.set(c, { ...entry.get(c), ...patch }));
  const groups = [...new Set(list.map((e) => e.group))];
  const host = siteUrl.replace(/^https?:\/\//, '');
  const robots = d.content.seo.robots;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white px-4 py-2.5">
        <DraftPicker drafts={drafts} current={draft.id} />
        <SaveStatus state={d.state} error={d.error} />
        {d.state === 'conflict' && <Button size="sm" variant="outline" onClick={() => d.reload()}>Reload draft</Button>}
        <div className="ml-auto flex items-center gap-2">
          <Link href="/admin/sites/seo/redirects" className={buttonVariants({ variant: 'ghost', size: 'sm' })}><ArrowRightLeft /> Redirects</Link>
          <Button size="sm" onClick={async () => { await d.flush(); setPublishing(true); }} disabled={d.state === 'conflict'}><Rocket /> Publish</Button>
        </div>
      </div>
      {d.error && d.state !== 'saved' && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{d.error}</p>}

      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <nav aria-label="Pages" className="max-h-[70vh] overflow-y-auto rounded-lg border bg-white p-2">
          <button onClick={() => setSel('site')} className={cn('w-full rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-slate-50', sel === 'site' && 'bg-slate-100 font-medium')}>Whole website</button>
          {groups.map((g) => (
            <div key={g} className="mt-2">
              <p className="px-2.5 py-1 text-xs font-medium tracking-wide text-slate-400 uppercase">{g}</p>
              {list.filter((e) => e.group === g).map((e) => (
                <button key={e.key} onClick={() => setSel(e.key)} className={cn('flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-slate-50', sel === e.key && 'bg-slate-100 font-medium')}>
                  <span className="min-w-0 flex-1 truncate">{e.label}</span>
                  {e.get(d.content).noindex && <span className="rounded bg-amber-50 px-1 text-[10px] text-amber-700">hidden</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        {sel === 'site' || !entry || !seo ? (
          <section className="space-y-6 rounded-lg border bg-white p-5">
            <div>
              <h2 className="text-base font-semibold">Search engines</h2>
              <p className="text-sm text-slate-500">Applies to the whole website after you publish this draft.</p>
            </div>
            {!robots.indexingEnabled && (
              <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> Search engines are being asked not to show this website. Only use this temporarily.</p>
            )}
            <label className="flex items-start justify-between gap-4">
              <span><span className="block text-sm font-medium">Allow search engines to show this website</span><span className="block text-xs text-slate-500">Turning this off removes the website from Google over time.</span></span>
              <Switch checked={robots.indexingEnabled} onCheckedChange={(v) => (v ? d.update((c) => { c.seo.robots.indexingEnabled = true; }) : setConfirmNoindex(true))} />
            </label>
            <label className="flex items-start justify-between gap-4">
              <span><span className="block text-sm font-medium">Publish a sitemap</span><span className="block text-xs text-slate-500">Helps Google find every page: {siteUrl}/sitemap.xml</span></span>
              <Switch checked={d.content.seo.sitemapEnabled} onCheckedChange={(v) => d.update((c) => { c.seo.sitemapEnabled = v; })} />
            </label>
            <div className="space-y-1.5">
              <Label htmlFor="site-name">Website name</Label>
              <Input id="site-name" value={d.content.seo.siteName} onChange={(e) => d.update((c) => { c.seo.siteName = e.target.value; })} />
            </div>
            <div className="space-y-1.5">
              <Label>Default sharing image</Label>
              <ImageChoice image={d.content.seo.defaultOgImage} onPick={() => setPicker('default')} onClear={() => d.update((c) => { c.seo.defaultOgImage = undefined; })} />
              <p className="text-xs text-slate-500">Shown when a page is shared on Facebook, texts, etc. and the page has no image of its own.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="disallow">Paths to keep out of search (advanced)</Label>
              <Textarea id="disallow" rows={3} placeholder="/some-private-page" value={robots.extraDisallow.join('\n')}
                onChange={(e) => d.update((c) => { c.seo.robots.extraDisallow = e.target.value.split('\n').map((s) => s.trim()).filter((s) => s.startsWith('/')).slice(0, 50); })} />
              <p className="text-xs text-slate-500">One per line. The platform and private pages are always excluded automatically.</p>
            </div>
            <div className="border-t pt-4 text-sm">
              <Link href="/admin/settings/integrations" className="inline-flex items-center gap-1 text-[#203056] hover:underline">Google Analytics & Search Console settings <ExternalLink className="size-3.5" /></Link>
            </div>
          </section>
        ) : (
          <section className="space-y-6 rounded-lg border bg-white p-5">
            <div>
              <p className="text-xs text-slate-500">{entry.group}</p>
              <h2 className="text-base font-semibold">{entry.label}</h2>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between"><Label htmlFor="seo-title">Title in search results</Label><Counter n={seo.title.length} lo={30} hi={60} /></div>
              <Input id="seo-title" value={seo.title} onChange={(e) => setSeo({ title: e.target.value })} maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between"><Label htmlFor="seo-desc">Description</Label><Counter n={seo.description.length} lo={70} hi={160} /></div>
              <Textarea id="seo-desc" rows={3} value={seo.description} onChange={(e) => setSeo({ description: e.target.value })} maxLength={500} />
              <p className="text-xs text-slate-500">Length is a guideline only — Google decides what to show and it doesn’t guarantee rankings.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Sharing image</Label>
              <ImageChoice image={seo.ogImage} onPick={() => setPicker('entry')} onClear={() => setSeo({ ogImage: undefined })} />
            </div>
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">Advanced</summary>
              <div className="mt-3 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="seo-canon">Preferred address (canonical)</Label>
                  <Input id="seo-canon" placeholder={`${siteUrl}${entry.path === '/' ? '' : entry.path}`} value={seo.canonical ?? ''} onChange={(e) => setSeo({ canonical: e.target.value.trim() || undefined })} />
                  <p className="text-xs text-slate-500">Leave blank to use this page’s own address (recommended).</p>
                </div>
                <label className="flex items-start justify-between gap-4">
                  <span><span className="block text-sm font-medium">Hide this page from search engines</span><span className="block text-xs text-slate-500">Adds “noindex” and removes it from the sitemap.</span></span>
                  <Switch checked={seo.noindex} onCheckedChange={(v) => setSeo({ noindex: v })} />
                </label>
              </div>
            </details>

            <div className="grid gap-4 xl:grid-cols-2">
              <div className="rounded-lg border p-4">
                <p className="mb-2 text-xs font-medium text-slate-400 uppercase">Google preview</p>
                <p className="truncate text-xs text-slate-600">{host}{entry.path === '/' ? '' : ` › ${entry.path.slice(1).replaceAll('/', ' › ')}`}</p>
                <p className="mt-0.5 line-clamp-1 text-lg leading-snug text-[#1a0dab]">{seo.title || entry.label}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{seo.description || 'Google will pick text from the page.'}</p>
              </div>
              <div className="overflow-hidden rounded-lg border">
                <p className="px-4 pt-3 text-xs font-medium text-slate-400 uppercase">Sharing preview</p>
                {(seo.ogImage ?? d.content.seo.defaultOgImage) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={(seo.ogImage ?? d.content.seo.defaultOgImage)!.src} alt="" className="mt-2 aspect-[1.91/1] w-full bg-slate-100 object-cover" />
                ) : <div className="mt-2 flex aspect-[1.91/1] items-center justify-center bg-slate-100 text-xs text-slate-400">No image</div>}
                <div className="bg-slate-50 px-4 py-2.5">
                  <p className="text-xs text-slate-500 uppercase">{host}</p>
                  <p className="line-clamp-1 text-sm font-semibold">{seo.title || entry.label}</p>
                  <p className="line-clamp-1 text-xs text-slate-500">{seo.description}</p>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      <MediaPicker open={picker !== null} onOpenChange={(o) => !o && setPicker(null)} onPick={(img: ImageRef) => {
        if (picker === 'default') d.update((c) => { c.seo.defaultOgImage = img; });
        else setSeo({ ogImage: img });
      }} />

      <Dialog open={confirmNoindex} onOpenChange={setConfirmNoindex}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hide the whole website from search engines?</DialogTitle>
            <DialogDescription>After you publish, Google and other search engines will be told not to show any page of garrettwebbsolutions.com. You’ll lose search traffic until it’s turned back on and Google revisits the site — which can take weeks.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmNoindex(false)}>Keep visible</Button>
            <Button variant="destructive" onClick={() => { d.update((c) => { c.seo.robots.indexingEnabled = false; }); setConfirmNoindex(false); }}>Hide from search engines</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PublishDialog open={publishing} onOpenChange={setPublishing} draftName={draft.name} onPublish={async () => {
        await d.flush();
        const r = await publishDraft(draft.id, d.getRevision());
        if (r.ok) { toast.success('Published'); setPublishing(false); router.push('/admin/sites/versions'); }
        return r;
      }} />
    </div>
  );
}

function ImageChoice({ image, onPick, onClear }: { image?: ImageRef; onPick: () => void; onClear: () => void }) {
  return image ? (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.src} alt="" className="h-16 w-28 rounded border bg-slate-50 object-cover" />
      <Button size="sm" variant="outline" onClick={onPick}>Replace</Button>
      <Button size="sm" variant="ghost" onClick={onClear}><X /> Remove</Button>
    </div>
  ) : (
    <Button size="sm" variant="outline" onClick={onPick}><ImageIcon /> Choose image</Button>
  );
}
