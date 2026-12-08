'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { saveBusinessSettings } from './actions';

export function TimezoneForm({ initial, options }: { initial: string; options: string[] }) {
  const [tz, setTz] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <select
        aria-label="Business timezone"
        value={tz}
        onChange={(e) => setTz(e.target.value)}
        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-white px-2 text-sm"
      >
        {options.map((o) => <option key={o} value={o}>{o.replaceAll('_', ' ')}</option>)}
      </select>
      <Button disabled={pending || tz === initial} onClick={() => start(async () => {
        const r = await saveBusinessSettings({ timezone: tz });
        if (r.ok) toast.success('Timezone saved'); else toast.error(r.error);
      })}>Save</Button>
    </div>
  );
}
