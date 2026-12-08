'use client';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { previewEmailAction, type ContactHit, type PreviewResult } from '@/lib/email/actions';
import type { EmailContent } from '@/lib/email/compose';
import type { MergeContextKind } from '@/lib/email/merge-fields';
import { ContactPicker } from './contact-picker';
import { EmailFrame } from './email-frame';

/** Preview of a draft email, rendered server-side through the same pipeline used for sending. */
export function EmailPreviewModal({
  open,
  onOpenChange,
  content,
  mergeKind,
  sampleTo,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  content: EmailContent;
  mergeKind: MergeContextKind;
  /** shown as the recipient for sample previews (e.g. a team member for notifications) */
  sampleTo?: string;
}) {
  const [contact, setContact] = useState<ContactHit | null>(null);
  const [picking, setPicking] = useState(false);
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (c: ContactHit | null) => {
      setLoading(true);
      setError(null);
      const r = await previewEmailAction({ content, mergeKind, contactId: c?.id ?? null, to: sampleTo ?? null });
      setLoading(false);
      if (r.ok && r.data) setResult(r.data);
      else if (!r.ok) setError(r.error);
    },
    [content, mergeKind, sampleTo],
  );

  // Render (again) each time the modal opens, with whatever is in the editor right now.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    previewEmailAction({ content, mergeKind, contactId: contact?.id ?? null, to: sampleTo ?? null }).then((r) => {
      if (!alive) return;
      setLoading(false);
      if (r.ok && r.data) {
        setResult(r.data);
        setError(null);
      } else if (!r.ok) setError(r.error);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const canUseContact = mergeKind !== 'system';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Preview email
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              {contact ? `Preview as ${contact.name} — not sent` : 'Sample preview — not sent'}
            </span>
          </DialogTitle>
          <DialogDescription>Rendered exactly as it will be sent. Inboxes may display it slightly differently.</DialogDescription>
        </DialogHeader>

        {canUseContact && (
          <div className="flex flex-wrap items-center gap-2">
            {contact ? (
              <>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-sm"><UserRound className="size-3.5" /> {contact.name}</span>
                <Button size="sm" variant="ghost" onClick={() => { setContact(null); void load(null); }}><X /> Use sample data</Button>
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setPicking((p) => !p)}><UserRound /> Preview as contact…</Button>
            )}
          </div>
        )}
        {picking && !contact && (
          <ContactPicker
            onPick={(c) => {
              setContact(c);
              setPicking(false);
              void load(c);
            }}
          />
        )}

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        {loading && !result && <div className="flex items-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" /> Rendering…</div>}
        {result && (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            <dl className="mb-3 grid gap-x-6 gap-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-slate-500">From</dt><dd className="text-slate-700">{result.fromName} &lt;{result.fromEmail}&gt;</dd>
              <dt className="text-slate-500">To</dt><dd className="text-slate-700">{result.to}</dd>
              <dt className="text-slate-500">Reply-to</dt><dd className="text-slate-700">{result.replyTo ?? '—'}</dd>
              <dt className="text-slate-500">Subject</dt><dd className="font-medium text-slate-900">{result.subject}</dd>
              <dt className="text-slate-500">Preview text</dt><dd className="text-slate-700">{result.preheader || '—'}</dd>
            </dl>
            <EmailFrame html={result.html} title={`Preview: ${result.subject}`} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
