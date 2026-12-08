'use client';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveIntegrations } from '../actions';

export function IntegrationsForm({ initial }: { initial: { gaMeasurementId: string; gscVerification: string } }) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveIntegrations(v);
          if (r.ok) { setErrors({}); toast.success(r.message ?? 'Saved'); } else { setErrors(r.fieldErrors ?? {}); toast.error(r.error); }
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="ga">Google Analytics measurement ID</Label>
        <Input id="ga" placeholder="G-XXXXXXXXXX" value={v.gaMeasurementId} onChange={(e) => setV({ ...v, gaMeasurementId: e.target.value })} aria-invalid={!!errors.gaMeasurementId} />
        {errors.gaMeasurementId ? <p className="text-xs text-red-600">{errors.gaMeasurementId}</p> : <p className="text-xs text-slate-500">Found in Google Analytics → Admin → Data streams. Leave blank to turn analytics off.</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gsc">Search Console verification</Label>
        <Input id="gsc" placeholder='Paste the HTML tag or just its content value' value={v.gscVerification} onChange={(e) => setV({ ...v, gscVerification: e.target.value })} aria-invalid={!!errors.gscVerification} />
        {errors.gscVerification ? <p className="text-xs text-red-600">{errors.gscVerification}</p> : <p className="text-xs text-slate-500">Choose “HTML tag” as the verification method in Search Console.</p>}
      </div>
      <Button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
    </form>
  );
}
