'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Announcements,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Star } from 'lucide-react';
import { assignOpportunity, moveOpportunity, renumberStage } from '@/app/admin/(platform)/opportunities/actions';
import type { OpportunityListRow, Stage, TeamMemberLite } from '@/lib/crm/types';
import { formatMoney } from '@/lib/format';
import { positionBetween, renumbered } from '@/lib/crm/positions';
import { cn } from '@/lib/utils';
import { StageDot } from './bits';
import { CardMenu, OpportunityCardBody } from './opportunity-card';

type Columns = Record<string, OpportunityListRow[]>;

function group(stages: Stage[], rows: OpportunityListRow[]): Columns {
  const cols: Columns = Object.fromEntries(stages.map((s) => [s.id, [] as OpportunityListRow[]]));
  for (const r of rows) (cols[r.stage_id] ??= []).push(r);
  for (const k of Object.keys(cols)) cols[k].sort((a, b) => a.position - b.position || b.created_at.localeCompare(a.created_at));
  return cols;
}

function SortableCard({
  o,
  member,
  stages,
  members,
  onMove,
  onAssign,
  suppressClick,
}: {
  o: OpportunityListRow;
  member: TeamMemberLite | undefined;
  stages: Stage[];
  members: TeamMemberLite[];
  onMove: (o: OpportunityListRow, stageId: string) => void;
  onAssign: (o: OpportunityListRow, memberId: string | null) => void;
  suppressClick: React.RefObject<boolean>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: o.id, data: { stageId: o.stage_id } });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group relative rounded-lg border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05)] outline-none hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-[#203056]/40',
        isDragging && 'opacity-40',
        o.status !== 'open' && 'bg-slate-50',
      )}
      {...attributes}
      {...listeners}
      aria-roledescription="Draggable opportunity"
      aria-label={`${o.name}, ${formatMoney(o.value_cents)}. Press space to pick up, arrow keys to move, space to drop.`}
    >
      <Link
        href={`/admin/opportunities/${o.id}`}
        className="absolute inset-0 rounded-lg"
        tabIndex={-1}
        aria-hidden
        draggable={false}
        onClick={(e) => {
          if (suppressClick.current) e.preventDefault();
        }}
      />
      <div className="pointer-events-none relative flex gap-1">
        <OpportunityCardBody o={o} member={member} />
        <div className="pointer-events-auto -mt-1 -mr-1 shrink-0">
          <CardMenu o={o} stages={stages} members={members} onMove={(s) => onMove(o, s)} onAssign={(m) => onAssign(o, m)} />
        </div>
      </div>
    </li>
  );
}

function Column({
  stage,
  items,
  children,
  truncated,
}: {
  stage: Stage;
  items: OpportunityListRow[];
  children: React.ReactNode;
  truncated: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${stage.id}`, data: { stageId: stage.id } });
  const total = items.reduce((s, o) => s + o.value_cents, 0);
  return (
    <section className="flex max-h-full w-72 shrink-0 flex-col rounded-xl bg-slate-100/80" aria-label={`${stage.name} column`}>
      <header className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <StageDot color={stage.color} />
          <h2 className="truncate text-sm font-semibold text-slate-800">{stage.name}</h2>
          {stage.is_initial && (
            <span title="New website inquiries start here">
              <Star className="size-3 fill-amber-400 text-amber-400" aria-label="New website inquiries start here" />
            </span>
          )}
          <span className="rounded-full bg-white px-1.5 text-xs font-medium text-slate-500 tabular-nums">{items.length}{truncated ? '+' : ''}</span>
        </div>
        <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">{formatMoney(total)}</span>
      </header>
      <ul ref={setNodeRef} className={cn('flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3 transition-colors', isOver && 'rounded-b-xl bg-[#203056]/[0.04]')}>
        {children}
        {items.length === 0 && <li className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-400">Drop opportunities here</li>}
      </ul>
    </section>
  );
}

export function OpportunityBoard({ stages, rows, members, truncated }: { stages: Stage[]; rows: OpportunityListRow[]; members: TeamMemberLite[]; truncated: boolean }) {
  const router = useRouter();
  const [cols, setCols] = useState<Columns>(() => group(stages, rows));
  const [activeId, setActiveId] = useState<string | null>(null);
  const snapshot = useRef<Columns | null>(null);
  const suppressClick = useRef(false);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const stageById = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages]);

  // Re-sync when the server sends new data (after router.refresh or filter changes).
  const [source, setSource] = useState({ stages, rows });
  if (source.stages !== stages || source.rows !== rows) {
    setSource({ stages, rows });
    setCols(group(stages, rows));
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const findStage = (id: string, c: Columns = cols): string | null => {
    if (id.startsWith('col:')) return id.slice(4);
    for (const [sid, items] of Object.entries(c)) if (items.some((o) => o.id === id)) return sid;
    return null;
  };

  const active = activeId ? Object.values(cols).flat().find((o) => o.id === activeId) : null;

  const onDragStart = (e: DragStartEvent) => {
    snapshot.current = structuredClone(cols);
    setActiveId(String(e.active.id));
    suppressClick.current = true;
  };

  const onDragOver = (e: DragOverEvent) => {
    const { active: a, over } = e;
    if (!over) return;
    const from = findStage(String(a.id));
    const to = findStage(String(over.id));
    if (!from || !to || from === to) return;
    setCols((c) => {
      const src = [...c[from]];
      const dst = [...c[to]];
      const idx = src.findIndex((o) => o.id === a.id);
      if (idx < 0) return c;
      const [moved] = src.splice(idx, 1);
      const overIdx = dst.findIndex((o) => o.id === over.id);
      const insertAt = overIdx >= 0 ? overIdx : dst.length;
      dst.splice(insertAt, 0, { ...moved, stage_id: to });
      return { ...c, [from]: src, [to]: dst };
    });
  };

  const persist = async (oppId: string, stageId: string, next: Columns, prev: Columns) => {
    const list = next[stageId];
    const idx = list.findIndex((o) => o.id === oppId);
    let pos = positionBetween(list[idx - 1]?.position, list[idx + 1]?.position);
    let finalCols = next;
    if (pos === null) {
      // No room between neighbours: renumber the whole column first.
      const map = renumbered(list);
      // (The moved card itself only gets its new position through move_opportunity below.)
      const res = await renumberStage(stageId, list.map((o) => o.id));
      if (!res.ok) {
        setCols(prev);
        toast.error(res.error);
        return;
      }
      finalCols = { ...next, [stageId]: list.map((o) => ({ ...o, position: map.get(o.id) ?? o.position })) };
      pos = map.get(oppId) ?? 0;
    }
    finalCols = { ...finalCols, [stageId]: finalCols[stageId].map((o) => (o.id === oppId ? { ...o, position: pos as number, stage_id: stageId } : o)) };
    setCols(finalCols);
    const res = await moveOpportunity(oppId, stageId, pos);
    if (!res.ok) {
      setCols(prev);
      toast.error(res.error || 'The opportunity couldn’t be moved.');
      return;
    }
    const fromStage = findStage(oppId, prev);
    if (fromStage !== stageId) {
      toast.success(`Moved to ${stageById.get(stageId)?.name ?? 'stage'}`);
      router.refresh();
    }
  };

  const onDragEnd = (e: DragEndEvent) => {
    const prev = snapshot.current ?? cols;
    setActiveId(null);
    setTimeout(() => (suppressClick.current = false), 0);
    const { active: a, over } = e;
    if (!over) {
      setCols(prev);
      return;
    }
    const stageId = findStage(String(a.id));
    const overStage = findStage(String(over.id));
    if (!stageId || !overStage) {
      setCols(prev);
      return;
    }
    let next = cols;
    if (stageId === overStage && !String(over.id).startsWith('col:')) {
      const list = cols[stageId];
      const oldIdx = list.findIndex((o) => o.id === a.id);
      const newIdx = list.findIndex((o) => o.id === over.id);
      if (oldIdx !== newIdx && newIdx >= 0) next = { ...cols, [stageId]: arrayMove(list, oldIdx, newIdx) };
    }
    const origStage = findStage(String(a.id), prev);
    const origIdx = origStage ? prev[origStage].findIndex((o) => o.id === a.id) : -1;
    const newIdx = next[stageId].findIndex((o) => o.id === a.id);
    if (origStage === stageId && origIdx === newIdx) {
      setCols(prev);
      return;
    }
    setCols(next);
    void persist(String(a.id), stageId, next, prev);
  };

  const moveTo = (o: OpportunityListRow, stageId: string) => {
    if (o.stage_id === stageId) return;
    const prev = structuredClone(cols);
    const from = findStage(o.id) ?? o.stage_id;
    const moved = { ...o, stage_id: stageId };
    const next = { ...cols, [from]: cols[from].filter((x) => x.id !== o.id), [stageId]: [moved, ...(cols[stageId] ?? [])] };
    setCols(next);
    void persist(o.id, stageId, next, prev);
  };

  const assign = async (o: OpportunityListRow, memberId: string | null) => {
    const prev = structuredClone(cols);
    setCols((c) => Object.fromEntries(Object.entries(c).map(([k, list]) => [k, list.map((x) => (x.id === o.id ? { ...x, assigned_to: memberId } : x))])));
    const res = await assignOpportunity(o.id, memberId);
    if (!res.ok) {
      setCols(prev);
      toast.error(res.error);
    } else toast.success(res.message ?? 'Saved');
  };

  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Picked up ${Object.values(cols).flat().find((o) => o.id === a.id)?.name ?? 'opportunity'}.`,
    onDragOver: ({ over }) => {
      if (!over) return 'Not over a stage.';
      const sid = findStage(String(over.id));
      return sid ? `Over ${stageById.get(sid)?.name}.` : '';
    },
    onDragEnd: ({ over }) => {
      const sid = over ? findStage(String(over.id)) : null;
      return sid ? `Dropped in ${stageById.get(sid)?.name}.` : 'Dropped.';
    },
    onDragCancel: () => 'Move canceled.',
  };

  return (
    <DndContext
      id="opportunity-board"
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        if (snapshot.current) setCols(snapshot.current);
        setActiveId(null);
        setTimeout(() => (suppressClick.current = false), 0);
      }}
      accessibility={{ announcements, screenReaderInstructions: { draggable: 'To pick up an opportunity, press space or enter. Use the arrow keys to move it, then press space or enter again to drop it, or escape to cancel.' } }}
    >
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex h-[calc(100dvh-15.5rem)] min-h-[420px] items-stretch gap-3">
          {stages.map((s) => (
            <Column key={s.id} stage={s} items={cols[s.id] ?? []} truncated={truncated}>
              <SortableContext items={(cols[s.id] ?? []).map((o) => o.id)} strategy={verticalListSortingStrategy}>
                {(cols[s.id] ?? []).map((o) => (
                  <SortableCard
                    key={o.id}
                    o={o}
                    member={o.assigned_to ? memberById.get(o.assigned_to) : undefined}
                    stages={stages}
                    members={members}
                    onMove={moveTo}
                    onAssign={assign}
                    suppressClick={suppressClick}
                  />
                ))}
              </SortableContext>
            </Column>
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? (
          <div className="w-68 rotate-1 rounded-lg border border-slate-300 bg-white p-3 shadow-lg">
            <OpportunityCardBody o={active} member={active.assigned_to ? memberById.get(active.assigned_to) : undefined} dragging />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
