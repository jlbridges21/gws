'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { ImageIcon, Search, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { searchMedia, uploadMedia, type MediaItem } from '@/app/admin/(platform)/sites/media/actions';
import type { ImageRef } from '@/content/schema';
import { cn } from '@/lib/utils';

/** Choose an existing image from the media library (or upload one) and return an ImageRef. */
export function MediaPicker({ open, onOpenChange, onPick, accept = 'image' }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (img: ImageRef) => void; accept?: 'image' | 'any' }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    let cancel = false;
    const t = setTimeout(async () => {
      setLoading(true);
      const r = await searchMedia(q);
      if (!cancel) { setItems(r.ok ? (r.data?.items ?? []) : []); setLoading(false); }
    }, 200);
    return () => { cancel = true; clearTimeout(t); };
  }, [q, open]);

  const pick = (m: MediaItem) => {
    onPick({ src: m.url, alt: m.altText, width: m.width ?? undefined, height: m.height ?? undefined, mediaId: m.id });
    onOpenChange(false);
  };
  const visible = accept === 'image' ? items.filter((m) => m.mimeType.startsWith('image/')) : items;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Choose a photo</DialogTitle>
          <DialogDescription>Pick from the media library or upload a new one.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="pl-8" aria-label="Search media" />
          </div>
          <input ref={fileRef} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml" onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const fd = new FormData();
            fd.append('files', f);
            startUpload(async () => {
              const r = await uploadMedia(fd);
              if (!r.ok || !r.data?.[0]) return void toast.error(r.ok ? 'Upload failed' : r.error);
              toast.success('Uploaded');
              pick(r.data[0]);
            });
          }} />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}><Upload /> {uploading ? 'Uploading…' : 'Upload'}</Button>
        </div>
        <div className="max-h-[60vh] min-h-48 overflow-y-auto">
          {loading && !items.length ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-sm text-slate-500"><ImageIcon className="mb-2 size-8 text-slate-300" />No photos found.</div>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {visible.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => pick(m)} className={cn('block w-full overflow-hidden rounded-md border text-left hover:ring-2 hover:ring-[#8cbce0] focus-visible:ring-2 focus-visible:ring-[#203056] focus-visible:outline-none')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={m.altText || m.title} loading="lazy" className="aspect-[4/3] w-full bg-slate-50 object-cover" />
                    <span className="block truncate px-2 py-1 text-xs text-slate-600">{m.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
