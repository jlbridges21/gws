import { Skeleton } from '@/components/ui/skeleton';

export default function OpportunitiesLoading() {
  return (
    <div aria-busy="true" aria-label="Loading opportunities">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-2 h-4 w-72" />
        </div>
        <Skeleton className="h-8 w-72" />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="w-72 shrink-0 space-y-2 rounded-xl bg-slate-100/80 p-3">
            <Skeleton className="h-5 w-32 bg-slate-200" />
            {Array.from({ length: 3 - (i % 2) }).map((__, j) => (
              <Skeleton key={j} className="h-24 rounded-lg bg-white" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
