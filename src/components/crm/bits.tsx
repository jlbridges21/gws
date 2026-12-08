'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { initials } from '@/lib/format';

/** Small "i" icon with an explanatory tooltip. */
export function InfoTip({ children, label = 'More information' }: { children: React.ReactNode; label?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<button type="button" aria-label={label} className="inline-flex size-4 items-center justify-center rounded-full text-slate-400 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-[#203056]" />}
      >
        <Info className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-64 text-left leading-snug">{children}</TooltipContent>
    </Tooltip>
  );
}

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-sky-50 text-sky-700 ring-sky-200',
  won: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  lost: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-xs font-medium capitalize ring-1 ring-inset', STATUS_STYLES[status] ?? 'bg-slate-50 text-slate-600 ring-slate-200', className)}>
      {status}
    </span>
  );
}

/** Neutral pill used for small labels (source, form, etc.). */
export function Pill({ children, tone = 'slate', className, title }: { children: React.ReactNode; tone?: 'slate' | 'amber' | 'navy' | 'emerald' | 'rose' | 'sky'; className?: string; title?: string }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700 ring-slate-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    navy: 'bg-[#203056]/[0.06] text-[#203056] ring-[#203056]/15',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200',
    sky: 'bg-sky-50 text-sky-700 ring-sky-200',
  } as const;
  return (
    <span title={title} className={cn('inline-flex h-5 max-w-full items-center gap-1 truncate rounded-full px-2 text-xs font-medium ring-1 ring-inset', tones[tone], className)}>
      {children}
    </span>
  );
}

export function StageDot({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ backgroundColor: color }} />;
}

export function MemberAvatar({ name, avatarUrl, size = 'sm', className }: { name: string | null; avatarUrl?: string | null; size?: 'xs' | 'sm' | 'md'; className?: string }) {
  const s = size === 'xs' ? 'size-5 text-[9px]' : size === 'sm' ? 'size-6 text-[10px]' : 'size-8 text-xs';
  if (!name) {
    return <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400', s, className)} title="Unassigned">–</span>;
  }
  if (avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={avatarUrl} alt="" title={name} referrerPolicy="no-referrer" className={cn('shrink-0 rounded-full object-cover', s, className)} />;
  }
  return (
    <span title={name} className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-[#203056]/10 font-semibold text-[#203056]', s, className)}>
      {initials(name)}
    </span>
  );
}

/** White panel with an optional title row. */
export function Panel({ title, description, actions, children, className, bodyClassName, id }: { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string; id?: string }) {
  return (
    <section id={id} className={cn('rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]', className)}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-slate-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

/** Link-based pagination that preserves the current search params. */
export function Pagination({ page, pageSize, total, param = 'page' }: { page: number; pageSize: number; total: number; param?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const href = (p: number) => {
    const next = new URLSearchParams(params.toString());
    if (p <= 1) next.delete(param);
    else next.set(param, String(p));
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const btn = 'inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 hover:bg-slate-50';
  const disabled = 'pointer-events-none opacity-40';
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3 pt-4 text-sm text-slate-500">
      <span>
        {start.toLocaleString()}–{end.toLocaleString()} of {total.toLocaleString()}
      </span>
      <div className="flex items-center gap-2">
        <Link href={href(page - 1)} className={cn(btn, page <= 1 && disabled)} aria-disabled={page <= 1} scroll={false}>
          <ChevronLeft className="size-4" /> Previous
        </Link>
        <span className="hidden sm:inline">
          Page {page} of {pages}
        </span>
        <Link href={href(page + 1)} className={cn(btn, page >= pages && disabled)} aria-disabled={page >= pages} scroll={false}>
          Next <ChevronRight className="size-4" />
        </Link>
      </div>
    </nav>
  );
}

/** Two-column label/value list used in info panels. */
export function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-900">{children || <span className="text-slate-400">—</span>}</dd>
    </div>
  );
}
