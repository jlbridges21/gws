'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { addNote, deleteNote, updateNote } from '@/app/admin/(platform)/contacts/actions';
import { formatDateTime, formatRelative } from '@/lib/format';
import { MemberAvatar } from './bits';

export type NoteView = {
  id: string;
  body: string;
  author_id: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  created_at: string;
  updated_at: string;
  edited: boolean;
  contextLabel?: string | null;
};

export function NotesPanel({ notes, contactId, opportunityId, currentMemberId, tz }: { notes: NoteView[]; contactId?: string | null; opportunityId?: string | null; currentMemberId: string; tz: string }) {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  const add = () =>
    start(async () => {
      const res = await addNote({ contactId, opportunityId, body });
      if (!res.ok) return void toast.error(res.error);
      setBody('');
      toast.success('Note added');
      router.refresh();
    });

  const save = (id: string) =>
    start(async () => {
      const res = await updateNote(id, editBody);
      if (!res.ok) return void toast.error(res.error);
      setEditing(null);
      toast.success('Note updated');
      router.refresh();
    });

  const remove = (id: string) =>
    start(async () => {
      const res = await deleteNote(id);
      setDeleting(null);
      if (!res.ok) return void toast.error(res.error);
      toast.success('Note deleted');
      router.refresh();
    });

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) add();
        }}
        className="space-y-2"
      >
        <label htmlFor="new-note" className="sr-only">
          Add an internal note
        </label>
        <Textarea
          id="new-note"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add an internal note — only your team can see this"
          rows={3}
          maxLength={10000}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && body.trim()) add();
          }}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={pending || !body.trim()}>
            Add note
          </Button>
        </div>
      </form>

      {notes.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">No notes yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {notes.map((n) => {
            const mine = n.author_id === currentMemberId;
            return (
              <li key={n.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500">
                    <MemberAvatar name={n.authorName ?? 'Former team member'} avatarUrl={n.authorAvatar} size="xs" />
                    <span className="font-medium text-slate-700">{n.authorName ?? 'Former team member'}</span>
                    <time dateTime={n.created_at} title={formatDateTime(n.created_at, tz)}>
                      {formatRelative(n.created_at, tz)}
                    </time>
                    {n.edited && <span title={`Edited ${formatDateTime(n.updated_at, tz)}`}>· edited</span>}
                    {n.contextLabel && <span className="truncate">· {n.contextLabel}</span>}
                  </div>
                  {mine && editing !== n.id && (
                    <div className="flex shrink-0 gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Edit note"
                        onClick={() => {
                          setEditing(n.id);
                          setEditBody(n.body);
                        }}
                      >
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-xs" aria-label="Delete note" onClick={() => setDeleting(n.id)}>
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </div>
                {editing === n.id ? (
                  <div className="mt-2 space-y-2">
                    <Textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={3} aria-label="Edit note" autoFocus maxLength={10000} />
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing(null)} disabled={pending}>
                        Cancel
                      </Button>
                      <Button size="sm" onClick={() => save(n.id)} disabled={pending || !editBody.trim()}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-sm whitespace-pre-wrap text-slate-800">{n.body}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this note?</AlertDialogTitle>
            <AlertDialogDescription>The note will be permanently removed. This can’t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => deleting && remove(deleting)} disabled={pending}>
              Delete note
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
