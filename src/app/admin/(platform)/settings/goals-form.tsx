'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveGrowthSettings } from './integrations/actions';

const TARGETS = [[5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours'], [240, '4 hours'], [1440, '24 hours']] as const;

export function GoalsForm({ goalDollars, minutes }: { goalDollars: number | null; minutes: number }) {
  const [goal, setGoal] = useState(goalDollars ? goalDollars.toLocaleString('en-US') : '');
  const [mins, setMins] = useState(minutes);
  const [busy, start] = useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveGrowthSettings({ annualGoal: goal, speedToLeadMinutes: mins }); if (r.ok) toast.success('Goals saved'); else toast.error(r.error); }); }}>
      <div className="space-y-1.5">
        <Label htmlFor="goal">Yearly revenue goal</Label>
        <div className="relative"><span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">$</span><Input id="goal" inputMode="numeric" className="pl-6" placeholder="1,000,000" value={goal} onChange={(e) => setGoal(e.target.value)} /></div>
        <p className="text-xs text-slate-500">The dashboard shows whether you’re on pace and how many jobs it takes to get there.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mins">Respond to new leads within</Label>
        <select id="mins" value={mins} onChange={(e) => setMins(Number(e.target.value))} className="h-9 w-full rounded-md border border-input bg-white px-2 text-sm">
          {TARGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <p className="text-xs text-slate-500">Leads waiting longer are flagged in red on the dashboard.</p>
      </div>
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save goals'}</Button>
    </form>
  );
}
