/**
 * CONTRACT between the public website form component and POST /api/forms/submit.
 *
 * The browser sends multipart/form-data with:
 *   payload  : JSON string of SubmitPayload (below)
 *   files    : zero or more File entries (only for forms with an upload field)
 *
 * Response JSON: SubmitResponse. HTTP 200 only when the lead is durably saved.
 */
export type SubmitPayload = {
  formKey: string;                     // stable form id, e.g. 'quick_quote' | 'free_quote'
  idempotencyKey: string;              // crypto.randomUUID() generated once per form render; reused on retries
  fields: Record<string, string | string[]>; // keyed by STABLE field id (never by label)
  turnstileToken?: string;
  website?: string;                    // honeypot: must be empty
  sourcePage?: string;                 // location.pathname
  referrer?: string;                   // document.referrer
  utm?: Partial<Record<'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_term' | 'utm_content', string>>;
  startedAt?: number;                  // ms timestamp when the form rendered (bot timing check)
};

export type SubmitResponse =
  | { ok: true; message: string; duplicate?: boolean }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Well-known stable field ids that map onto contact/submission columns. */
export const CORE_FIELD_IDS = {
  name: 'full_name',
  email: 'email',
  phone: 'phone',
  address: 'address',
  service: 'services',
  message: 'message',
} as const;
