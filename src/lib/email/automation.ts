/** Pure automation helpers shared by the automation editor (browser) and its server actions. */
import type { EmailContent } from './compose';
import type { MergeContextKind } from './merge-fields';

export type WaitUnit = 'minutes' | 'hours' | 'days';
export type StoredStep =
  | { id: string; type: 'email'; templateId: string; templateVersionId: string; category: 'transactional' | 'promotional' }
  | { id: string; type: 'wait'; amount: number; unit: WaitUnit };

export type EditorStep =
  | { id: string; type: 'email'; templateId: string | null; content: EmailContent }
  | { id: string; type: 'wait'; amount: number; unit: WaitUnit };

export type TriggerType = 'form_submitted' | 'stage_entered' | 'manual';

export type AutomationForm = {
  id: string;
  name: string;
  triggerType: TriggerType;
  triggerFormKey: string | null;
  triggerStageId: string | null;
  allowReenrollment: boolean;
  cancelOnStageIds: string[];
  cancelOnWon: boolean;
  cancelOnLost: boolean;
  cancelOnArchived: boolean;
  steps: EditorStep[];
};

export const UNIT_MINUTES: Record<WaitUnit, number> = { minutes: 1, hours: 60, days: 1440 };
export const MAX_WAIT_MINUTES = 365 * 1440;

export function waitError(amount: number, unit: WaitUnit): string | null {
  if (!Number.isInteger(amount) || amount < 1) return 'Wait at least 1.';
  if (amount * UNIT_MINUTES[unit] > MAX_WAIT_MINUTES) return 'Waits can be at most 365 days.';
  return null;
}

export function mergeKindForTrigger(t: TriggerType): MergeContextKind {
  return t === 'form_submitted' ? 'automation_form' : 'automation';
}

function humanDuration(mins: number) {
  if (mins === 0) return 'immediately';
  const parts: string[] = [];
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d) parts.push(`${d} day${d === 1 ? '' : 's'}`);
  if (h) parts.push(`${h} hour${h === 1 ? '' : 's'}`);
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
  return parts.join(' ');
}

/** "Email 1 sends immediately · Email 2 sends 2 days later · …" */
export function scheduleSummary(steps: { type: string; amount?: number; unit?: WaitUnit }[]): string {
  const out: string[] = [];
  let sinceLast = 0;
  let n = 0;
  for (const s of steps) {
    if (s.type === 'wait') sinceLast += (s.amount ?? 0) * UNIT_MINUTES[s.unit ?? 'minutes'];
    else if (s.type === 'email') {
      n++;
      out.push(`Email ${n} sends ${n === 1 ? (sinceLast === 0 ? 'immediately' : `${humanDuration(sinceLast)} after enrollment`) : sinceLast === 0 ? 'right after' : `${humanDuration(sinceLast)} later`}`);
      sinceLast = 0;
    }
  }
  return out.length ? out.join(' · ') : 'No emails yet';
}

export function triggerSummary(a: { trigger_type: string; trigger_form_key: string | null; trigger_stage_id: string | null }, forms: Record<string, string>, stages: Record<string, string>) {
  if (a.trigger_type === 'form_submitted') return a.trigger_form_key ? `When “${forms[a.trigger_form_key] ?? a.trigger_form_key}” is submitted` : 'When any website form is submitted';
  if (a.trigger_type === 'stage_entered') return `When an opportunity enters “${(a.trigger_stage_id && stages[a.trigger_stage_id]) || 'a stage'}”`;
  return 'Manual enrollment only';
}

export const AUTOMATION_STATUS: Record<string, { label: string; className: string }> = {
  active: { label: 'Active', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-700 ring-slate-200' },
  disabled: { label: 'Off', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  archived: { label: 'Archived', className: 'bg-slate-100 text-slate-500 ring-slate-200' },
};

export const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi {{contact.first_name}},' }] }, { type: 'paragraph' }] };
