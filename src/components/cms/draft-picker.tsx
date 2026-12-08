'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { VersionBadge } from './version-badge';

export type DraftOption = { id: string; name: string };

/** Switch which draft is being edited (kept in the URL as ?version=). */
export function DraftPicker({ drafts, current }: { drafts: DraftOption[]; current: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">Draft</span>
      <VersionBadge status="draft" />
      <select
        className="h-8 max-w-56 rounded-lg border border-input bg-white px-2 text-sm font-medium"
        value={current ?? ''}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          p.set('version', e.target.value);
          router.push(`?${p.toString()}`);
        }}
      >
        {drafts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </label>
  );
}
