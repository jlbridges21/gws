'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SiteContent } from '@/content/schema';
import { reloadDraft, saveDraftContent } from '@/lib/cms/draft-actions';

export type SaveState = 'saved' | 'unsaved' | 'saving' | 'error' | 'conflict';

/**
 * Holds an editable draft document. Every change is autosaved (debounced) with optimistic
 * locking; on conflict nothing is overwritten and the user is asked to reload.
 */
export function useDraft(opts: { id: string; revision: number; content: SiteContent; onSaved?: () => void }) {
  const [content, setContent] = useState<SiteContent>(opts.content);
  const [state, setState] = useState<SaveState>('saved');
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(opts.revision);
  const latest = useRef(opts.content);
  const rev = useRef(opts.revision);
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSaved = useRef(opts.onSaved);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => { onSaved.current = opts.onSaved; }, [opts.onSaved]);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (saving.current || !dirty.current) return;
    saving.current = true;
    dirty.current = false;
    setState('saving');
    const doc = latest.current;
    const r = await saveDraftContent(opts.id, doc, rev.current);
    saving.current = false;
    if (r.ok) {
      rev.current = r.revision;
      setRevision(r.revision);
      setError(null);
      onSaved.current?.();
      if (dirty.current) void flushRef.current();
      else setState('saved');
    } else {
      dirty.current = !r.conflict;
      setState(r.conflict ? 'conflict' : 'error');
      setError(r.issues?.length ? `${r.error} ${r.issues.map((i) => i.message).join('; ')}` : r.error);
    }
  }, [opts.id]);
  useEffect(() => { flushRef.current = flush; }, [flush]);

  const update = useCallback((mutate: (draft: SiteContent) => void) => {
    const next = structuredClone(latest.current);
    mutate(next);
    latest.current = next;
    setContent(next);
    dirty.current = true;
    setState((s) => (s === 'conflict' ? s : 'unsaved'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }, [flush]);

  const reload = useCallback(async () => {
    const r = await reloadDraft(opts.id);
    if (!r) return;
    latest.current = r.content;
    rev.current = r.revision;
    dirty.current = false;
    setContent(r.content);
    setRevision(r.revision);
    setState('saved');
    setError(null);
    onSaved.current?.();
  }, [opts.id]);

  // Warn before leaving with unsaved edits; flush on tab hide.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => { if (dirty.current || saving.current) { e.preventDefault(); } };
    const hide = () => { if (document.visibilityState === 'hidden') void flush(); };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('beforeunload', beforeUnload); document.removeEventListener('visibilitychange', hide); };
  }, [flush]);

  const getRevision = useCallback(() => rev.current, []);
  return { content, update, state, error, revision, getRevision, flush, reload };
}

export function SaveStatus({ state, error }: { state: SaveState; error: string | null }) {
  const text = { saved: 'All changes saved', unsaved: 'Unsaved changes…', saving: 'Saving…', error: 'Not saved', conflict: 'Conflict — reload needed' }[state];
  const color = { saved: 'text-slate-500', unsaved: 'text-slate-500', saving: 'text-slate-500', error: 'text-red-600', conflict: 'text-red-600' }[state];
  return <span className={`text-xs ${color}`} title={error ?? undefined} role="status" aria-live="polite">{text}</span>;
}
