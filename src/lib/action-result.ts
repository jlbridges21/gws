/** Uniform result for server actions so the UI can show clear success/error feedback. */
export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T,>(data?: T, message?: string): ActionResult<T> => ({ ok: true, data, message });
export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult<never> => ({ ok: false, error, fieldErrors });

/** Convert Postgres/Supabase errors into user-facing text without leaking internals. */
export function friendlyDbError(e: { message?: string; code?: string } | null | undefined, fallback = 'Something went wrong. Please try again.'): string {
  if (!e?.message) return fallback;
  if (e.code === '42501' || /not authorized|permission denied|row-level security/i.test(e.message)) return 'You no longer have access to do that. Try signing in again.';
  if (e.code === 'P0001') return e.message.replace(/^CONFLICT:\s*/, '');
  if (e.code === '23505') return 'That already exists.';
  return fallback;
}
