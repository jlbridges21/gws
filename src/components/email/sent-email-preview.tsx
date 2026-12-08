'use client';
import { useState, useTransition } from 'react';
import { Eye, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/format';
import { getSentEmailAction, type SnapshotView } from '@/lib/email/actions';
import { EmailFrame } from './email-frame';
import { JobStatusBadge } from './status-badge';

/**
 * "Preview Email" button → modal showing the immutable snapshot (email_messages) for a job:
 * exactly what was submitted (or would have been submitted) to the email provider.
 */
export function SentEmailPreviewButton({ jobId, label = 'Preview Email' }: { jobId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<SnapshotView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const load = () =>
    start(async () => {
      setError(null);
      const r = await getSentEmailAction(jobId);
      if (r.ok) setData(r.data ?? null);
      else setError(r.error);
    });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen(true);
          load();
        }}
      >
        <Eye /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Email preview</DialogTitle>
            <DialogDescription>
              This is the exact content submitted to the email provider; individual inboxes may display it slightly differently.
            </DialogDescription>
          </DialogHeader>
          {pending && !data && (
            <div className="flex items-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" /> Loading…</div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {data && (
            <div className="grid gap-4">
              <dl className="grid gap-x-6 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-[auto_1fr]">
                <Row label="Status"><JobStatusBadge status={data.job.status} />{(data.job.statusReason || data.job.lastError) && <span className="ml-2 text-slate-500">{data.job.statusReason || data.job.lastError}</span>}</Row>
                {data.message ? (
                  <>
                    <Row label="From">{data.message.fromName} &lt;{data.message.fromEmail}&gt;</Row>
                    <Row label="To">{data.message.toEmail}</Row>
                    <Row label="Reply-to">{data.message.replyTo ?? '—'}</Row>
                    <Row label="Subject"><span className="font-medium text-slate-900">{data.message.subject}</span></Row>
                    {data.message.preheader && <Row label="Preview text">{data.message.preheader}</Row>}
                    <Row label={data.job.sentAt ? 'Sent' : 'Prepared'}>{formatDateTime(data.job.sentAt ?? data.message.createdAt)}{data.job.deliveredAt && <> · delivered {formatDateTime(data.job.deliveredAt)}</>}</Row>
                    <Row label="Provider ID">{data.job.providerMessageId ? <code className="text-xs">{data.job.providerMessageId}</code> : '—'}</Row>
                    <Row label="Template">{data.message.templateVersion ? `${data.message.templateVersion.templateName} · version ${data.message.templateVersion.version}` : 'One-off email'}</Row>
                  </>
                ) : (
                  <>
                    <Row label="To">{data.job.toEmail}</Row>
                    <Row label="Scheduled">{formatDateTime(data.job.scheduledFor)}</Row>
                  </>
                )}
              </dl>
              {data.message ? (
                <EmailFrame html={data.message.html} title={`Email: ${data.message.subject}`} />
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  This email hasn’t been prepared yet, so there’s nothing to preview. The content is created at the moment it’s sent.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-700">{children}</dd>
    </>
  );
}
