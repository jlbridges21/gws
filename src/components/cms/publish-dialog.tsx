'use client';

import { useState } from 'react';
import { AlertTriangle, Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Result = { ok: boolean; error?: string; fieldErrors?: Record<string, string> };

/** Confirmation step that guards against accidental publishing and shows validation problems. */
export function PublishDialog({ open, onOpenChange, draftName, onPublish }: { open: boolean; onOpenChange: (o: boolean) => void; draftName: string; onPublish: () => Promise<Result> }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setResult(null); onOpenChange(o); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish “{draftName}”?</DialogTitle>
          <DialogDescription>
            This replaces the live website at garrettwebbsolutions.com with this draft right away. The current live version is kept, so you can restore it later from Versions.
          </DialogDescription>
        </DialogHeader>
        {result && !result.ok && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4" /> {result.error}</p>
            {result.fieldErrors && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
                {Object.entries(result.fieldErrors).slice(0, 12).map(([k, v]) => <li key={k}>{v}</li>)}
              </ul>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const r = await onPublish();
              setBusy(false);
              setResult(r.ok ? null : r);
            }}
          >
            <Rocket /> {busy ? 'Publishing…' : 'Publish to live website'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
