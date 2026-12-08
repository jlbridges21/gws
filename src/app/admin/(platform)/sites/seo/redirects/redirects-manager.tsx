'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { EmptyState } from '@/components/admin/page-header';
import { deleteRedirect, saveRedirect } from './actions';

type Row = { id: string; source_path: string; destination: string; permanent: boolean; enabled: boolean };
type Draft = { id?: string; source: string; destination: string; permanent: boolean; enabled: boolean };

export function RedirectsManager({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const save = () => edit && start(async () => {
    const r = await saveRedirect(edit);
    if (!r.ok) return setError(r.error);
    toast.success(r.message ?? 'Saved'); setEdit(null); router.refresh();
  });
  return (
    <>
      <div className="flex justify-end"><Button onClick={() => { setError(null); setEdit({ source: '', destination: '', permanent: true, enabled: true }); }}><Plus /> Add redirect</Button></div>
      {rows.length === 0 ? <EmptyState title="No redirects" description="All existing website addresses are preserved, so none are needed right now." /> : (
        <ul className="divide-y rounded-lg border bg-white">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <code className="rounded bg-slate-100 px-1.5 py-0.5">{r.source_path}</code>
              <ArrowRight className="size-4 text-slate-400" />
              <code className="min-w-0 truncate rounded bg-slate-100 px-1.5 py-0.5">{r.destination}</code>
              <span className="text-xs text-slate-500">{r.permanent ? 'Permanent (301)' : 'Temporary (302)'}{!r.enabled && ' · Off'}</span>
              <span className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => { setError(null); setEdit({ id: r.id, source: r.source_path, destination: r.destination, permanent: r.permanent, enabled: r.enabled }); }}><Pencil /> Edit</Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm(`Remove the redirect for ${r.source_path}?`)) start(async () => { const x = await deleteRedirect(r.id); if (x.ok) toast.success('Removed'); else toast.error(x.error); router.refresh(); }); }}><Trash2 /></Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.id ? 'Edit redirect' : 'Add redirect'}</DialogTitle>
            <DialogDescription>Use permanent for pages that moved for good — Google transfers rankings to the new address.</DialogDescription>
          </DialogHeader>
          {edit && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
              <div className="space-y-1.5"><Label htmlFor="r-src">Old address</Label><Input id="r-src" placeholder="/old-page" value={edit.source} onChange={(e) => setEdit({ ...edit, source: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="r-dst">Send visitors to</Label><Input id="r-dst" placeholder="/new-page or https://…" value={edit.destination} onChange={(e) => setEdit({ ...edit, destination: e.target.value })} /></div>
              <label className="flex items-center justify-between gap-3 text-sm"><span>Permanent redirect (301)</span><Switch checked={edit.permanent} onCheckedChange={(v) => setEdit({ ...edit, permanent: v })} /></label>
              <label className="flex items-center justify-between gap-3 text-sm"><span>Turned on</span><Switch checked={edit.enabled} onCheckedChange={(v) => setEdit({ ...edit, enabled: v })} /></label>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <DialogFooter><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save redirect'}</Button></DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
