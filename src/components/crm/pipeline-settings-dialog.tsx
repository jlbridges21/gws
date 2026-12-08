'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, GripVertical, Plus, Star, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { countStageOpportunities, createStage, deleteStage, reorderStages, setInitialStage, updateStage } from '@/app/admin/(platform)/opportunities/actions';
import type { Stage } from '@/lib/crm/types';
import { cn } from '@/lib/utils';
import { STAGE_SWATCHES } from '@/lib/crm/stage-colors';
import { SimpleSelect } from './simple-select';
import { StageDot } from './bits';


function ColorPicker({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  const [hex, setHex] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setHex(value);
  }
  return (
    <Popover>
      <PopoverTrigger className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50" aria-label={label}>
        <span className="size-4 rounded-full" style={{ backgroundColor: value }} />
      </PopoverTrigger>
      <PopoverContent className="w-56" align="start">
        <div className="grid grid-cols-7 gap-1.5">
          {STAGE_SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Color ${c}`}
              aria-pressed={c.toLowerCase() === value.toLowerCase()}
              className={cn('size-6 rounded-full ring-offset-1', c.toLowerCase() === value.toLowerCase() && 'ring-2 ring-slate-900')}
              style={{ backgroundColor: c }}
              onClick={() => onChange(c)}
            />
          ))}
        </div>
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = hex.startsWith('#') ? hex : `#${hex}`;
            if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v.toLowerCase());
            else toast.error('Enter a color like #3b82f6');
          }}
        >
          <Input value={hex} onChange={(e) => setHex(e.target.value)} aria-label="Hex color" className="h-7 font-mono text-xs" maxLength={7} />
          <Button size="sm" type="submit" variant="outline">
            Set
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function StageRow({
  stage,
  index,
  count,
  onMoveBy,
  onSaved,
  onDelete,
  onInitial,
}: {
  stage: Stage;
  index: number;
  count: number;
  onMoveBy: (delta: number) => void;
  onSaved: (s: Stage) => void;
  onDelete: () => void;
  onInitial: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });
  const [name, setName] = useState(stage.name);
  const [, start] = useTransition();
  const [prevName, setPrevName] = useState(stage.name);
  if (stage.name !== prevName) {
    setPrevName(stage.name);
    setName(stage.name);
  }

  const save = (patch: { name?: string; color?: string }) => {
    const next = { name: patch.name ?? stage.name, color: patch.color ?? stage.color };
    if (next.name.trim() === stage.name && next.color === stage.color) return;
    if (!next.name.trim()) {
      setName(stage.name);
      return toast.error('Stage names can’t be empty');
    }
    start(async () => {
      const res = await updateStage(stage.id, { name: next.name.trim(), color: next.color });
      if (!res.ok) {
        setName(stage.name);
        return void toast.error(res.error);
      }
      onSaved({ ...stage, name: next.name.trim(), color: next.color });
    });
  };

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn('flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2', isDragging && 'z-10 shadow-md')}>
      <button type="button" className="cursor-grab touch-none rounded p-1 text-slate-400 hover:bg-slate-100 active:cursor-grabbing" aria-label={`Drag to reorder ${stage.name}`} {...attributes} {...listeners}>
        <GripVertical className="size-4" />
      </button>
      <ColorPicker value={stage.color} onChange={(c) => save({ color: c })} label={`Color for ${stage.name}`} />
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => save({ name })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        aria-label="Stage name"
        maxLength={60}
        className="h-8 flex-1"
      />
      <button
        type="button"
        onClick={onInitial}
        aria-pressed={stage.is_initial}
        title={stage.is_initial ? 'New website inquiries start in this stage' : 'Make new website inquiries start here'}
        className={cn('inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium', stage.is_initial ? 'bg-amber-50 text-amber-800' : 'text-slate-500 hover:bg-slate-100')}
      >
        <Star className={cn('size-3.5', stage.is_initial && 'fill-amber-400 text-amber-500')} />
        <span className="hidden sm:inline">{stage.is_initial ? 'Inquiries start here' : 'Start here'}</span>
      </button>
      <div className="flex shrink-0">
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${stage.name} up`} disabled={index === 0} onClick={() => onMoveBy(-1)}>
          <ArrowUp />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${stage.name} down`} disabled={index === count - 1} onClick={() => onMoveBy(1)}>
          <ArrowDown />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${stage.name}`} onClick={onDelete} disabled={count <= 1}>
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}

export function PipelineSettingsDialog({ open, onOpenChange, stages: initial }: { open: boolean; onOpenChange: (o: boolean) => void; stages: Stage[] }) {
  const router = useRouter();
  const [stages, setStages] = useState<Stage[]>(initial);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(STAGE_SWATCHES[0]);
  const [pending, start] = useTransition();
  const [del, setDel] = useState<{ stage: Stage; count: number | null } | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const [delError, setDelError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStages(initial);
      setDirty(false);
    }
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const persistOrder = (next: Stage[], prev: Stage[]) => {
    setStages(next);
    start(async () => {
      const res = await reorderStages(next.map((s) => s.id));
      if (!res.ok) {
        setStages(prev);
        toast.error(res.error);
      } else setDirty(true);
    });
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const oldI = stages.findIndex((s) => s.id === e.active.id);
    const newI = stages.findIndex((s) => s.id === e.over!.id);
    persistOrder(arrayMove(stages, oldI, newI), stages);
  };

  const add = () =>
    start(async () => {
      const res = await createStage({ name: newName, color: newColor });
      if (!res.ok) return void toast.error(res.error);
      const id = (res.data as { id: string }).id;
      setStages((s) => [...s, { id, name: newName.trim(), color: newColor, position: s.length + 1, is_initial: false }]);
      setNewName('');
      setNewColor(STAGE_SWATCHES[(stages.length + 1) % STAGE_SWATCHES.length]);
      setDirty(true);
      toast.success('Stage added');
    });

  const makeInitial = (s: Stage) =>
    start(async () => {
      if (s.is_initial) return;
      const res = await setInitialStage(s.id);
      if (!res.ok) return void toast.error(res.error);
      setStages((list) => list.map((x) => ({ ...x, is_initial: x.id === s.id })));
      setDirty(true);
      toast.success(`New website inquiries will start in “${s.name}”`);
    });

  const openDelete = async (s: Stage) => {
    setDelError(null);
    setMoveTo(stages.find((x) => x.id !== s.id)?.id ?? '');
    setDel({ stage: s, count: null });
    const res = await countStageOpportunities(s.id);
    setDel({ stage: s, count: res.ok ? (res.data ?? 0) : 0 });
  };

  const confirmDelete = () =>
    start(async () => {
      if (!del) return;
      const res = await deleteStage(del.stage.id, del.count && del.count > 0 ? moveTo : null);
      if (!res.ok) return void setDelError(res.error);
      setStages((list) => {
        const rest = list.filter((x) => x.id !== del.stage.id);
        if (del.stage.is_initial && rest.length) rest[0] = { ...rest[0], is_initial: true };
        return rest;
      });
      setDel(null);
      setDirty(true);
      toast.success('Stage removed');
    });

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          onOpenChange(o);
          if (!o && dirty) router.refresh();
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Customize pipeline</DialogTitle>
            <DialogDescription>Rename, recolor and reorder stages. Changes save automatically. The star marks where new website inquiries start.</DialogDescription>
          </DialogHeader>
          <DndContext id="pipeline-stages" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-2">
                {stages.map((s, i) => (
                  <StageRow
                    key={s.id}
                    stage={s}
                    index={i}
                    count={stages.length}
                    onMoveBy={(d) => persistOrder(arrayMove(stages, i, i + d), stages)}
                    onSaved={(ns) => {
                      setStages((list) => list.map((x) => (x.id === ns.id ? ns : x)));
                      setDirty(true);
                    }}
                    onDelete={() => openDelete(s)}
                    onInitial={() => makeInitial(s)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          <form
            className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim()) add();
            }}
          >
            <ColorPicker value={newColor} onChange={setNewColor} label="Color for new stage" />
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New stage name" aria-label="New stage name" maxLength={60} className="h-8 flex-1" />
            <Button type="submit" size="sm" disabled={pending || !newName.trim()}>
              <Plus /> Add stage
            </Button>
          </form>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                onOpenChange(false);
                if (dirty) router.refresh();
              }}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove “{del?.stage.name}”?</DialogTitle>
            <DialogDescription>
              {del?.count === null
                ? 'Checking for opportunities in this stage…'
                : del?.count
                  ? `${del.count} opportunit${del.count === 1 ? 'y is' : 'ies are'} in this stage. Choose where to move ${del.count === 1 ? 'it' : 'them'}.`
                  : 'No opportunities are in this stage.'}
            </DialogDescription>
          </DialogHeader>
          {!!del?.count && (
            <SimpleSelect
              aria-label="Move opportunities to"
              value={moveTo}
              onChange={setMoveTo}
              options={stages
                .filter((s) => s.id !== del.stage.id)
                .map((s) => ({
                  value: s.id,
                  label: (
                    <span className="flex items-center gap-2">
                      <StageDot color={s.color} /> {s.name}
                    </span>
                  ),
                }))}
            />
          )}
          {delError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {delError}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDel(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={pending || del?.count === null || (!!del?.count && !moveTo)}>
              Remove stage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
