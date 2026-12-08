import { parsePhoneNumberFromString } from 'libphonenumber-js';

/** Normalize to E.164 (+16625846019). US is the default region. Returns null when invalid. */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  const p = parsePhoneNumberFromString(input, 'US');
  return p && p.isValid() ? p.number : null;
}

/** Display format used across the platform: 662.584.6019 for US numbers. */
export function displayPhone(input: string | null | undefined): string {
  if (!input) return '';
  const p = parsePhoneNumberFromString(input, 'US');
  if (!p || !p.isValid()) return input;
  if (p.country === 'US') {
    const n = p.nationalNumber;
    return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`;
  }
  return p.formatInternational();
}

export const telHref = (input: string | null | undefined) => {
  const n = normalizePhone(input);
  return n ? `tel:${n}` : undefined;
};
