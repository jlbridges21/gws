'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Copy, FileVideo, ImageIcon, Search, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { EmptyState } from '@/components/admin/page-header';
import { cn } from '@/lib/utils';
import { deleteMedia, getMediaUsage, updateMedia, uploadMedia, type MediaItem, type MediaUsage } from './actions';

const fmtSize = (b: number | null) => (b == null ? '' : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function MediaThumb({ item, className }: { item: Pick<MediaItem, 'url' | 'mimeType' | 'altText' | 'title'>; className?: string }) {
  if (item.mimeType.startsWith('video/')) return <div className={cn('flex items-center justify-center bg-slate-100 text-slate-400', className)}><FileVideo className="size-8" /></div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={item.url} alt={item.altText || item.title} loading="lazy" className={cn('bg-[conic-gradient(#f1f5f9_25%,#fff_0_50%,#f1f5f9_0_75%,#fff_0)] bg-[length:16px_16px] object-contain', className)} />;
}

export function MediaLibrary({ items, total, page, pageSize, query, type }: { items: MediaItem[]; total: number; page: number; pageSize: number; query: string; type: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, startUpload] = useTransition();
  const [drag, setDrag] = useState(false);
  const [q, setQ] = useState(query);
  const [selected, setSelected] = useState<MediaItem | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      if (q === query) return;
      const p = new URLSearchParams(params.toString());
      if (q) p.set('q', q); else p.delete('q');
      p.delete('page');
      router.replace(`?${p.toString()}`);
    }, 300);
    return () => clearTimeout(t);
  }, [q, query, params, router]);

  const upload = (files: FileList | File[]) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    startUpload(async () => {
      const r = await uploadMedia(fd);
      if (r.ok) toast.success(r.message ?? 'Uploaded'); else toast.error(r.error);
      router.refresh();
    });
  };
  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v); else p.delete(k);
    if (k !== 'page') p.delete('page');
    router.push(`?${p.toString()}`);
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}
      className={cn('space-y-4 rounded-lg', drag && 'outline-2 outline-dashed outline-offset-4 outline-[#8cbce0]')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search media" className="pl-8" aria-label="Search media" />
        </div>
        <select aria-label="Filter" value={type} onChange={(e) => setParam('type', e.target.value === 'all' ? null : e.target.value)} className="h-8 rounded-lg border border-input bg-white px-2 text-sm">
          <option value="all">All files</option>
          <option value="uploads">Uploaded</option>
          <option value="original">Original website</option>
        </select>
        <div className="ml-auto">
          <input ref={fileRef} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml,video/mp4,video/webm" onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ''; }} />
          <Button onClick={() => fileRef.current?.click()} disabled={uploading}><Upload /> {uploading ? 'Uploading…' : 'Upload'}</Button>
        </div>
      </div>
      <p className="text-xs text-slate-500">Drag files anywhere here to upload. Photos up to 15 MB (JPG, PNG, WebP, GIF, AVIF, SVG) and MP4/WebM videos. Large photos are resized automatically.</p>

      {items.length === 0 ? (
        <EmptyState icon={ImageIcon} title={query ? 'No files match your search' : 'No media yet'} description={query ? undefined : 'Upload photos to use them on the website.'} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {items.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setSelected(m)} className="group block w-full overflow-hidden rounded-lg border bg-white text-left hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-[#203056]">
                <MediaThumb item={m} className="aspect-[4/3] w-full" />
                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-medium text-slate-800">{m.title}</p>
                  <p className="truncate text-[11px] text-slate-400">{m.width && m.height ? `${m.width}×${m.height} · ` : ''}{fmtSize(m.sizeBytes)}{!m.altText && m.mimeType.startsWith('image') ? ' · no alt text' : ''}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {total > pageSize && (
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>{page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setParam('page', String(page - 1))}>Previous</Button>
            <Button variant="outline" size="sm" disabled={(page + 1) * pageSize >= total} onClick={() => setParam('page', String(page + 1))}>Next</Button>
          </div>
        </div>
      )}
      <MediaDetail item={selected} onClose={() => setSelected(null)} onChanged={() => router.refresh()} />
    </div>
  );
}

function MediaDetail({ item, onClose, onChanged }: { item: MediaItem | null; onClose: () => void; onChanged: () => void }) {
  return (
    <Sheet open={!!item} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {item && <MediaDetailBody key={item.id} item={item} onClose={onClose} onChanged={onChanged} />}
      </SheetContent>
    </Sheet>
  );
}

function MediaDetailBody({ item, onClose, onChanged }: { item: MediaItem; onClose: () => void; onChanged: () => void }) {
  const [title, setTitle] = useState(item.title);
  const [alt, setAlt] = useState(item.altText);
  const [usage, setUsage] = useState<MediaUsage | null>(null);
  const [busy, start] = useTransition();
  useEffect(() => {
    let live = true;
    getMediaUsage(item.id).then((r) => { if (live && r.ok && r.data) setUsage(r.data); });
    return () => { live = false; };
  }, [item.id]);
  const inUse = usage && (usage.live || usage.drafts.length > 0 || usage.snapshots > 0 || usage.emails > 0);
  const absoluteUrl = item.url.startsWith('/') ? `${typeof window !== 'undefined' ? window.location.origin : ''}${item.url}` : item.url;
  return (
          <>
            <SheetHeader>
              <SheetTitle className="truncate">{item.title}</SheetTitle>
              <SheetDescription>{item.mimeType}{item.width ? ` · ${item.width}×${item.height}` : ''} · {fmtSize(item.sizeBytes)} · {item.source === 'bundled' ? 'Original website' : 'Uploaded'}</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 px-4 pb-6">
              <MediaThumb item={item} className="max-h-72 w-full rounded-md border" />
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await updateMedia(item.id, { title, altText: alt }); if (r.ok) { toast.success('Saved'); onChanged(); } else toast.error(r.error); }); }}>
                <div className="space-y-1.5"><Label htmlFor="m-title">Name</Label><Input id="m-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-alt">Default alt text</Label>
                  <Textarea id="m-alt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} rows={3} placeholder="Describe the photo for people using screen readers and for Google" />
                  <p className="text-xs text-slate-500">Used when the photo is added to a page. Each section can still override it.</p>
                </div>
                <Button type="submit" size="sm" disabled={busy}>Save</Button>
              </form>
              <div className="space-y-1.5">
                <Label>File address</Label>
                <div className="flex gap-2"><Input readOnly value={absoluteUrl} className="text-xs" /><Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(absoluteUrl); toast.success('Copied'); }}><Copy /></Button></div>
              </div>
              <div className="rounded-md border bg-slate-50 p-3 text-sm">
                <p className="font-medium">Where it’s used</p>
                {!usage ? <p className="text-slate-500">Checking…</p> : !inUse ? <p className="text-slate-500">Not used anywhere.</p> : (
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-600">
                    {usage.live && <li>The live website</li>}
                    {usage.drafts.map((d) => <li key={d.id}>Draft “{d.name}”</li>)}
                    {usage.snapshots > 0 && <li>{usage.snapshots} published version{usage.snapshots === 1 ? '' : 's'} (kept for restoring)</li>}
                    {usage.emails > 0 && <li>{usage.emails} email{usage.emails === 1 ? '' : 's'} or email template{usage.emails === 1 ? '' : 's'}</li>}
                  </ul>
                )}
              </div>
              {item.source === 'upload' && (
                <Button variant="destructive" size="sm" disabled={busy || !usage || !!inUse} title={inUse ? 'Files in use can’t be deleted' : undefined}
                  onClick={() => { if (!confirm('Delete this file permanently?')) return; start(async () => { const r = await deleteMedia(item.id); if (r.ok) { toast.success('Deleted'); onClose(); onChanged(); } else toast.error(r.error); }); }}>
                  <Trash2 /> Delete file
                </Button>
              )}
              {inUse && <p className="text-xs text-slate-500">Files used by the website, a saved version, or a sent email can’t be deleted, so restoring an old version or viewing an old email always shows the right photo.</p>}
            </div>
          </>
  );
}
