import { formatInTimeZone } from 'date-fns-tz';

export const DEFAULT_TZ = 'America/Chicago';

/** Integer cents -> "$1,250" (no cents when whole dollars). */
export function formatMoney(cents: number | null | undefined) {
  const v = (cents ?? 0) / 100;
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
}

/** "$1,250.50" / "1250.5" -> 125050 cents; null when invalid. */
export function parseMoneyToCents(input: string): number | null {
  const s = input.replace(/[$,\s]/g, '');
  if (s === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  const [d, c = ''] = s.split('.');
  return Number(d) * 100 + Number((c + '00').slice(0, 2));
}

export function formatDate(iso: string | null | undefined, tz = DEFAULT_TZ) {
  if (!iso) return '—';
  return formatInTimeZone(new Date(iso), tz, 'MMM d, yyyy');
}

export function formatDateTime(iso: string | null | undefined, tz = DEFAULT_TZ) {
  if (!iso) return '—';
  return formatInTimeZone(new Date(iso), tz, 'MMM d, yyyy h:mm a');
}

/** "3 min ago", "2 days ago", falling back to a date after a week. */
export function formatRelative(iso: string | null | undefined, tz = DEFAULT_TZ) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return formatDate(iso, tz);
}

export function initials(name: string | null | undefined) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}
