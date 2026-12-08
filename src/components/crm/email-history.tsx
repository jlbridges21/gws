import Link from 'next/link';
import { Mail } from 'lucide-react';
import { SentEmailPreviewButton } from '@/components/email/sent-email-preview';
import type { EmailHistoryRow } from '@/lib/crm/detail';
import { EMAIL_STATUS_TONES } from '@/lib/crm/labels';
import { formatDateTime } from '@/lib/format';
import { Pill } from './bits';

const SENT_STATES = new Set(['sent', 'delivered', 'bounced', 'complained', 'unconfirmed']);

export function EmailHistory({ rows, tz }: { rows: EmailHistoryRow[]; tz: string }) {
  if (rows.length === 0) return <p className="py-4 text-center text-sm text-slate-500">No emails yet.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((e) => {
        const when = e.sent_at ? `Sent ${formatDateTime(e.sent_at, tz)}` : e.status === 'scheduled' ? `Scheduled for ${formatDateTime(e.scheduled_for, tz)}` : formatDateTime(e.created_at, tz);
        return (
          <li key={e.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 gap-3">
              <Mail className="mt-0.5 size-4 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{e.subject ?? '(no subject)'}</p>
                <p className="truncate text-xs text-slate-500">
                  To {e.to_email} · {when}
                  {e.relatedLabel &&
                    (e.automation_id ? (
                      <>
                        {' · '}
                        <Link href={`/admin/automations/${e.automation_id}`} className="hover:text-[#203056] hover:underline">
                          {e.relatedLabel}
                        </Link>
                      </>
                    ) : (
                      ` · ${e.relatedLabel}`
                    ))}
                </p>
                {e.status_reason && ['canceled', 'suppressed', 'unconfirmed', 'failed'].includes(e.status) && <p className="text-xs text-slate-500">{e.status_reason}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
              <Pill tone={EMAIL_STATUS_TONES[e.status] ?? 'slate'} className="capitalize">
                {e.status}
              </Pill>
              {SENT_STATES.has(e.status) && <SentEmailPreviewButton jobId={e.id} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
