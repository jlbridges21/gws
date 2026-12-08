import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Simple previous/next pagination for server-rendered lists. `base` may already contain a query string. */
export function Pager({ page, total, base, pageSize = 25 }: { page: number; total: number; base: string; pageSize?: number }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return <p className="mt-3 text-xs text-slate-500">{total} total</p>;
  const href = (p: number) => `${base}${base.includes('?') ? '&' : '?'}page=${p}`;
  const cls = 'inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-sm hover:bg-slate-50';
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
      <span>Page {page} of {pages} · {total} total</span>
      <div className="flex gap-2">
        {page > 1 ? <Link className={cls} href={href(page - 1)}><ChevronLeft className="size-4" /> Previous</Link> : <span className={cn(cls, 'opacity-40')}><ChevronLeft className="size-4" /> Previous</span>}
        {page < pages ? <Link className={cls} href={href(page + 1)}>Next <ChevronRight className="size-4" /></Link> : <span className={cn(cls, 'opacity-40')}>Next <ChevronRight className="size-4" /></span>}
      </div>
    </div>
  );
}
