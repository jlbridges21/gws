import { cn } from '@/lib/utils';

export const JOB_STATUS: Record<string, { label: string; className: string; help: string }> = {
  scheduled: { label: 'Scheduled', className: 'bg-slate-100 text-slate-700 ring-slate-200', help: 'Waiting to be sent.' },
  processing: { label: 'Processing', className: 'bg-blue-50 text-blue-700 ring-blue-200', help: 'Being sent right now.' },
  sent: { label: 'Sent', className: 'bg-sky-50 text-sky-700 ring-sky-200', help: 'Accepted by the email provider. Delivery to the inbox is not confirmed yet.' },
  delivered: { label: 'Delivered', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200', help: 'The recipient’s mail server accepted the email.' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 ring-red-200', help: 'The email could not be sent.' },
  bounced: { label: 'Bounced', className: 'bg-red-50 text-red-700 ring-red-200', help: 'The recipient’s mail server rejected the email.' },
  complained: { label: 'Complained', className: 'bg-orange-50 text-orange-700 ring-orange-200', help: 'The recipient marked the email as spam.' },
  canceled: { label: 'Canceled', className: 'bg-slate-100 text-slate-500 ring-slate-200', help: 'Canceled before it was sent.' },
  suppressed: { label: 'Suppressed', className: 'bg-amber-50 text-amber-800 ring-amber-200', help: 'Intentionally not sent (see reason).' },
  unconfirmed: { label: 'Delivery unconfirmed', className: 'bg-amber-50 text-amber-800 ring-amber-200', help: 'We could not confirm whether the provider accepted this email. Check before resending.' },
};

export function JobStatusBadge({ status, className }: { status: string; className?: string }) {
  const s = JOB_STATUS[status] ?? { label: status, className: 'bg-slate-100 text-slate-700 ring-slate-200', help: '' };
  return (
    <span title={s.help} className={cn('inline-flex h-5 items-center whitespace-nowrap rounded-full px-2 text-xs font-medium ring-1 ring-inset', s.className, className)}>
      {status === 'sent' ? 'Sent (accepted by provider)' : s.label}
    </span>
  );
}

export const KIND_LABEL: Record<string, string> = {
  notification: 'Team notification',
  automation: 'Automation',
  test: 'Test',
  invitation: 'Invitation',
  manual: 'System',
};
