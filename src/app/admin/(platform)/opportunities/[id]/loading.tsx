import { Skeleton } from '@/components/ui/skeleton';

export default function OpportunityLoading() {
  return (
    <div aria-busy="true" aria-label="Loading opportunity">
      <Skeleton className="mb-4 h-4 w-28" />
      <div className="mb-6 flex items-start justify-between">
        <div>
          <Skeleton className="h-8 w-72" />
          <Skeleton className="mt-2 h-5 w-96" />
        </div>
        <Skeleton className="h-8 w-56" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-96 rounded-xl" />
        </div>
        <div className="space-y-6 lg:col-span-3">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
