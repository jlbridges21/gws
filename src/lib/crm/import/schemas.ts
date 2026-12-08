import { z } from 'zod';

const s = (max: number) => z.string().max(max).nullable();
const iso = z.iso.datetime({ offset: true }).nullable();
const uuidN = z.uuid().nullable();

export const contactDraftSchema = z.object({
  external_id: s(200),
  first_name: s(200),
  last_name: s(200),
  full_name: s(300),
  company: s(300),
  email: s(320),
  email_normalized: s(320),
  phone: s(60),
  phone_normalized: s(30),
  address: s(500),
  source: s(120),
  assigned_to: uuidN,
  created_at: iso,
  note: s(10100),
});

export const opportunityDraftSchema = z.object({
  external_id: s(200),
  name: z.string().min(1).max(200),
  value_cents: z.number().int().min(0).max(1e13),
  stage_key: z.string().max(200),
  status: z.enum(['open', 'won', 'lost']),
  lost_reason: s(500),
  assigned_to: uuidN,
  source: s(120),
  service: s(200),
  created_at: iso,
  closed_at: iso,
  note: s(10100),
  contact: z.object({
    external_id: s(200),
    full_name: s(300),
    email: s(320),
    email_normalized: s(320),
    phone: s(60),
    phone_normalized: s(30),
  }),
});

const raw = z.record(z.string(), z.string().max(20000));

export const chunkSchema = z.object({
  batchId: z.uuid(),
  rows: z.array(z.object({ rowNumber: z.number().int().min(1), raw, draft: z.unknown() })).max(250),
  invalid: z.array(z.object({ rowNumber: z.number().int().min(1), raw, error: z.string().max(2000) })).max(250),
});

export const startSchema = z.object({
  kind: z.enum(['contacts', 'opportunities']),
  filename: z.string().max(255),
  totalRows: z.number().int().min(0).max(200000),
  mapping: z.record(z.string(), z.string().max(300).nullable()),
  duplicateMode: z.enum(['skip', 'update_blanks']),
  createMissingContacts: z.boolean(),
  /** csv stage key -> existing stage id, or "new" to create a stage with that name */
  stageMapping: z.record(z.string().max(200), z.string().max(64)).default({}),
  stageLabels: z.record(z.string().max(200), z.string().max(200)).default({}),
});
export type StartImportInput = z.input<typeof startSchema>;
