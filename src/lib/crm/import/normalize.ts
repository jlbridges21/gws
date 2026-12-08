import { fromZonedTime } from 'date-fns-tz';
import { normalizePhone } from '@/lib/phone';

/**
 * Lenient money parser for imported files: "$1,250.50", "1250", "USD 99.9", "1.234,56"? (no — US format only).
 * Returns integer cents, null for blank, or NaN when the value can't be understood.
 */
export function parseImportMoney(input: string | null | undefined): number | null {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  const negative = /^\(.*\)$/.test(raw) || raw.includes('-');
  const s = raw.replace(/[()]/g, '').replace(/[a-z$€£\s,]/gi, '').replace(/-/g, '');
  if (!/^\d*(\.\d+)?$/.test(s) || s === '' || s === '.') return Number.NaN;
  if (negative) return Number.NaN;
  const cents = Math.round(Number(s) * 100);
  if (!Number.isFinite(cents) || cents > 1e13) return Number.NaN;
  return cents;
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Parse an imported date/time. Naive values (no offset) are interpreted in the business
 * timezone. Supports ISO, "YYYY-MM-DD HH:mm[:ss]", "MM/DD/YYYY [h:mm[:ss] [AM|PM]]",
 * "Jan 5, 2024 [10:00 AM]" and "5 Jan 2024". Returns an ISO string, null for blank,
 * or "invalid".
 */
export function parseImportDate(input: string | null | undefined, tz: string, now = new Date()): string | null | 'invalid' {
  const raw = (input ?? '').trim();
  if (!raw) return null;
  let y: number, mo: number, d: number;
  let h = 0, mi = 0, se = 0;
  let rest = '';

  // Explicit offset / Z → trust it
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const t = new Date(raw);
    return check(t, now);
  }
  let m: RegExpMatchArray | null;
  if ((m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s]+(.*))?$/))) {
    y = +m[1]; mo = +m[2]; d = +m[3]; rest = m[4] ?? '';
  } else if ((m = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[\s,]+(.*))?$/))) {
    mo = +m[1]; d = +m[2]; y = +m[3]; rest = m[4] ?? '';
    if (y < 100) y += 2000;
  } else if ((m = raw.match(/^(?:[a-z]+,?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})(?:[\s,]+(?:at\s+)?(.*))?$/i))) {
    mo = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()];
    d = +m[2]; y = +m[3]; rest = m[4] ?? '';
  } else if ((m = raw.match(/^(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})(?:[\s,]+(.*))?$/i))) {
    d = +m[1]; mo = MONTHS[m[2].slice(0, 3).toLowerCase()]; y = +m[3]; rest = m[4] ?? '';
  } else {
    return 'invalid';
  }
  if (!mo || mo < 1 || mo > 12 || d < 1 || d > 31) return 'invalid';
  rest = rest.trim();
  if (rest) {
    const t = rest.match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(am|pm)?(?:\s*[a-z]{2,5})?$/i);
    if (!t) return 'invalid';
    h = +t[1]; mi = +t[2]; se = t[3] ? +t[3] : 0;
    const ap = t[4]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || mi > 59 || se > 59) return 'invalid';
  }
  // Reject impossible calendar dates such as Feb 30.
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return 'invalid';
  const local = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(se)}`;
  return check(fromZonedTime(local, tz), now);
}

function check(t: Date, now: Date): string | 'invalid' {
  if (Number.isNaN(t.getTime())) return 'invalid';
  if (t.getUTCFullYear() < 1990 || t.getTime() > now.getTime() + 86400000 * 2) return 'invalid';
  return t.toISOString();
}

/** Map exported statuses onto open / won / lost. "abandoned" counts as lost. */
export function parseImportStatus(input: string | null | undefined): 'open' | 'won' | 'lost' | null | 'invalid' {
  const s = (input ?? '').trim().toLowerCase();
  if (!s) return null;
  if (['open', 'active', 'in progress', 'pending', 'new'].includes(s)) return 'open';
  if (['won', 'closed won', 'closed-won', 'win', 'completed', 'paid'].includes(s)) return 'won';
  if (['lost', 'closed lost', 'closed-lost', 'abandoned', 'abandon', 'dead', 'cancelled', 'canceled'].includes(s)) return 'lost';
  return 'invalid';
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function normalizeImportEmail(input: string | null | undefined): { email: string | null; normalized: string | null; invalid: boolean } {
  const raw = (input ?? '').trim();
  if (!raw) return { email: null, normalized: null, invalid: false };
  // Some exports join multiple addresses; take the first.
  const first = raw.split(/[;,\s]+/).filter(Boolean)[0] ?? '';
  if (!EMAIL_RE.test(first)) return { email: null, normalized: null, invalid: true };
  return { email: first, normalized: first.toLowerCase(), invalid: false };
}

export function normalizeImportPhone(input: string | null | undefined): { phone: string | null; normalized: string | null; invalid: boolean } {
  const raw = (input ?? '').trim();
  if (!raw) return { phone: null, normalized: null, invalid: false };
  const n = normalizePhone(raw);
  return { phone: raw, normalized: n, invalid: !n };
}

export function splitName(full: string | null | undefined): { first: string | null; last: string | null } {
  const parts = (full ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: null, last: null };
  if (parts.length === 1) return { first: parts[0], last: null };
  return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] };
}

export const nameKey = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
