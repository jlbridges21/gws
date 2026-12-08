'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { cn } from '@/lib/utils';
import { SimpleSelect } from './simple-select';
import { useUrlParams } from './use-url-params';
import { ContactFormDialog } from './contact-form-dialog';

export function SearchBox({ placeholder, className }: { placeholder: string; className?: string }) {
  const { params, set } = useUrlParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => set({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="h-8 bg-white pr-8 pl-8" type="search" />
      {q && (
        <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-600" onClick={() => setQ('')} aria-label="Clear search">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export function ToggleFilter({ param, label }: { param: string; label: string }) {
  const { params, set } = useUrlParams();
  const on = params.get(param) === '1';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => set({ [param]: on ? null : '1' })}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-sm select-none',
        on ? 'border-[#203056]/30 bg-[#203056]/[0.06] text-[#203056]' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
      )}
    >
      <span aria-hidden className={cn('relative inline-block h-3.5 w-6 rounded-full transition-colors', on ? 'bg-[#203056]' : 'bg-slate-300')}>
        <span className={cn('absolute top-0.5 left-0.5 size-2.5 rounded-full bg-white transition-transform', on && 'translate-x-2.5')} />
      </span>
      {label}
    </button>
  );
}

export function AddContactButton({ members, autoOpen }: { members: TeamMemberLite[]; autoOpen?: boolean }) {
  const [open, setOpen] = useState(!!autoOpen);
  const { set } = useUrlParams();
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus /> Add contact
      </Button>
      <ContactFormDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o && autoOpen) set({ new: null }, { resetPage: false });
        }}
        members={members}
      />
    </>
  );
}

export function ContactsToolbar({ members, sources }: { members: TeamMemberLite[]; sources: string[] }) {
  const { params, set, pending } = useUrlParams();
  const sort = `${params.get('sort') ?? 'created'}:${params.get('dir') ?? (params.get('sort') === 'name' ? 'asc' : 'desc')}`;
  const anyFilter = ['q', 'source', 'assigned', 'open', 'archived', 'review'].some((k) => params.get(k));
  return (
    <div className={cn('mb-4 flex flex-col gap-2 transition-opacity', pending && 'opacity-70')}>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <SearchBox placeholder="Search name, email, phone…" className="sm:w-72" />
        <SimpleSelect
          aria-label="Lead source"
          className="sm:w-44"
          value={params.get('source') ?? ''}
          onChange={(v) => set({ source: v || null })}
          options={[{ value: '', label: 'All sources' }, ...sources.map((s) => ({ value: s, label: s }))]}
        />
        <SimpleSelect
          aria-label="Assigned to"
          className="sm:w-44"
          value={params.get('assigned') ?? ''}
          onChange={(v) => set({ assigned: v || null })}
          options={[{ value: '', label: 'Anyone' }, { value: 'unassigned', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: memberName(m) }))]}
        />
        <SimpleSelect
          aria-label="Sort"
          className="sm:w-48"
          value={sort}
          onChange={(v) => {
            const [s, d] = v.split(':');
            set({ sort: s === 'created' ? null : s, dir: (s === 'name' && d === 'asc') || (s !== 'name' && d === 'desc') ? null : d });
          }}
          options={[
            { value: 'created:desc', label: 'Newest first' },
            { value: 'created:asc', label: 'Oldest first' },
            { value: 'name:asc', label: 'Name A–Z' },
            { value: 'name:desc', label: 'Name Z–A' },
            { value: 'activity:desc', label: 'Recent activity' },
            { value: 'activity:asc', label: 'Least recent activity' },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ToggleFilter param="open" label="Has open opportunity" />
        <ToggleFilter param="review" label="Needs review" />
        <ToggleFilter param="archived" label="Show archived" />
        {anyFilter && (
          <Button variant="ghost" size="sm" onClick={() => set({ q: null, source: null, assigned: null, open: null, archived: null, review: null })}>
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
