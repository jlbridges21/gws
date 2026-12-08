import { z } from 'zod';
import { normalizePhone } from '@/lib/phone';
import { parseMoneyToCents } from '@/lib/format';

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((s) => (s === '' ? null : s))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const uuidOrNull = z
  .union([z.uuid(), z.literal(''), z.null(), z.undefined()])
  .transform((v) => (v ? v : null));

export const contactInputSchema = z
  .object({
    first_name: optText(100),
    last_name: optText(100),
    company: optText(200),
    email: z
      .string()
      .trim()
      .max(320)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid email address'),
    phone: z
      .string()
      .trim()
      .max(40)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || normalizePhone(v) !== null, 'Enter a valid phone number'),
    address: optText(500),
    source: optText(120),
    assigned_to: uuidOrNull,
  })
  .refine((c) => c.first_name || c.last_name || c.email || c.phone || c.company, {
    message: 'Add at least a name, email or phone',
    path: ['first_name'],
  });

export type ContactInput = z.input<typeof contactInputSchema>;

/** DB column values derived from validated contact input. */
export function contactColumns(c: z.output<typeof contactInputSchema>) {
  const full = [c.first_name, c.last_name].filter(Boolean).join(' ') || null;
  return {
    first_name: c.first_name,
    last_name: c.last_name,
    full_name: full,
    company: c.company,
    email: c.email,
    email_normalized: c.email ? c.email.toLowerCase() : null,
    phone: c.phone,
    phone_normalized: normalizePhone(c.phone),
    address: c.address,
    source: c.source,
    assigned_to: c.assigned_to,
  };
}

export const moneySchema = z
  .string()
  .trim()
  .max(20)
  .optional()
  .transform((v) => parseMoneyToCents(v ?? ''))
  .refine((v): v is number => v !== null, 'Enter an amount like 1,250 or 1250.50');

export const opportunityInputSchema = z.object({
  name: z.string().trim().min(1, 'Give the opportunity a name').max(200),
  value: moneySchema,
  service: optText(200),
  stage_id: z.uuid('Choose a stage'),
  assigned_to: uuidOrNull,
  source: optText(120),
});

export const newContactInlineSchema = z.object({
  first_name: optText(100),
  last_name: optText(100),
  email: contactInputSchema.shape.email,
  phone: contactInputSchema.shape.phone,
});

/** Turn zod issues into { field: message } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) {
    const k = i.path.map(String).join('.') || 'form';
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
