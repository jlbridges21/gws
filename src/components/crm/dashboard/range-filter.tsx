'use client';

import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RANGE_OPTIONS } from '@/lib/crm/dates';
import { SimpleSelect } from '../simple-select';
import { useUrlParams } from '../use-url-params';

export function RangeFilter({ range, from, to }: { range: string; from: string; to: string }) {
  const { set, pending } = useUrlParams();
  const [custom, setCustom] = useState(range === 'custom');
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <CalendarDays className="hidden size-4 text-slate-400 sm:block" aria-hidden />
      <SimpleSelect
        aria-label="Date range"
        className="w-44"
        value={custom ? 'custom' : range}
        onChange={(v) => {
          if (v === 'custom') {
            setCustom(true);
            return;
          }
          setCustom(false);
          set({ range: v === '30d' ? null : v, from: null, to: null });
        }}
        options={RANGE_OPTIONS.map((o) => ({ value: o.key, label: o.label }))}
      />
      {custom && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            set({ range: 'custom', from: f, to: t });
          }}
        >
          <Input type="date" aria-label="From" value={f} max={t || undefined} onChange={(e) => setF(e.target.value)} className="w-38 bg-white" required />
          <span className="text-sm text-slate-400">to</span>
          <Input type="date" aria-label="To" value={t} min={f || undefined} onChange={(e) => setT(e.target.value)} className="w-38 bg-white" required />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            Apply
          </Button>
        </form>
      )}
    </div>
  );
}
