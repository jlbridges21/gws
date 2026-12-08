# Security checklist

Status legend: ✅ implemented & covered by automated tests · ☑️ implemented (manual/inspection) · ⏳ requires production configuration

## Access control
- ✅ Row Level Security enabled **and forced** on every table; anon has no table privileges (tests/db/security.test.ts).
- ✅ Team-member check (`is_team_member()`) in every policy; revoked members lose access immediately with a live session.
- ✅ Non-members who sign in (e.g. any Google account) see nothing and can’t call business functions.
- ✅ Privileged functions (`submit_lead`, queue, webhooks) are not executable by anon/authenticated.
- ✅ Last administrator can’t be removed.
- ☑️ Server-side checks: `requireMember()` in the platform layout and pages; `assertMember()` first in every server action and route handler.
- ☑️ The public production host returns 404 for `/admin/*`; the app host serves only the platform.
- ⏳ Supabase: disable public sign-ups; restrict redirect URLs (DEPLOYMENT.md Part 1).

## Secrets
- ☑️ Service-role key used only in `src/lib/supabase/admin.ts` (`server-only` import guard); never in client bundles.
- ☑️ Secrets only in environment variables; Settings pages show configured/not-configured, never values.
- ☑️ Logs avoid personal data (emails masked, no tokens).

## Input & output
- ✅ Form submissions validated server-side against the published definition (Zod + per-field rules, length caps, control-char stripping).
- ✅ Attachments and media uploads identified by magic bytes; unsafe SVGs rejected; uploads stored under immutable random keys.
- ☑️ Rich text from the CMS is sanitized at render; email HTML is generated from a structured document and sanitized; merge values HTML-escaped.
- ☑️ Email previews render in `sandbox` iframes (no scripts, no same-origin access).
- ✅ Redirect destinations validated (no `javascript:`, no credentials, no loops/chains, no reserved paths).
- ☑️ CSV exports neutralize spreadsheet formulas.

## Abuse protection
- ☑️ Cloudflare Turnstile verified server-side; honeypot; minimum form timing signal; durable Postgres rate limits per IP hash and per form; login and password-reset rate limits.
- ☑️ Same-origin check on the public form endpoint; server actions are protected by Next.js’s built-in origin checks (CSRF).
- ✅ Idempotency keys prevent duplicate leads on retries/double clicks.

## Integrations
- ✅ Resend webhooks verified with svix signatures; unverified requests rejected; events idempotent.
- ☑️ Cron endpoint requires `Authorization: Bearer CRON_SECRET` (constant-time compare).
- ✅ Unsubscribe tokens are HMAC-signed and contain no readable personal data.

## Transport & headers
- ☑️ HSTS (production), `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`.
- ☑️ `X-Robots-Tag: noindex` on the platform and every non-production deployment; analytics never load on the platform, previews or non-production.

## Privacy & retention
- ☑️ Only business-relevant data is collected (no invasive tracking; IPs are hashed only for rate limiting and not stored with leads).
- ☑️ “Delete personal data” anonymizes a contact and their submissions; activity and sent-email snapshots are retained as business records (see docs/BACKUPS.md).

## Before launch
- ⏳ Real Turnstile keys (not test keys), Resend domain verified, webhook secret set, `CRON_SECRET` and `UNSUBSCRIBE_SECRET` generated.
- ⏳ Separate Supabase projects for staging and production.
- ⏳ Run `npm test` and `npm run test:e2e` against staging.
