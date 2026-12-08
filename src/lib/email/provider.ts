import { Resend } from 'resend';

export type OutgoingEmail = {
  from: string;
  to: string;
  replyTo?: string | null;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
};

export type ProviderResult =
  | { ok: true; id: string }
  | { ok: false; retryable: boolean; error: string; status?: number | null };

/** Injectable so tests (and log/sandbox modes) never touch the real provider. */
export interface EmailProvider {
  send(email: OutgoingEmail, idempotencyKey: string): Promise<ProviderResult>;
}

const RETRYABLE_NAMES = new Set(['rate_limit_exceeded', 'concurrent_idempotent_requests', 'application_error', 'internal_server_error', 'daily_quota_exceeded', 'monthly_quota_exceeded']);

/** Classify a provider error: network/timeouts, 429 and 5xx are retryable; other 4xx are permanent. */
export function classifyProviderError(e: { name?: string | null; statusCode?: number | null; message?: string | null }): { retryable: boolean; error: string } {
  const status = e.statusCode ?? null;
  const retryable = status === null || status === 429 || status >= 500 || RETRYABLE_NAMES.has(e.name ?? '');
  // Keep only the provider's error code + short message; never include addresses.
  const msg = (e.message ?? '').replace(/[^\s@<>]+@[^\s@<>]+/g, '[address]').slice(0, 300);
  return { retryable, error: `${e.name ?? 'error'}${status ? ` (${status})` : ''}: ${msg}`.trim() };
}

export function resendProvider(apiKey: string): EmailProvider {
  const resend = new Resend(apiKey);
  return {
    async send(email, idempotencyKey) {
      try {
        const { data, error } = await resend.emails.send(
          {
            from: email.from,
            to: email.to,
            replyTo: email.replyTo ?? undefined,
            subject: email.subject,
            html: email.html,
            text: email.text,
            headers: email.headers && Object.keys(email.headers).length ? email.headers : undefined,
          },
          { idempotencyKey },
        );
        if (error) return { ok: false, status: error.statusCode, ...classifyProviderError(error) };
        if (!data?.id) return { ok: false, retryable: true, error: 'Provider returned no message id' };
        return { ok: true, id: data.id };
      } catch (e) {
        // Ambiguous (e.g. connection dropped after the request was sent): retry with the same
        // idempotency key, which the provider de-duplicates for 24 hours.
        return { ok: false, retryable: true, error: `network: ${e instanceof Error ? e.message.slice(0, 200) : 'request failed'}` };
      }
    },
  };
}
