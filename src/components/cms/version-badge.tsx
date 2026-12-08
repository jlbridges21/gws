import { cn } from '@/lib/utils';
import type { VersionStatus } from '@/lib/cms/versions';

const STYLES: Record<VersionStatus, string> = {
  live: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  draft: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  previously_published: 'bg-slate-50 text-slate-600 ring-slate-500/20',
  archived: 'bg-slate-50 text-slate-400 ring-slate-400/20',
};
const LABEL: Record<VersionStatus, string> = { live: 'Live', draft: 'Draft', previously_published: 'Previously published', archived: 'Archived' };

export function VersionBadge({ status, className }: { status: VersionStatus; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STYLES[status], className)}>
      {status === 'live' && <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />}
      {LABEL[status]}
    </span>
  );
}
