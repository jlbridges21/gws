/** Shapes returned by the CRM list functions (crm_contacts_page / crm_opportunities_page). */
export type ContactListRow = {
  id: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  source: string | null;
  assigned_to: string | null;
  created_at: string;
  last_activity_at: string;
  needs_review: boolean;
  archived_at: string | null;
  anonymized_at: string | null;
  opportunity_count: number;
  open_count: number;
};

export type OpportunityListRow = {
  id: string;
  name: string;
  value_cents: number;
  service: string | null;
  stage_id: string;
  status: 'open' | 'won' | 'lost';
  lost_reason: string | null;
  assigned_to: string | null;
  source: string | null;
  contact_id: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  created_at: string;
  closed_at: string | null;
  stage_changed_at: string;
  last_activity_at: string;
  position: number;
  needs_review: boolean;
};

export type Stage = { id: string; name: string; color: string; position: number; is_initial: boolean };
export type TeamMemberLite = { id: string; email: string; full_name: string | null; avatar_url: string | null };

export const memberName = (m: Pick<TeamMemberLite, 'email' | 'full_name'> | null | undefined) =>
  m ? m.full_name || m.email.split('@')[0] : 'Unassigned';

export const contactDisplayName = (c: { full_name?: string | null; first_name?: string | null; last_name?: string | null; email?: string | null; phone?: string | null } | null | undefined) =>
  c ? c.full_name || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || c.phone || 'Unnamed contact' : 'No contact';

export const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
] as const;
export type OppStatus = (typeof STATUS_OPTIONS)[number]['value'];

/** "open,won" -> ['open','won'] (defaults to open). */
export function parseStatuses(v: string | null | undefined): OppStatus[] {
  const s = (v ?? 'open').split(',').filter((x): x is OppStatus => x === 'open' || x === 'won' || x === 'lost');
  return s.length ? s : ['open'];
}
