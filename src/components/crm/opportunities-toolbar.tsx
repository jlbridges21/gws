'use client';

import { useState } from 'react';
import { KanbanSquare, List, Plus, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Stage, TeamMemberLite } from '@/lib/crm/types';
import { memberName, parseStatuses, STATUS_OPTIONS } from '@/lib/crm/types';
import { cn } from '@/lib/utils';
import { SearchBox } from './contacts-toolbar';
import { SimpleSelect } from './simple-select';
import { useUrlParams } from './use-url-params';
import { OpportunityFormDialog } from './opportunity-form-dialog';
import { PipelineSettingsDialog } from './pipeline-settings-dialog';
import { StageDot } from './bits';

export function AddOpportunityButton({ stages, members, autoOpen }: { stages: Stage[]; members: TeamMemberLite[]; autoOpen?: boolean }) {
  const [open, setOpen] = useState(!!autoOpen);
  const { set } = useUrlParams();
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Add opportunity
      </Button>
      <OpportunityFormDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o && autoOpen) set({ new: null }, { resetPage: false });
        }}
        stages={stages}
        members={members}
      />
    </>
  );
}

export function CustomizePipelineButton({ stages }: { stages: Stage[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Settings2 /> Customize pipeline
      </Button>
      <PipelineSettingsDialog open={open} onOpenChange={setOpen} stages={stages} />
    </>
  );
}

export function OpportunitiesToolbar({ view, members, sources, stages }: { view: 'board' | 'list'; members: TeamMemberLite[]; sources: string[]; stages: Stage[] }) {
  const { params, set, pending } = useUrlParams();
  const statuses: string[] = parseStatuses(params.get("status"));
  const [from, setFrom] = useState(params.get('from') ?? '');
  const [to, setTo] = useState(params.get('to') ?? '');
  const toggleStatus = (s: string) => {
    const next = statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s];
    const ordered = ['open', 'won', 'lost'].filter((x) => next.includes(x));
    set({ status: ordered.length === 0 || (ordered.length === 1 && ordered[0] === 'open') ? null : ordered.join(',') });
  };
  const anyFilter = ['q', 'assigned', 'source', 'from', 'to', 'stage', 'status'].some((k) => params.get(k));

  return (
    <div className={cn('mb-4 flex flex-col gap-2 transition-opacity', pending && 'opacity-70')}>
      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="inline-flex w-fit rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="View">
          {(['board', 'list'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => set({ view: v === 'board' ? null : 'list' })}
              className={cn('inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-slate-600 hover:text-slate-900', view === v && 'bg-[#203056] text-white hover:text-white')}
            >
              {v === 'board' ? <KanbanSquare className="size-4" /> : <List className="size-4" />}
              {v === 'board' ? 'Board' : 'List'}
            </button>
          ))}
        </div>
        <SearchBox placeholder="Search opportunities or contacts…" className="lg:w-80" />
        <SimpleSelect
          aria-label="Assigned to"
          className="lg:w-40"
          value={params.get('assigned') ?? ''}
          onChange={(v) => set({ assigned: v || null })}
          options={[{ value: '', label: 'Anyone' }, { value: 'unassigned', label: 'Unassigned' }, ...members.map((m) => ({ value: m.id, label: memberName(m) }))]}
        />
        <SimpleSelect
          aria-label="Lead source"
          className="lg:w-40"
          value={params.get('source') ?? ''}
          onChange={(v) => set({ source: v || null })}
          options={[{ value: '', label: 'All sources' }, ...sources.map((s) => ({ value: s, label: s }))]}
        />
        {view === 'list' && (
          <>
            <SimpleSelect
              aria-label="Stage"
              className="lg:w-44"
              value={params.get('stage') ?? ''}
              onChange={(v) => set({ stage: v || null })}
              options={[
                { value: '', label: 'All stages' },
                ...stages.map((s) => ({
                  value: s.id,
                  label: (
                    <span className="flex items-center gap-2">
                      <StageDot color={s.color} /> {s.name}
                    </span>
                  ),
                })),
              ]}
            />
            <SimpleSelect
              aria-label="Sort"
              className="lg:w-44"
              value={params.get('sort') ?? 'created:desc'}
              onChange={(v) => set({ sort: v === 'created:desc' ? null : v })}
              options={[
                { value: 'created:desc', label: 'Newest first' },
                { value: 'created:asc', label: 'Oldest first' },
                { value: 'value:desc', label: 'Highest value' },
                { value: 'value:asc', label: 'Lowest value' },
                { value: 'activity:desc', label: 'Recent activity' },
                { value: 'name:asc', label: 'Name A–Z' },
              ]}
            />
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="Status">
          {STATUS_OPTIONS.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={statuses.includes(s.value)}
              onClick={() => toggleStatus(s.value)}
              className={cn('h-7 rounded-md px-2.5 text-sm text-slate-600 hover:text-slate-900', statuses.includes(s.value) && 'bg-slate-100 font-medium text-slate-900')}
            >
              {s.label}
            </button>
          ))}
        </div>
        <form
          className="flex flex-wrap items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            set({ from: from || null, to: to || null });
          }}
        >
          <span className="text-sm text-slate-500">Created</span>
          <Input type="date" aria-label="Created from" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="h-8 w-36 bg-white" />
          <span className="text-sm text-slate-400">–</span>
          <Input type="date" aria-label="Created to" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-8 w-36 bg-white" />
          <Button type="submit" size="sm" variant="outline">
            Apply
          </Button>
        </form>
        {anyFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFrom('');
              setTo('');
              set({ q: null, assigned: null, source: null, from: null, to: null, stage: null, status: null });
            }}
          >
            Clear filters
          </Button>
        )}
      </div>
    </div>
  );
}
