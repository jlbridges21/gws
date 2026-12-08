import { NextResponse, after, type NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { env, isProduction } from '@/lib/env';
import type { SubmitResponse } from '@/lib/forms/contract';
import { formDefinitionShape, sniffFileType, validateSubmission, cleanText } from '@/lib/forms/validate';
import { verifyTurnstile } from '@/lib/forms/turnstile';
import type { Json } from '@/lib/supabase/database.types';

/**
 * Public lead capture. Order of operations:
 *  1. parse + size limits  2. rate limit (durable, Postgres)  3. honeypot / timing
 *  4. Turnstile (server-side)  5. validate against the PUBLISHED form definition
 *  6. upload attachments (private bucket)  7. submit_lead() — one transaction that stores
 *  the submission, matches/creates the contact, creates the opportunity, and queues
 *  notification + automation email jobs  8. respond success  9. after(): kick the email queue.
 * A success response is only returned once the lead is durably saved; email problems never block it.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY = 60 * 1024 * 1024;
const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const payloadSchema = z.object({
  formKey: z.string().regex(/^[a-z0-9_]{1,40}$/),
  idempotencyKey: z.uuid(),
  fields: z.record(z.string().max(64), z.unknown()),
  turnstileToken: z.string().max(4096).optional(),
  website: z.string().max(500).optional(),
  sourcePage: z.string().max(500).optional(),
  referrer: z.string().max(1000).optional(),
  utm: z.record(z.string(), z.string().max(200)).optional(),
  startedAt: z.number().optional(),
});

const json = (body: SubmitResponse, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const GENERIC_ERROR = 'We couldn’t send your request. Please try again, or call us at 662.584.6019.';

function clientIp(req: NextRequest) {
  return req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

function sameSite(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return true; // non-browser clients are still subject to Turnstile + rate limits
  try {
    const o = new URL(origin).host;
    const allowed = [new URL(env().NEXT_PUBLIC_SITE_URL).host, new URL(env().NEXT_PUBLIC_APP_URL).host, req.headers.get('host')];
    return allowed.includes(o) || (!isProduction() && (o.endsWith('.vercel.app') || o.startsWith('localhost')));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!sameSite(req)) return json({ ok: false, error: 'Invalid request.' }, 403);
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return json({ ok: false, error: 'Your upload is too large. Please attach fewer or smaller photos.' }, 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }
  let payload: z.infer<typeof payloadSchema>;
  try {
    const parsed = payloadSchema.safeParse(JSON.parse(String(form.get('payload') ?? '')));
    if (!parsed.success) return json({ ok: false, error: 'Invalid request.' }, 400);
    payload = parsed.data;
  } catch {
    return json({ ok: false, error: 'Invalid request.' }, 400);
  }

  const admin = createAdminClient();
  const ipHash = crypto.createHash('sha256').update(`${clientIp(req)}|${env().SUPABASE_SERVICE_ROLE_KEY.slice(-16)}`).digest('hex').slice(0, 32);

  // Durable rate limits (shared across serverless instances).
  const [perIp, perForm] = await Promise.all([
    admin.rpc('rate_limit_hit', { p_key: `form-ip:${ipHash}`, p_window_seconds: 600, p_max: 8 }),
    admin.rpc('rate_limit_hit', { p_key: `form-all:${payload.formKey}`, p_window_seconds: 3600, p_max: 300 }),
  ]);
  if (perIp.data === false || perForm.data === false) {
    return json({ ok: false, error: 'Too many submissions. Please wait a few minutes, or call us at 662.584.6019.' }, 429);
  }

  // Honeypot: bots fill hidden fields. Pretend success; save nothing.
  if (payload.website && payload.website.trim() !== '') {
    return json({ ok: true, message: 'Thanks! We got your request.' });
  }
  // Timing signal: a person can't fill the form in under a second (autofill still takes longer).
  if (payload.startedAt && Date.now() - payload.startedAt < 1000 && Date.now() - payload.startedAt >= 0) {
    return json({ ok: true, message: 'Thanks! We got your request.' });
  }

  // Turnstile (required whenever configured; production without keys is flagged in Settings → Integrations).
  if (env().TURNSTILE_SECRET_KEY) {
    const ok = await verifyTurnstile(payload.turnstileToken, clientIp(req));
    if (!ok) return json({ ok: false, error: 'Please complete the security check and try again.' }, 400);
  }

  // The PUBLISHED form definition is the source of truth for fields
  // (getLiveContent falls back to the bundled original content on a fresh install).
  const { getLiveContent } = await import('@/lib/site/content');
  const content = await getLiveContent();
  const rawDef: unknown = (content.forms as Record<string, unknown>)[payload.formKey];
  const def = formDefinitionShape.safeParse(rawDef);
  if (!def.success) return json({ ok: false, error: 'This form is no longer available. Please call us at 662.584.6019.' }, 404);
  const formName = def.data.formName ?? def.data.name ?? payload.formKey;

  const result = validateSubmission(def.data, payload.fields);
  if (!result.ok) return json({ ok: false, error: 'Please check the highlighted fields.', fieldErrors: result.fieldErrors }, 422);
  const v = result.data;
  if (!v.email && !v.phoneNormalized) {
    return json({ ok: false, error: 'Please provide an email address or phone number so we can reach you.' }, 422);
  }

  // Attachments → private bucket with deterministic keys (retries don't duplicate).
  const fileField = def.data.fields.find((f) => f.type === 'file' && f.enabled);
  const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  const stored: { path: string; name: string; type: string; size: number }[] = [];
  let fileError: string | undefined;
  if (files.length) {
    if (!fileField) return json({ ok: false, error: 'This form doesn’t accept attachments.' }, 400);
    if (files.length > Math.min(MAX_FILES, fileField.maxFiles ?? MAX_FILES)) return json({ ok: false, error: `Please attach up to ${MAX_FILES} files.`, fieldErrors: { [fileField.id]: `Up to ${MAX_FILES} files.` } }, 422);
    for (const [i, file] of files.entries()) {
      if (file.size > MAX_FILE_BYTES) return json({ ok: false, error: 'Each file must be 10 MB or smaller.', fieldErrors: { [fileField.id]: 'Each file must be 10 MB or smaller.' } }, 422);
      const buf = new Uint8Array(await file.arrayBuffer());
      const kind = sniffFileType(buf);
      if (!kind) return json({ ok: false, error: 'Please attach photos (JPG, PNG, GIF, WebP, HEIC) or PDF files.', fieldErrors: { [fileField.id]: 'Unsupported file type.' } }, 422);
      const safeName = cleanText(file.name, 120).replace(/[^\w.\- ]+/g, '_') || `file-${i + 1}`;
      const path = `${new Date().toISOString().slice(0, 7)}/${payload.idempotencyKey}/${i + 1}.${kind.ext}`;
      const up = await admin.storage.from('submissions').upload(path, buf, { contentType: kind.mime, upsert: false });
      if (up.error && !/exists|duplicate/i.test(up.error.message)) {
        fileError = 'Some attachments could not be saved.';
        console.error('[forms] attachment upload failed', up.error.message);
        continue;
      }
      stored.push({ path, name: safeName, type: kind.mime, size: file.size });
    }
  }

  const utm = Object.fromEntries(Object.entries(payload.utm ?? {}).filter(([k]) => /^utm_(source|medium|campaign|term|content)$/.test(k)));
  const snapshot = def.data.fields.filter((f) => f.enabled).map((f) => ({ id: f.id, label: f.label, type: f.type }));
  const p = {
    idempotencyKey: payload.idempotencyKey,
    formKey: payload.formKey,
    formName,
    name: v.name,
    firstName: v.firstName,
    lastName: v.lastName,
    email: v.email,
    phone: v.phone,
    phoneNormalized: v.phoneNormalized,
    address: v.address,
    service: v.service,
    message: v.message,
    // Lead source: the visitor's own answer to "How did you hear about us?" is the most useful
    // for marketing decisions; fall back to campaign tags, then the generic label.
    source: typeof v.values.referral_source === 'string' && v.values.referral_source
      ? cleanText(v.values.referral_source, 60)
      : utm.utm_source ? `Website form (${cleanText(utm.utm_source, 60)})` : 'Website form',
    sourcePage: payload.sourcePage ? cleanText(payload.sourcePage, 300) : null,
    referrer: payload.referrer ? cleanText(payload.referrer, 500) : null,
    utm: Object.keys(utm).length ? utm : null,
    data: { ...v.values, ...(stored.length ? { files: stored } : {}), ...(fileError ? { filesError: fileError } : {}) },
    formSnapshot: { formName, fields: snapshot },
  };

  const { data: res, error } = await admin.rpc('submit_lead', { p: p as unknown as Json });
  if (error || !res) {
    console.error('[forms] submit_lead failed', error?.code, error?.message);
    return json({ ok: false, error: GENERIC_ERROR }, 500);
  }
  const r = res as { submissionId: string; duplicate: boolean };

  // Deliver queued emails promptly; the cron worker is the durable fallback.
  if (!r.duplicate) {
    after(async () => {
      try {
        const q = await import('@/lib/email/queue');
        await q.kickQueue(r.submissionId);
      } catch (e) {
        console.error('[forms] immediate email processing failed; cron will retry', e instanceof Error ? e.message : e);
      }
      // Speed-to-lead alerts (team chat, text, Zapier/Make). Each channel fails independently.
      const { notifyNewLead } = await import('@/lib/integrations/lead-alerts');
      await notifyNewLead(r.submissionId).catch(() => undefined);
    });
  }

  return json({ ok: true, message: def.data.successMessage ?? 'Thanks! We got your request and will be in touch shortly.', duplicate: r.duplicate || undefined });
}
