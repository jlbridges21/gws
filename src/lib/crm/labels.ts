/** Human-friendly labels for stable keys used across the CRM. */
const FORM_LABELS: Record<string, string> = {
  quick_quote: 'Quick quote form',
  free_quote: 'Free quote form',
  contact: 'Contact form',
};

export function formLabel(key: string | null | undefined): string {
  if (!key) return 'Unknown form';
  if (FORM_LABELS[key]) return FORM_LABELS[key];
  const s = key.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const MATCH_STATUS_LABELS: Record<string, { label: string; tone: 'slate' | 'emerald' | 'amber' | 'sky' }> = {
  new_contact: { label: 'New contact', tone: 'sky' },
  matched: { label: 'Matched existing contact', tone: 'emerald' },
  conflict: { label: 'Needs review', tone: 'amber' },
  manual: { label: 'Manually linked', tone: 'slate' },
};

export const EMAIL_STATUS_TONES: Record<string, 'slate' | 'emerald' | 'amber' | 'rose' | 'sky' | 'navy'> = {
  scheduled: 'sky',
  processing: 'sky',
  sent: 'navy',
  delivered: 'emerald',
  failed: 'rose',
  bounced: 'rose',
  complained: 'rose',
  canceled: 'slate',
  suppressed: 'slate',
  unconfirmed: 'amber',
};

export const ENROLLMENT_TONES: Record<string, 'emerald' | 'slate' | 'sky'> = {
  active: 'sky',
  completed: 'emerald',
  canceled: 'slate',
};

export function memberMapOf(members: { id: string; email: string; full_name: string | null }[]): Record<string, string> {
  return Object.fromEntries(members.map((m) => [m.id, m.full_name || m.email.split('@')[0]]));
}

/** Compact age of a record: "Today", "5d", "3mo", "2y". */
export function ageLabel(iso: string, now = new Date()) {
  const d = Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return 'Today';
  if (d < 30) return `${d}d`;
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}
