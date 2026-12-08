import { describe, expect, it } from 'vitest';
import { sniffFileType, validateSubmission, type FormDefinitionShape } from '@/lib/forms/validate';

const def: FormDefinitionShape = {
  formName: 'Quick Quote',
  fields: [
    { id: 'full_name', type: 'text', label: 'Full Name', required: true, enabled: true },
    { id: 'phone', type: 'tel', label: 'Phone Number', required: true, enabled: true },
    { id: 'email', type: 'email', label: 'Email', required: true, enabled: true },
    { id: 'contact_method', type: 'checkbox', label: 'Best way to contact you?', required: false, enabled: true, options: ['Call', 'Email', 'Text'] },
    { id: 'services', type: 'select', label: 'Service Details', required: false, enabled: true, options: [{ value: 'House Washing' }, { value: 'Roof Washing' }] },
    { id: 'message', type: 'textarea', label: 'Tell us more...', required: false, enabled: true },
    { id: 'disabled_field', type: 'text', label: 'Old', required: true, enabled: false },
  ],
};

describe('validateSubmission', () => {
  it('accepts a valid submission and maps core fields', () => {
    const r = validateSubmission(def, { full_name: 'Jane  Q Doe', phone: '(662) 584-6019', email: 'Jane@Example.com', contact_method: ['Call', 'Text'], services: 'House Washing', message: 'Driveway too' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.firstName).toBe('Jane');
    expect(r.data.lastName).toBe('Q Doe');
    expect(r.data.email).toBe('jane@example.com');
    expect(r.data.phoneNormalized).toBe('+16625846019');
    expect(r.data.service).toBe('House Washing');
    expect(r.data.values.contact_method).toEqual(['Call', 'Text']);
  });

  it('reports required, email, phone and option errors with friendly messages', () => {
    const r = validateSubmission(def, { full_name: '', phone: '123', email: 'not-an-email', services: 'Hacked option', contact_method: ['Fax'] });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.fieldErrors.full_name).toMatch(/required/);
    expect(r.fieldErrors.phone).toMatch(/valid phone/);
    expect(r.fieldErrors.email).toMatch(/valid email/);
    expect(r.fieldErrors.services).toMatch(/options/);
    expect(r.fieldErrors.contact_method).toMatch(/options/);
    expect(r.fieldErrors.disabled_field).toBeUndefined();
  });

  it('drops unknown fields, strips control characters and enforces length limits', () => {
    const r = validateSubmission(def, { full_name: 'Bob\u0000\u0007', phone: '662-584-6019', email: 'b@x.co', injected: '<script>', message: 'x'.repeat(6000) });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.values.injected).toBeUndefined();
    expect(r.data.name).toBe('Bob');
    expect((r.data.values.message as string).length).toBe(5000);
  });

  it('rejects absurdly long single-line input', () => {
    const r = validateSubmission(def, { full_name: 'a'.repeat(1000), phone: '662-584-6019', email: 'b@x.co' });
    expect(r.ok).toBe(false);
  });
});

describe('sniffFileType', () => {
  it('detects real file types from magic bytes, not names', () => {
    expect(sniffFileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))?.mime).toBe('image/jpeg');
    expect(sniffFileType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))?.mime).toBe('image/png');
    expect(sniffFileType(new TextEncoder().encode('%PDF-1.7 rest'))?.mime).toBe('application/pdf');
    expect(sniffFileType(new TextEncoder().encode('<html><script>alert(1)</script>'))).toBeNull();
    expect(sniffFileType(new TextEncoder().encode('MZ executable header...'))).toBeNull();
  });
});
