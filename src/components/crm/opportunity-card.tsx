'use client';

import Link from 'next/link';
import { ArrowRightLeft, MoreHorizontal, ExternalLink, UserRound, Check } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuGroup } from '@/components/ui/dropdown-menu';
import type { OpportunityListRow, Stage, TeamMemberLite } from '@/lib/crm/types';
import { memberName } from '@/lib/crm/types';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ageLabel } from '@/lib/crm/labels';
import { MemberAvatar, StageDot, StatusBadge } from './bits';

export function OpportunityCardBody({ o, member, dragging }: { o: OpportunityListRow; member: TeamMemberLite | null | undefined; dragging?: boolean }) {
  return (
    <div className={cn('min-w-0', dragging && 'pointer-events-none')}>
      <p className="truncate text-xs font-medium text-slate-500">{o.contact_name || o.contact_email || 'No contact'}</p>
      <p className="mt-0.5 line-clamp-2 text-sm font-medium text-slate-900">{o.name}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900 tabular-nums">{formatMoney(o.value_cents)}</span>
        <MemberAvatar name={member ? memberName(member) : null} avatarUrl={member?.avatar_url} size="xs" />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
        {o.status !== 'open' && <StatusBadge status={o.status} className="h-4 px-1.5 text-[10px]" />}
        {o.service && <span className="max-w-full truncate">{o.service}</span>}
        {o.source && <span className="max-w-[8rem] truncate">· {o.source}</span>}
        <span title="Age" className="ml-auto">
          {ageLabel(o.created_at)}
        </span>
      </div>
    </div>
  );
}

export function CardMenu({
  o,
  stages,
  members,
  onMove,
  onAssign,
}: {
  o: OpportunityListRow;
  stages: Stage[];
  members: TeamMemberLite[];
  onMove: (stageId: string) => void;
  onAssign: (memberId: string | null) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex size-6 items-center justify-center rounded-md text-slate-400 opacity-70 hover:bg-slate-100 hover:text-slate-700 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#203056]"
        aria-label={`Actions for ${o.name}`}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem render={<Link href={`/admin/opportunities/${o.id}`} />}>
          <ExternalLink /> Open
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ArrowRightLeft className="size-4" /> Move to stage…
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Move to</DropdownMenuLabel>
              {stages.map((s) => (
                <DropdownMenuItem key={s.id} disabled={s.id === o.stage_id} onClick={() => onMove(s.id)}>
                  <StageDot color={s.color} /> <span className="truncate">{s.name}</span>
                  {s.id === o.stage_id && <Check className="ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <UserRound className="size-4" /> Assign to…
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-52">
            <DropdownMenuItem onClick={() => onAssign(null)}>
              Unassigned {!o.assigned_to && <Check className="ml-auto" />}
            </DropdownMenuItem>
            {members.map((m) => (
              <DropdownMenuItem key={m.id} onClick={() => onAssign(m.id)}>
                <span className="truncate">{memberName(m)}</span>
                {o.assigned_to === m.id && <Check className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
