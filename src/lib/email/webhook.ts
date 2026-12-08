import { Webhook } from 'svix';

export type ResendEvent = { type: string; created_at?: string; data?: { email_id?: string; [k: string]: unknown } };
export type ApplyEvent = (e: { eventId: string; type: string; providerId: string; occurredAt: string | null; payload: ResendEvent }) => Promise<string>;

/** Event types we record against email jobs. Opens/clicks are not tracked (and not enabled). */
export const HANDLED_EVENTS = new Set(['email.sent', 'email.delivered', 'email.delivery_delayed', 'email.bounced', 'email.complained', 'email.failed', 'email.suppressed']);

/**
 * Verify (svix signature over the RAW body) and apply a Resend webhook.
 * Never processes unverified payloads. Returns an HTTP status + JSON body.
 */
export async function handleResendWebhook(
  rawBody: string,
  headers: { get(name: string): string | null },
  secret: string | null | undefined,
  apply: ApplyEvent,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!secret) return { status: 503, body: { ok: false, error: 'Webhook secret not configured' } };
  const id = headers.get('svix-id');
  const timestamp = headers.get('svix-timestamp');
  const signature = headers.get('svix-signature');
  if (!id || !timestamp || !signature) return { status: 400, body: { ok: false, error: 'Missing signature headers' } };
  try {
    // svix v2: throws when the signature/timestamp is invalid (returns nothing on success).
    new Webhook(secret).verify(rawBody, { 'svix-id': id, 'svix-timestamp': timestamp, 'svix-signature': signature });
  } catch {
    return { status: 401, body: { ok: false, error: 'Invalid signature' } };
  }
  let event: ResendEvent;
  try {
    event = JSON.parse(rawBody) as ResendEvent;
  } catch {
    return { status: 400, body: { ok: false, error: 'Invalid payload' } };
  }
  if (!event || typeof event.type !== 'string') return { status: 400, body: { ok: false, error: 'Invalid payload' } };
  const providerId = event.data?.email_id;
  if (!HANDLED_EVENTS.has(event.type) || typeof providerId !== 'string') return { status: 200, body: { ok: true, result: 'ignored' } };
  const occurred = typeof event.created_at === 'string' && !Number.isNaN(Date.parse(event.created_at)) ? event.created_at : null;
  const result = await apply({ eventId: id, type: event.type, providerId, occurredAt: occurred, payload: event });
  return { status: 200, body: { ok: true, result } };
}
