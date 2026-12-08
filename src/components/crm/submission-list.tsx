import Link from 'next/link';
import { FileText, Paperclip } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import { formLabel, MATCH_STATUS_LABELS } from '@/lib/crm/labels';
import { isAnonymizedData, snapshotLabels, submissionFields, submissionFiles } from '@/lib/crm/submissions';
import { Pill } from './bits';

export type SubmissionRow = {
  id: string;
  form_key: string;
  data: unknown;
  form_snapshot: unknown;
  source_page: string | null;
  referrer: string | null;
  utm: unknown;
  match_status: string;
  is_test: boolean;
  created_at: string;
  opportunity_id: string | null;
};

export function SubmissionList({ rows, fileUrls, tz, emptyText = 'No website form submissions.' }: { rows: SubmissionRow[]; fileUrls: Record<string, string>; tz: string; emptyText?: string }) {
  if (rows.length === 0) return <p className="py-4 text-center text-sm text-slate-500">{emptyText}</p>;
  return (
    <ul className="space-y-4">
      {rows.map((s) => {
        const fields = submissionFields(s.data, s.form_snapshot);
        const files = submissionFiles(s.data);
        const name = snapshotLabels(s.form_snapshot).formName ?? formLabel(s.form_key);
        const utm = s.utm && typeof s.utm === 'object' ? Object.entries(s.utm as Record<string, unknown>).filter(([, v]) => v) : [];
        const match = MATCH_STATUS_LABELS[s.match_status];
        return (
          <li key={s.id} className="rounded-lg border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="size-4 text-slate-400" />
                <span className="truncate text-sm font-medium text-slate-900">{name}</span>
                {s.is_test && <Pill tone="sky">Test</Pill>}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                {match && <Pill tone={match.tone}>{match.label}</Pill>}
                <time dateTime={s.created_at}>{formatDateTime(s.created_at, tz)}</time>
              </div>
            </div>
            <div className="px-3 py-2">
              {isAnonymizedData(s.data) ? (
                <p className="py-1 text-sm text-slate-500 italic">The submitted details were deleted at the customer’s request.</p>
              ) : fields.length === 0 ? (
                <p className="py-1 text-sm text-slate-500">No field values were recorded.</p>
              ) : (
                <dl className="divide-y divide-slate-100">
                  {fields.map((f) => (
                    <div key={f.id} className="grid gap-1 py-1.5 text-sm sm:grid-cols-[10rem_1fr] sm:gap-3">
                      <dt className="text-slate-500">{f.label}</dt>
                      <dd className="break-words whitespace-pre-wrap text-slate-900">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {files.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {files.map((p, i) =>
                    fileUrls[p] ? (
                      <a key={p} href={fileUrls[p]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-[#203056] hover:bg-slate-50">
                        <Paperclip className="size-3" /> {p.split('/').pop() || `File ${i + 1}`}
                      </a>
                    ) : (
                      <span key={p} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-400">
                        <Paperclip className="size-3" /> File unavailable
                      </span>
                    ),
                  )}
                </div>
              )}
              <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2 text-xs text-slate-500">
                <div>
                  <dt className="inline">Page: </dt>
                  <dd className="inline text-slate-700">{s.source_page || '—'}</dd>
                </div>
                {s.referrer && (
                  <div className="max-w-full truncate">
                    <dt className="inline">Came from: </dt>
                    <dd className="inline text-slate-700">{s.referrer}</dd>
                  </div>
                )}
                {utm.map(([k, v]) => (
                  <div key={k}>
                    <dt className="inline">{k.replace('utm_', 'UTM ')}: </dt>
                    <dd className="inline text-slate-700">{String(v)}</dd>
                  </div>
                ))}
                {s.opportunity_id && (
                  <div>
                    <Link href={`/admin/opportunities/${s.opportunity_id}`} className="text-[#203056] hover:underline">
                      View opportunity
                    </Link>
                  </div>
                )}
              </dl>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
