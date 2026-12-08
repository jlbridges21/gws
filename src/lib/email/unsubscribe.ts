import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env, siteUrl } from '@/lib/env';

/**
 * Opaque, signed unsubscribe tokens. No plain personal data in the URL:
 *   v1.<contactId as base64url(16 bytes)>.<HMAC(email) 12 bytes>.<HMAC signature 16 bytes>
 * The email part is keyed (HMAC with the secret), so it can't be reversed by guessing addresses.
 */
const b64 = (b: Buffer) => b.toString('base64url');
const normEmail = (e: string) => e.trim().toLowerCase();

function uuidToBytes(id: string): Buffer | null {
  const hex = id.replace(/-/g, '');
  return /^[0-9a-f]{32}$/i.test(hex) ? Buffer.from(hex, 'hex') : null;
}
function bytesToUuid(b: Buffer): string {
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function emailMac(email: string, secret: string) {
  return b64(createHmac('sha256', secret).update(`email:${normEmail(email)}`).digest().subarray(0, 12));
}

function sign(data: string, secret: string) {
  return b64(createHmac('sha256', secret).update(`unsub:${data}`).digest().subarray(0, 16));
}

export function signUnsubscribeToken(contactId: string, email: string, secret: string): string {
  const idBytes = uuidToBytes(contactId);
  if (!idBytes) throw new Error('Invalid contact id');
  const data = `v1.${b64(idBytes)}.${emailMac(email, secret)}`;
  return `${data}.${sign(data, secret)}`;
}

export type UnsubscribePayload = { contactId: string; emailMac: string };

export function verifyUnsubscribeToken(token: string, secret: string): UnsubscribePayload | null {
  if (typeof token !== 'string' || token.length > 200) return null;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  const data = parts.slice(0, 3).join('.');
  const expected = Buffer.from(sign(data, secret));
  const given = Buffer.from(parts[3]);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const idBytes = Buffer.from(parts[1], 'base64url');
  if (idBytes.length !== 16) return null;
  return { contactId: bytesToUuid(idBytes), emailMac: parts[2] };
}

export function tokenMatchesEmail(p: UnsubscribePayload, email: string, secret: string) {
  const a = Buffer.from(emailMac(email, secret));
  const b = Buffer.from(p.emailMac);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function unsubscribeSecret(): string | null {
  return env().UNSUBSCRIBE_SECRET ?? null;
}

/** Public one-click-capable unsubscribe page URL, or null when UNSUBSCRIBE_SECRET isn't configured. */
export function unsubscribeUrl(contactId: string, email: string): string | null {
  const secret = unsubscribeSecret();
  if (!secret) return null;
  return `${siteUrl()}/email/unsubscribe/${signUnsubscribeToken(contactId, email, secret)}`;
}

export function oneClickUnsubscribeUrl(contactId: string, email: string): string | null {
  const secret = unsubscribeSecret();
  if (!secret) return null;
  return `${siteUrl()}/email/unsubscribe/one-click/${signUnsubscribeToken(contactId, email, secret)}`;
}

/** Link used in test sends & previews — it explains itself instead of unsubscribing anyone. */
export const sampleUnsubscribeUrl = () => `${siteUrl()}/email/unsubscribe/sample`;
