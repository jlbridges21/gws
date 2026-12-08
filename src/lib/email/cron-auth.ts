import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';

/** Constant-time check of `Authorization: Bearer <secret>`. */
export function bearerMatches(header: string | null, secret: string | undefined | null): boolean {
  if (!secret || !header) return false;
  const given = header.startsWith('Bearer ') ? header.slice(7) : '';
  // Compare fixed-length digests so neither content nor length leaks through timing.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(secret).digest();
  return timingSafeEqual(a, b) && given.length > 0;
}
