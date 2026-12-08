/**
 * Import execution, independent of the database client.
 *
 * IMPORTANT: imports insert rows directly into contacts / opportunities / notes.
 * They deliberately do NOT go through submit_lead() or move_opportunity(), so an
 * import never queues notifications, never enrolls anyone in automations and never
 * fires stage-change automations. (Covered by tests/unit/crm/import-no-side-effects.test.ts.)
 */
import type { ContactDraft, OpportunityDraft } from './build';
import { nameKey } from './normalize';

export type ExistingContact = {
  id: string;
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
};

export type ExistingOpportunity = {
  id: string;
  external_id: string | null;
  contact_id: string | null;
  service: string | null;
  source: string | null;
  assigned_to: string | null;
  lost_reason: string | null;
};

export type ContactInsert = Omit<ContactDraft, 'note' | 'created_at'> & {
  id: string;
  import_batch_id: string;
  created_at?: string;
  last_activity_at?: string;
};

export type OpportunityInsert = {
  id: string;
  contact_id: string;
  name: string;
  value_cents: number;
  service: string | null;
  stage_id: string;
  status: 'open' | 'won' | 'lost';
  lost_reason: string | null;
  assigned_to: string | null;
  source: string | null;
  external_id: string | null;
  import_batch_id: string;
  created_at?: string;
  stage_changed_at?: string;
  closed_at: string | null;
  last_activity_at?: string;
  position: number;
};

export type NoteInsert = { contact_id: string | null; opportunity_id: string | null; body: string; author_id: string | null; created_at?: string };

export interface ImportStore {
  findContacts(q: { externalIds: string[]; emails: string[]; phones: string[]; names: string[] }): Promise<ExistingContact[]>;
  insertContacts(rows: ContactInsert[]): Promise<void>;
  updateContact(id: string, patch: Partial<ContactInsert>): Promise<void>;
  findOpportunities(externalIds: string[]): Promise<ExistingOpportunity[]>;
  insertOpportunities(rows: OpportunityInsert[]): Promise<void>;
  updateOpportunity(id: string, patch: Partial<OpportunityInsert>): Promise<void>;
  insertNotes(rows: NoteInsert[]): Promise<void>;
}

export type DuplicateMode = 'skip' | 'update_blanks';

export type RowInput<T> = { rowNumber: number; raw: Record<string, string>; draft: T };
export type RowError = { rowNumber: number; raw: Record<string, string>; error: string };
export type ChunkResult = { created: number; updated: number; skipped: number; contactsCreated: number; errors: RowError[] };

const errMsg = (e: unknown) => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e));

class ContactIndex {
  byExt = new Map<string, ExistingContact>();
  byEmail = new Map<string, ExistingContact>();
  byPhone = new Map<string, ExistingContact>();
  byName = new Map<string, ExistingContact[]>();
  add(c: ExistingContact) {
    if (c.external_id && !this.byExt.has(c.external_id)) this.byExt.set(c.external_id, c);
    if (c.email_normalized && !this.byEmail.has(c.email_normalized)) this.byEmail.set(c.email_normalized, c);
    if (c.phone_normalized && !this.byPhone.has(c.phone_normalized)) this.byPhone.set(c.phone_normalized, c);
    const nk = nameKey(c.full_name);
    if (nk) {
      const list = this.byName.get(nk) ?? [];
      if (!list.some((x) => x.id === c.id)) list.push(c);
      this.byName.set(nk, list);
    }
  }
  match(d: { external_id: string | null; email_normalized: string | null; phone_normalized: string | null }) {
    return (
      (d.external_id ? this.byExt.get(d.external_id) : undefined) ??
      (d.email_normalized ? this.byEmail.get(d.email_normalized) : undefined) ??
      (d.phone_normalized ? this.byPhone.get(d.phone_normalized) : undefined)
    );
  }
}

const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))];

const BLANK_FILL_KEYS = ['first_name', 'last_name', 'full_name', 'company', 'email', 'email_normalized', 'phone', 'phone_normalized', 'address', 'source', 'assigned_to', 'external_id'] as const;

function blankPatch(existing: ExistingContact, d: Omit<ContactDraft, 'note' | 'created_at'>): Partial<ContactInsert> {
  const patch: Partial<ContactInsert> = {};
  for (const k of BLANK_FILL_KEYS) {
    if ((existing[k] === null || existing[k] === '') && d[k]) (patch as Record<string, unknown>)[k] = d[k];
  }
  return patch;
}

/** Insert many rows; if the batch fails, retry one by one so a single bad row doesn't sink the chunk. */
async function insertResilient<T extends { id: string }>(
  rows: { row: T; input: RowInput<unknown> }[],
  insert: (rows: T[]) => Promise<void>,
  errors: RowError[],
): Promise<Set<string>> {
  const ok = new Set<string>();
  if (rows.length === 0) return ok;
  try {
    await insert(rows.map((r) => r.row));
    rows.forEach((r) => ok.add(r.row.id));
  } catch {
    for (const r of rows) {
      try {
        await insert([r.row]);
        ok.add(r.row.id);
      } catch (e) {
        errors.push({ rowNumber: r.input.rowNumber, raw: r.input.raw, error: `Couldn't save this row: ${errMsg(e)}` });
      }
    }
  }
  return ok;
}

export type ContactImportOptions = { batchId: string; duplicateMode: DuplicateMode; actorId: string | null; newId: () => string };

export async function importContactsChunk(store: ImportStore, opts: ContactImportOptions, rows: RowInput<ContactDraft>[]): Promise<ChunkResult> {
  const result: ChunkResult = { created: 0, updated: 0, skipped: 0, contactsCreated: 0, errors: [] };
  const existing = await store.findContacts({
    externalIds: uniq(rows.map((r) => r.draft.external_id)),
    emails: uniq(rows.map((r) => r.draft.email_normalized)),
    phones: uniq(rows.map((r) => r.draft.phone_normalized)),
    names: [],
  });
  const index = new ContactIndex();
  existing.forEach((c) => index.add(c));

  const inserts: { row: ContactInsert; input: RowInput<unknown> }[] = [];
  const notes: { contactId: string; body: string; created_at?: string }[] = [];

  for (const input of rows) {
    const { note, created_at, ...d } = input.draft;
    const match = index.match(d);
    if (match) {
      if (opts.duplicateMode === 'skip') {
        result.skipped++;
        continue;
      }
      const patch = blankPatch(match, d);
      // never steal an external id that already belongs to another contact
      if (patch.external_id && index.byExt.has(patch.external_id)) delete patch.external_id;
      if (Object.keys(patch).length === 0) {
        result.skipped++;
        continue;
      }
      try {
        await store.updateContact(match.id, patch);
        Object.assign(match, patch);
        index.add(match);
        result.updated++;
      } catch (e) {
        result.errors.push({ rowNumber: input.rowNumber, raw: input.raw, error: `Couldn't update the existing contact: ${errMsg(e)}` });
      }
      continue;
    }
    const id = opts.newId();
    const row: ContactInsert = {
      ...d,
      id,
      import_batch_id: opts.batchId,
      ...(created_at ? { created_at, last_activity_at: created_at } : {}),
    };
    inserts.push({ row, input });
    // later rows in the same file that match this one count as duplicates
    index.add({ ...d, id } as ExistingContact);
    if (note) notes.push({ contactId: id, body: note, created_at: created_at ?? undefined });
  }

  const ok = await insertResilient(inserts, (r) => store.insertContacts(r), result.errors);
  result.created += ok.size;
  result.contactsCreated = ok.size;
  const noteRows = notes.filter((n) => ok.has(n.contactId)).map((n) => ({ contact_id: n.contactId, opportunity_id: null, body: n.body, author_id: opts.actorId, ...(n.created_at ? { created_at: n.created_at } : {}) }));
  if (noteRows.length) await store.insertNotes(noteRows).catch(() => undefined);
  return result;
}

export type OpportunityImportOptions = {
  batchId: string;
  duplicateMode: DuplicateMode;
  actorId: string | null;
  newId: () => string;
  /** stage_key (normalised CSV text) -> stage id */
  stageMap: Record<string, string>;
  defaultStageId: string;
  createMissingContacts: boolean;
  defaultSource?: string | null;
};

export async function importOpportunitiesChunk(store: ImportStore, opts: OpportunityImportOptions, rows: RowInput<OpportunityDraft>[]): Promise<ChunkResult> {
  const result: ChunkResult = { created: 0, updated: 0, skipped: 0, contactsCreated: 0, errors: [] };

  const existingOpps = await store.findOpportunities(uniq(rows.map((r) => r.draft.external_id)));
  const oppByExt = new Map(existingOpps.filter((o) => o.external_id).map((o) => [o.external_id as string, o]));

  const contacts = await store.findContacts({
    externalIds: uniq(rows.map((r) => r.draft.contact.external_id)),
    emails: uniq(rows.map((r) => r.draft.contact.email_normalized)),
    phones: uniq(rows.map((r) => r.draft.contact.phone_normalized)),
    names: uniq(rows.map((r) => r.draft.contact.full_name)),
  });
  const index = new ContactIndex();
  contacts.forEach((c) => index.add(c));

  const seenExt = new Set<string>();
  const newContacts: { row: ContactInsert; input: RowInput<unknown> }[] = [];
  const oppInserts: { row: OpportunityInsert; input: RowInput<unknown> }[] = [];
  const notes: { oppId: string; contactId: string; body: string; created_at?: string }[] = [];

  for (const input of rows) {
    const d = input.draft;
    if (d.external_id && (seenExt.has(d.external_id) || oppByExt.has(d.external_id))) {
      const ex = oppByExt.get(d.external_id);
      if (opts.duplicateMode === 'update_blanks' && ex) {
        const patch: Partial<OpportunityInsert> = {};
        if (!ex.service && d.service) patch.service = d.service;
        if (!ex.source && d.source) patch.source = d.source;
        if (!ex.assigned_to && d.assigned_to) patch.assigned_to = d.assigned_to;
        if (!ex.lost_reason && d.lost_reason) patch.lost_reason = d.lost_reason;
        if (Object.keys(patch).length) {
          try {
            await store.updateOpportunity(ex.id, patch);
            Object.assign(ex, patch);
            result.updated++;
          } catch (e) {
            result.errors.push({ rowNumber: input.rowNumber, raw: input.raw, error: `Couldn't update the existing opportunity: ${errMsg(e)}` });
          }
          continue;
        }
      }
      result.skipped++;
      continue;
    }
    if (d.external_id) seenExt.add(d.external_id);

    // Resolve the contact: external id → email → phone → unique exact name.
    let contactId: string | undefined = index.match(d.contact)?.id;
    if (!contactId && d.contact.full_name) {
      const byName = index.byName.get(nameKey(d.contact.full_name)) ?? [];
      if (byName.length === 1) contactId = byName[0].id;
      else if (byName.length > 1 && !d.contact.email_normalized && !d.contact.phone_normalized) {
        result.errors.push({ rowNumber: input.rowNumber, raw: input.raw, error: `Several contacts are named "${d.contact.full_name}". Add an email or phone column to tell them apart.` });
        continue;
      }
    }
    if (!contactId) {
      if (!opts.createMissingContacts) {
        result.errors.push({ rowNumber: input.rowNumber, raw: input.raw, error: 'No matching contact found' });
        continue;
      }
      const id = opts.newId();
      const split = (d.contact.full_name ?? '').trim().split(/\s+/).filter(Boolean);
      const c: ContactInsert = {
        id,
        import_batch_id: opts.batchId,
        external_id: d.contact.external_id,
        first_name: split.length > 1 ? split.slice(0, -1).join(' ') : (split[0] ?? null),
        last_name: split.length > 1 ? split[split.length - 1] : null,
        full_name: d.contact.full_name,
        company: null,
        email: d.contact.email,
        email_normalized: d.contact.email_normalized,
        phone: d.contact.phone,
        phone_normalized: d.contact.phone_normalized,
        address: null,
        source: d.source ?? opts.defaultSource ?? null,
        assigned_to: d.assigned_to,
        ...(d.created_at ? { created_at: d.created_at, last_activity_at: d.created_at } : {}),
      };
      newContacts.push({ row: c, input });
      index.add({ ...c } as ExistingContact);
      contactId = id;
    }

    const stageId = (d.stage_key && opts.stageMap[d.stage_key]) || opts.defaultStageId;
    const id = opts.newId();
    const activity = d.closed_at ?? d.created_at ?? undefined;
    oppInserts.push({
      input,
      row: {
        id,
        contact_id: contactId,
        name: d.name,
        value_cents: d.value_cents,
        service: d.service,
        stage_id: stageId,
        status: d.status,
        lost_reason: d.lost_reason,
        assigned_to: d.assigned_to,
        source: d.source ?? opts.defaultSource ?? null,
        external_id: d.external_id,
        import_batch_id: opts.batchId,
        closed_at: d.closed_at,
        position: 0,
        ...(d.created_at ? { created_at: d.created_at, stage_changed_at: d.created_at } : {}),
        ...(activity ? { last_activity_at: activity } : {}),
      },
    });
    if (d.note) notes.push({ oppId: id, contactId, body: d.note, created_at: d.created_at ?? undefined });
  }

  const okContacts = await insertResilient(newContacts, (r) => store.insertContacts(r), result.errors);
  result.contactsCreated = okContacts.size;
  const failedContactIds = new Set(newContacts.filter((c) => !okContacts.has(c.row.id)).map((c) => c.row.id));
  const ready = oppInserts.filter((o) => {
    if (failedContactIds.has(o.row.contact_id)) {
      if (!result.errors.some((e) => e.rowNumber === o.input.rowNumber)) {
        result.errors.push({ rowNumber: o.input.rowNumber, raw: o.input.raw, error: "The contact for this row couldn't be created" });
      }
      return false;
    }
    return true;
  });
  const okOpps = await insertResilient(ready, (r) => store.insertOpportunities(r), result.errors);
  result.created = okOpps.size;
  const noteRows = notes
    .filter((n) => okOpps.has(n.oppId))
    .map((n) => ({ contact_id: n.contactId, opportunity_id: n.oppId, body: n.body, author_id: opts.actorId, ...(n.created_at ? { created_at: n.created_at } : {}) }));
  if (noteRows.length) await store.insertNotes(noteRows).catch(() => undefined);
  return result;
}
