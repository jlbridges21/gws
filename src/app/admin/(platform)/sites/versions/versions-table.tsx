'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, Copy, Eye, MoreHorizontal, Pencil, Plus, RotateCcw, Rocket, Trash2, Type } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { VersionBadge } from '@/components/cms/version-badge';
import { EmptyState } from '@/components/admin/page-header';
import type { VersionRow } from '@/lib/cms/versions';
import { archiveDraft, createDraft, deleteDraft, publishDraft, renameDraft, restoreVersion } from './actions';
import { PublishDialog } from '@/components/cms/publish-dialog';

type Row = VersionRow & { createdLabel: string; updatedLabel: string; publishedLabel: string | null };

type Pending =
  | { kind: 'create'; sourceId?: string; sourceName?: string }
  | { kind: 'rename'; row: Row }
  | { kind: 'restore'; row: Row }
  | { kind: 'delete'; row: Row }
  | { kind: 'publish'; row: Row }
  | null;

export function VersionsTable({ rows, hasLive, showArchived, archivedCount }: { rows: Row[]; hasLive: boolean; showArchived: boolean; archivedCount: number }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Pending>(null);
  const [name, setName] = useState('');
  const [busy, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error ?? 'Something went wrong');
      toast.success(r.message ?? 'Done');
      setDialog(null);
      after?.();
      router.refresh();
    });

  const openCreate = (sourceId?: string, sourceName?: string) => {
    setName(sourceName ? `Copy of ${sourceName}` : 'New draft');
    setDialog({ kind: 'create', sourceId, sourceName });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-slate-500">
          Drafts are private copies of the website. Edit and preview them freely — the live website only changes when you publish.
          Restoring an older version brings back its website content only; contacts, opportunities and emails are never affected.
        </p>
        <Button onClick={() => openCreate()}><Plus /> Create draft</Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No website versions yet" description="Import the original website from the Sites overview to get started." />
      ) : (
        <div className="overflow-hidden rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead className="border-b bg-slate-50/70 text-left text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Version</th>
                <th className="hidden px-4 py-2.5 md:table-cell">Created</th>
                <th className="hidden px-4 py-2.5 lg:table-cell">Last edited</th>
                <th className="hidden px-4 py-2.5 md:table-cell">Published</th>
                <th className="w-px px-4 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className={r.status === 'live' ? 'bg-emerald-50/30' : undefined}>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900">{r.name}</span>
                      {r.versionNumber && <span className="text-xs text-slate-400">v{r.versionNumber}</span>}
                      <VersionBadge status={r.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 md:hidden">Edited {r.updatedLabel}</p>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.createdLabel}<div className="text-xs text-slate-400">{r.createdBy}</div></td>
                  <td className="hidden px-4 py-3 text-slate-600 lg:table-cell">{r.kind === 'draft' ? <>{r.updatedLabel}<div className="text-xs text-slate-400">{r.updatedBy ?? '—'}</div></> : '—'}</td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{r.publishedLabel ? <>{r.publishedLabel}<div className="text-xs text-slate-400">{r.publishedBy ?? 'System'}</div></> : '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {r.status === 'draft' && (
                        <>
                          <Button size="sm" variant="outline" render={<Link href={`/admin/sites/content?version=${r.id}`} />}><Pencil /> Edit</Button>
                          <Button size="sm" onClick={() => setDialog({ kind: 'publish', row: r })}><Rocket /> Publish</Button>
                        </>
                      )}
                      {r.status === 'previously_published' && (
                        <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'restore', row: r })}><RotateCcw /> Restore</Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label={`More actions for ${r.name}`} />}><MoreHorizontal /></DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem render={<a href={`/admin/preview/${r.id}`} target="_blank" rel="noreferrer" />}><Eye /> Preview</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openCreate(r.id, r.name)}><Copy /> Duplicate as draft</DropdownMenuItem>
                          {r.kind === 'draft' && r.status === 'draft' && <DropdownMenuItem onClick={() => { setName(r.name); setDialog({ kind: 'rename', row: r }); }}><Type /> Rename</DropdownMenuItem>}
                          {r.kind === 'draft' && !r.publishedSnapshotId && (
                            <>
                              <DropdownMenuSeparator />
                              {r.status === 'draft' ? (
                                <DropdownMenuItem onClick={() => run(() => archiveDraft(r.id, true))}><Archive /> Archive</DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => run(() => archiveDraft(r.id, false))}><ArchiveRestore /> Restore draft</DropdownMenuItem>
                              )}
                              <DropdownMenuItem variant="destructive" onClick={() => setDialog({ kind: 'delete', row: r })}><Trash2 /> Delete</DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {archivedCount > 0 && (
        <Link href={showArchived ? '/admin/sites/versions' : '/admin/sites/versions?archived=1'} className="text-sm text-slate-500 hover:text-slate-900">
          {showArchived ? 'Hide archived drafts' : `Show ${archivedCount} archived draft${archivedCount === 1 ? '' : 's'}`}
        </Link>
      )}

      {/* Create / duplicate */}
      <Dialog open={dialog?.kind === 'create'} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog?.kind === 'create' && dialog.sourceName ? 'Duplicate as a new draft' : 'Create a draft'}</DialogTitle>
            <DialogDescription>
              {dialog?.kind === 'create' && dialog.sourceName ? `Starts as an exact copy of “${dialog.sourceName}”.` : hasLive ? 'Starts as an exact copy of the live website.' : 'Starts from the original website content.'} Changes stay private until you publish.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); if (dialog?.kind === 'create') run(() => createDraft({ name, sourceVersionId: dialog.sourceId }), () => undefined); }}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={120} aria-label="Draft name" placeholder="e.g. Summer services" />
            <DialogFooter className="mt-4"><Button type="submit" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create draft'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename */}
      <Dialog open={dialog?.kind === 'rename'} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Rename draft</DialogTitle></DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); if (dialog?.kind === 'rename') run(() => renameDraft(dialog.row.id, name)); }}>
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={120} aria-label="Draft name" />
            <DialogFooter className="mt-4"><Button type="submit" disabled={busy || !name.trim()}>Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Restore */}
      <Dialog open={dialog?.kind === 'restore'} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore “{dialog?.kind === 'restore' ? dialog.row.name : ''}” to the live website?</DialogTitle>
            <DialogDescription>
              The live website will immediately show this version’s content (pages, text, photos, SEO and form settings). The current live version stays in the history, so you can switch back at any time.
              This does not change contacts, opportunities, emails, team access, or the website’s code.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => dialog?.kind === 'restore' && run(() => restoreVersion(dialog.row.id))}>{busy ? 'Restoring…' : 'Restore to live'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={dialog?.kind === 'delete'} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete draft “{dialog?.kind === 'delete' ? dialog.row.name : ''}”?</DialogTitle>
            <DialogDescription>This permanently deletes the unpublished draft and its changes. The live website is not affected.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant="destructive" disabled={busy} onClick={() => dialog?.kind === 'delete' && run(() => deleteDraft(dialog.row.id))}>Delete draft</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PublishDialog
        open={dialog?.kind === 'publish'}
        onOpenChange={(o) => !o && setDialog(null)}
        draftName={dialog?.kind === 'publish' ? dialog.row.name : ''}
        onPublish={async () => {
          if (dialog?.kind !== 'publish') return { ok: false, error: 'Nothing to publish' };
          const r = await publishDraft(dialog.row.id, dialog.row.revision);
          if (r.ok) { toast.success(r.message ?? 'Published'); setDialog(null); router.refresh(); }
          return r;
        }}
      />
    </div>
  );
}
