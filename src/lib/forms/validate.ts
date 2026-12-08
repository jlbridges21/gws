import { z } from 'zod';
import { normalizePhone } from '@/lib/phone';
import { CORE_FIELD_IDS } from './contract';

/**
 * Minimal structural view of a website form definition (the full schema lives in
 * src/content/schema.ts). Parsed defensively so lead capture never depends on
 * presentation-only details.
 */
export const formFieldShape = z.object({
  id: z.string(),
  type: z.string(),
  label: z.string().default(''),
  required: z.boolean().default(false),
  enabled: z.boolean().default(true),
  options: z.array(z.union([z.string(), z.object({ value: z.string(), label: z.string().optional() })])).optional(),
  maxFiles: z.number().optional(),
});
export type FormFieldShape = z.infer<typeof formFieldShape>;

export const formDefinitionShape = z.object({
  formName: z.string().optional(),
  name: z.string().optional(),
  successMessage: z.string().optional(),
  fields: z.array(formFieldShape),
});
export type FormDefinitionShape = z.infer<typeof formDefinitionShape>;

const optionValues = (f: FormFieldShape) => (f.options ?? []).map((o) => (typeof o === 'string' ? o : o.value));

const MAX = { text: 200, email: 254, tel: 40, textarea: 5000, other: 500 };
const SAFE_TEXT = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
export const cleanText = (s: string, max: number) => s.replace(SAFE_TEXT, '').trim().slice(0, max);

export type ValidatedSubmission = {
  values: Record<string, string | string[]>;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  phoneNormalized: string | null;
  address: string | null;
  service: string | null;
  message: string | null;
};

/**
 * Validate submitted values against the published form definition.
 * Unknown field ids are dropped; option fields must use defined options.
 */
export function validateSubmission(def: FormDefinitionShape, fields: Record<string, unknown>):
  { ok: true; data: ValidatedSubmission } | { ok: false; fieldErrors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const values: Record<string, string | string[]> = {};

  for (const f of def.fields) {
    if (!f.enabled || f.type === 'file' || f.type === 'heading' || f.type === 'html') continue;
    const raw = fields[f.id];
    const isMulti = f.type === 'checkbox' || f.type === 'checkboxes' || f.type === 'multiselect';
    if (isMulti) {
      const arr = (Array.isArray(raw) ? raw : raw == null || raw === '' ? [] : [raw]).map((v) => cleanText(String(v), MAX.other)).filter(Boolean);
      const allowed = optionValues(f);
      if (allowed.length && arr.some((v) => !allowed.includes(v))) errors[f.id] = 'Please choose from the listed options.';
      if (f.required && arr.length === 0) errors[f.id] = `${f.label || 'This field'} is required.`;
      if (arr.length) values[f.id] = arr.slice(0, 50);
      continue;
    }
    if (f.type === 'address' && raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const parts = Object.values(raw as Record<string, unknown>).map((v) => cleanText(String(v ?? ''), MAX.text)).filter(Boolean);
      const joined = parts.join(', ');
      if (f.required && !joined) errors[f.id] = `${f.label || 'Address'} is required.`;
      if (joined) values[f.id] = joined;
      continue;
    }
    const max = f.type === 'textarea' ? MAX.textarea : f.type === 'email' ? MAX.email : f.type === 'tel' || f.type === 'phone' ? MAX.tel : MAX.text;
    const str = Array.isArray(raw) ? String(raw[0] ?? '') : typeof raw === 'string' ? raw : raw == null ? '' : String(raw);
    if (str.length > max * 2) { errors[f.id] = 'This is too long.'; continue; }
    const v = cleanText(str, max);
    if (f.required && !v) { errors[f.id] = `${f.label || 'This field'} is required.`; continue; }
    if (!v) continue;
    if (f.type === 'email' && !z.email().safeParse(v).success) { errors[f.id] = 'Please enter a valid email address.'; continue; }
    if ((f.type === 'tel' || f.type === 'phone') && !normalizePhone(v)) { errors[f.id] = 'Please enter a valid phone number.'; continue; }
    if ((f.type === 'select' || f.type === 'radio') && optionValues(f).length && !optionValues(f).includes(v)) { errors[f.id] = 'Please choose from the listed options.'; continue; }
    values[f.id] = v;
  }

  if (Object.keys(errors).length) return { ok: false, fieldErrors: errors };

  const str = (id: string) => {
    const v = values[id];
    return Array.isArray(v) ? v.join(', ') : v ?? null;
  };
  const emailField = def.fields.find((f) => f.type === 'email')?.id ?? CORE_FIELD_IDS.email;
  const phoneField = def.fields.find((f) => f.type === 'tel' || f.type === 'phone')?.id ?? CORE_FIELD_IDS.phone;
  const name = str(CORE_FIELD_IDS.name);
  const [first, ...rest] = (name ?? '').split(/\s+/).filter(Boolean);
  const phone = str(phoneField);
  return {
    ok: true,
    data: {
      values,
      name,
      firstName: first ?? null,
      lastName: rest.length ? rest.join(' ') : null,
      email: str(emailField)?.toLowerCase() ?? null,
      phone,
      phoneNormalized: normalizePhone(phone),
      address: str(CORE_FIELD_IDS.address) ?? def.fields.filter((f) => f.type === 'address').map((f) => str(f.id)).find(Boolean) ?? null,
      service: str(CORE_FIELD_IDS.service),
      message: str(CORE_FIELD_IDS.message),
    },
  };
}

/** Detect file types from magic bytes — never trust extensions or the browser's MIME type. */
export function sniffFileType(buf: Uint8Array): { mime: string; ext: string } | null {
  const b = (i: number) => buf[i];
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return { mime: 'image/png', ext: 'png' };
  if (b(0) === 0x47 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x38) return { mime: 'image/gif', ext: 'gif' };
  if (b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) return { mime: 'image/webp', ext: 'webp' };
  if (b(0) === 0x25 && b(1) === 0x50 && b(2) === 0x44 && b(3) === 0x46) return { mime: 'application/pdf', ext: 'pdf' };
  const brand = String.fromCharCode(...buf.slice(4, 12));
  if (brand.startsWith('ftyp') && /heic|heix|mif1|msf1|hevc/.test(brand.slice(4))) return { mime: 'image/heic', ext: 'heic' };
  return null;
}
