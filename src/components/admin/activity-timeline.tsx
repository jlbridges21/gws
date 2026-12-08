import Link from 'next/link';
import { Bot, FileText, Globe, KanbanSquare, Mail, Upload, User, Users, Workflow, Activity as ActivityIcon } from 'lucide-react';
import { formatDateTime, formatRelative } from '@/lib/format';
import { activityEntityHref, activityGroupOf } from '@/lib/crm/activity-types';
import { cn } from '@/lib/utils';

export type ActivityEntry = {
  id: number;
  type: string;
  summary: string;
  created_at: string;
  actor_type: string;
  actor_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  contact_id: string | null;
  opportunity_id: string | null;
};

const GROUP_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  leads: FileText,
  contacts: User,
  opportunities: KanbanSquare,
  website: Globe,
  email: Mail,
  automations: Workflow,
  team: Users,
  imports: Upload,
};

const GROUP_TONE: Record<string, string> = {
  leads: 'bg-sky-50 text-sky-600',
  contacts: 'bg-slate-100 text-slate-600',
  opportunities: 'bg-[#203056]/[0.07] text-[#203056]',
  website: 'bg-violet-50 text-violet-600',
  email: 'bg-amber-50 text-amber-700',
  automations: 'bg-emerald-50 text-emerald-700',
  team: 'bg-slate-100 text-slate-600',
  imports: 'bg-slate-100 text-slate-600',
};

export function actorLabel(e: Pick<ActivityEntry, 'actor_type' | 'actor_id'>, actors: Record<string, string>) {
  if (e.actor_type === 'user' && e.actor_id) return actors[e.actor_id] ?? 'A team member';
  if (e.actor_type === 'visitor') return 'Website visitor';
  return 'System';
}

/**
 * Reusable vertical activity timeline (contact & opportunity pages, dashboard).
 * `actors` maps team member id -> display name. `showLinks` adds a link to the related record.
 */
export function ActivityTimeline({
  entries,
  actors,
  tz,
  showLinks = false,
  emptyText = 'No activity yet.',
  className,
}: {
  entries: ActivityEntry[];
  actors: Record<string, string>;
  tz: string;
  showLinks?: boolean;
  emptyText?: string;
  className?: string;
}) {
  if (entries.length === 0) return <p className={cn('py-6 text-center text-sm text-slate-500', className)}>{emptyText}</p>;
  return (
    <ol className={cn('relative', className)}>
      {entries.map((e, i) => {
        const g = activityGroupOf(e.type);
        const Icon = g ? GROUP_ICON[g.key] : e.actor_type === 'system' ? Bot : ActivityIcon;
        const href = showLinks ? activityEntityHref(e) : null;
        return (
          <li key={e.id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < entries.length - 1 && <span aria-hidden className="absolute top-8 bottom-0 left-[13px] w-px bg-slate-200" />}
            <span className={cn('relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full', g ? GROUP_TONE[g.key] : 'bg-slate-100 text-slate-500')}>
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm text-slate-900">
                {href ? (
                  <Link href={href} className="hover:text-[#203056] hover:underline">
                    {e.summary}
                  </Link>
                ) : (
                  e.summary
                )}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {actorLabel(e, actors)} · <time dateTime={e.created_at} title={formatDateTime(e.created_at, tz)}>{formatRelative(e.created_at, tz)}</time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
