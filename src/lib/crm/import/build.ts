import type { ColumnMapping } from './mapping';
import { nameKey, normalizeImportEmail, normalizeImportPhone, parseImportDate, parseImportMoney, parseImportStatus, splitName } from './normalize';

export type ContactDraft = {
  external_id: string | null;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  company: string | null;
  email: string | null;
  email_normalized: string | null;
  phone: string | null;
  phone_normalized: string | null;
  address: string | null;
  source: string | null;
  assigned_to: string | null;
  created_at: string | null;
  note: string | null;
};

export type OpportunityDraft = {
  external_id: string | null;
  name: string;
  value_cents: number;
  /** Raw stage text from the file; resolved through the stage mapping on the server. */
  stage_key: string;
  status: 'open' | 'won' | 'lost';
  lost_reason: string | null;
  assigned_to: string | null;
  source: string | null;
  service: string | null;
  created_at: string | null;
  closed_at: string | null;
  note: string | null;
  contact: {
    external_id: string | null;
    full_name: string | null;
    email: string | null;
    email_normalized: string | null;
    phone: string | null;
    phone_normalized: string | null;
  };
};

export type BuiltRow<T> = { rowNumber: number; raw: Record<string, string>; draft: T | null; errors: string[]; warnings: string[] };

export type BuildContext = {
  tz: string;
  /** Distinct raw "assigned" text (lower-cased) -> team member id or null. */
  memberMap: Record<string, string | null>;
  now?: Date;
};

const get = (rec: Record<string, string>, mapping: ColumnMapping, key: string) => {
  const h = mapping[key];
  if (!h) return '';
  return (rec[h] ?? '').trim();
};
const orNull = (s: string) => (s ? s : null);
const clip = (s: string | null, n: number) => (s && s.length > n ? s.slice(0, n) : s);

function joinNote(tags: string, notes: string): string | null {
  const parts: string[] = [];
  if (notes) parts.push(notes);
  if (tags) parts.push(`Tags: ${tags}`);
  return parts.length ? clip(`Imported note\n${parts.join('\n')}`, 10000) : null;
}

export function buildContactRow(rec: Record<string, string>, mapping: ColumnMapping, ctx: BuildContext, rowNumber: number): BuiltRow<ContactDraft> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const first = get(rec, mapping, 'first_name');
  const last = get(rec, mapping, 'last_name');
  let full = get(rec, mapping, 'full_name');
  if (!full && (first || last)) full = [first, last].filter(Boolean).join(' ');
  const split = !first && !last && full ? splitName(full) : { first: orNull(first), last: orNull(last) };

  const em = normalizeImportEmail(get(rec, mapping, 'email'));
  if (em.invalid) errors.push(`"${get(rec, mapping, 'email')}" is not a valid email address`);
  const ph = normalizeImportPhone(get(rec, mapping, 'phone'));
  if (ph.invalid) warnings.push('Phone number could not be verified; it was kept as written');

  if (!full && !em.email && !ph.phone) errors.push('Row has no name, email or phone');

  const addr = [get(rec, mapping, 'address'), get(rec, mapping, 'city'), [get(rec, mapping, 'state'), get(rec, mapping, 'postal_code')].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ');

  const created = parseImportDate(get(rec, mapping, 'created_at'), ctx.tz, ctx.now);
  if (created === 'invalid') errors.push(`Couldn't read the created date "${get(rec, mapping, 'created_at')}"`);

  const assignedRaw = nameKey(get(rec, mapping, 'assigned'));
  const assigned = assignedRaw ? (ctx.memberMap[assignedRaw] ?? null) : null;
  if (assignedRaw && !assigned) warnings.push(`"${get(rec, mapping, 'assigned')}" isn't matched to a team member; left unassigned`);

  const draft: ContactDraft = {
    external_id: clip(orNull(get(rec, mapping, 'external_id')), 200),
    first_name: clip(split.first, 200),
    last_name: clip(split.last, 200),
    full_name: clip(orNull(full), 300),
    company: clip(orNull(get(rec, mapping, 'company')), 300),
    email: em.email,
    email_normalized: em.normalized,
    phone: ph.phone,
    phone_normalized: ph.normalized,
    address: clip(orNull(addr), 500),
    source: clip(orNull(get(rec, mapping, 'source')), 120),
    assigned_to: assigned,
    created_at: created === 'invalid' ? null : created,
    note: joinNote(get(rec, mapping, 'tags'), get(rec, mapping, 'notes')),
  };
  return { rowNumber, raw: rec, draft: errors.length ? null : draft, errors, warnings };
}

export function buildOpportunityRow(rec: Record<string, string>, mapping: ColumnMapping, ctx: BuildContext, rowNumber: number): BuiltRow<OpportunityDraft> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const contactName = get(rec, mapping, 'contact_name');
  const service = get(rec, mapping, 'service');
  const name = get(rec, mapping, 'name') || [contactName, service].filter(Boolean).join(' — ');
  if (!name) errors.push('Row has no opportunity name or contact name');

  const valueRaw = get(rec, mapping, 'value');
  const cents = parseImportMoney(valueRaw);
  if (cents !== null && Number.isNaN(cents)) errors.push(`Couldn't read the value "${valueRaw}"`);

  const statusRaw = get(rec, mapping, 'status');
  const status = parseImportStatus(statusRaw);
  if (status === 'invalid') errors.push(`Unknown status "${statusRaw}" (expected open, won, lost or abandoned)`);

  const created = parseImportDate(get(rec, mapping, 'created_at'), ctx.tz, ctx.now);
  if (created === 'invalid') errors.push(`Couldn't read the created date "${get(rec, mapping, 'created_at')}"`);
  const closed = parseImportDate(get(rec, mapping, 'closed_at'), ctx.tz, ctx.now);
  if (closed === 'invalid') errors.push(`Couldn't read the closed date "${get(rec, mapping, 'closed_at')}"`);

  const em = normalizeImportEmail(get(rec, mapping, 'contact_email'));
  if (em.invalid) warnings.push('Contact email is not valid and was ignored');
  const ph = normalizeImportPhone(get(rec, mapping, 'contact_phone'));
  const contactExt = get(rec, mapping, 'contact_external_id');
  if (!contactExt && !em.email && !ph.phone && !contactName) errors.push('Row has no contact ID, email, phone or name to link a contact');

  const assignedRaw = nameKey(get(rec, mapping, 'assigned'));
  const assigned = assignedRaw ? (ctx.memberMap[assignedRaw] ?? null) : null;
  if (assignedRaw && !assigned) warnings.push(`"${get(rec, mapping, 'assigned')}" isn't matched to a team member; left unassigned`);

  const finalStatus = status === 'invalid' || status === null ? 'open' : status;
  const closedAt = finalStatus === 'open' ? null : closed === 'invalid' ? null : (closed ?? (created === 'invalid' ? null : created));

  const draft: OpportunityDraft = {
    external_id: clip(orNull(get(rec, mapping, 'external_id')), 200),
    name: clip(name, 200) ?? '',
    value_cents: cents === null || Number.isNaN(cents) ? 0 : cents,
    stage_key: nameKey(get(rec, mapping, 'stage')),
    status: finalStatus,
    lost_reason: finalStatus === 'lost' ? clip(orNull(get(rec, mapping, 'lost_reason')), 500) : null,
    assigned_to: assigned,
    source: clip(orNull(get(rec, mapping, 'source')), 120),
    service: clip(orNull(service), 200),
    created_at: created === 'invalid' ? null : created,
    closed_at: closedAt,
    note: joinNote(get(rec, mapping, 'tags'), get(rec, mapping, 'notes')),
    contact: {
      external_id: clip(orNull(contactExt), 200),
      full_name: clip(orNull(contactName), 300),
      email: em.email,
      email_normalized: em.normalized,
      phone: ph.phone,
      phone_normalized: ph.normalized,
    },
  };
  return { rowNumber, raw: rec, draft: errors.length ? null : draft, errors, warnings };
}

/** Distinct, normalised values of a mapped column (for stage / member mapping UIs). */
export function distinctValues(rows: Record<string, string>[], header: string | null | undefined): { key: string; label: string; count: number }[] {
  if (!header) return [];
  const m = new Map<string, { label: string; count: number }>();
  for (const r of rows) {
    const label = (r[header] ?? '').trim();
    const key = nameKey(label);
    if (!key) continue;
    const e = m.get(key);
    if (e) e.count++;
    else m.set(key, { label, count: 1 });
  }
  return [...m.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count);
}

/** Auto-match free-text "assigned" values to team members by email, full name or first name. */
export function suggestMemberMap(values: { key: string }[], members: { id: string; email: string; full_name: string | null }[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const v of values) {
    const k = v.key;
    const hit =
      members.find((m) => m.email.toLowerCase() === k) ??
      members.find((m) => nameKey(m.full_name) === k) ??
      members.find((m) => nameKey(m.email.split('@')[0]) === k) ??
      (() => {
        const byFirst = members.filter((m) => nameKey(m.full_name).split(' ')[0] === k);
        return byFirst.length === 1 ? byFirst[0] : undefined;
      })();
    out[k] = hit?.id ?? null;
  }
  return out;
}
