import { NextResponse, type NextRequest } from 'next/server';
import { getSecret } from '@/lib/integrations/secrets';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import { handleResendWebhook } from '@/lib/email/webhook';
import { nil } from '@/lib/email/store';

/** Resend delivery webhooks (svix-signed). Idempotent & order-safe via apply_email_event(). */
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const raw = await request.text(); // raw body: required for signature verification
  try {
    const { status, body } = await handleResendWebhook(raw, request.headers, await getSecret('RESEND_WEBHOOK_SECRET'), async (e) => {
      const db = createAdminClient();
      const { data, error } = await db.rpc('apply_email_event', {
        p_event_id: e.eventId,
        p_type: e.type,
        p_provider_id: e.providerId,
        p_occurred: e.occurredAt ?? nil,
        p_payload: e.payload as unknown as Json,
      });
      if (error) throw new Error(error.message);
      return String(data);
    });
    return NextResponse.json(body, { status });
  } catch (e) {
    console.error('[webhooks/resend] failed:', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
    // 5xx → the provider retries later; the event id makes the retry idempotent.
    return NextResponse.json({ ok: false, error: 'Temporary failure' }, { status: 500 });
  }
}
