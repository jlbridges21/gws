'use client';

import { Button } from '@/components/ui/button';
import { ACTIVITY_GROUPS } from '@/lib/crm/activity-types';
import type { TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { cn } from '@/lib/utils';
import { SimpleSelect } from './simple-select';
import { useUrlParams } from './use-url-params';

export function ActivityFilters({ members }: { members: TeamMemberLite[] }) {
  const { params, set, pending } = useUrlParams();
  const any = ['group', 'actor'].some((k) => params.get(k));
  return (
    <div className={cn('mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center', pending && 'opacity-70')}>
      <SimpleSelect
        aria-label="Type"
        className="sm:w-52"
        value={params.get('group') ?? ''}
        onChange={(v) => set({ group: v || null })}
        options={[{ value: '', label: 'All activity' }, ...ACTIVITY_GROUPS.map((g) => ({ value: g.key, label: g.label }))]}
      />
      <SimpleSelect
        aria-label="Done by"
        className="sm:w-52"
        value={params.get('actor') ?? ''}
        onChange={(v) => set({ actor: v || null })}
        options={[
          { value: '', label: 'Anyone' },
          { value: 'system', label: 'System' },
          { value: 'visitor', label: 'Website visitors' },
          ...members.map((m) => ({ value: m.id, label: memberName(m) })),
        ]}
      />
      {any && (
        <Button variant="ghost" size="sm" onClick={() => set({ group: null, actor: null })}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
