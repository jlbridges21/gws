# Architecture

One Next.js 16 application serves both the public website and the private business platform.
Supabase provides PostgreSQL (with Row Level Security), authentication and file storage; Resend delivers email;
Vercel hosts the app and runs the scheduled email worker.

```
                    ┌──────────────── Vercel (one Next.js app) ─────────────────┐
 visitor ──HTTPS──► │ proxy.ts  (hostname routing, www→apex, session refresh)    │
                    │  ├─ garrettwebbsolutions.com → (site) routes  [cached]     │
                    │  │     reads LIVE content: rpc get_live_site()             │
                    │  │     POST /api/forms/submit → rpc submit_lead()          │
                    │  └─ app.garrettwebbsolutions.com → /admin/* [auth + RLS]   │
                    │        server actions → user-scoped Supabase client        │
                    │  /api/cron/email  (Vercel Cron, Bearer CRON_SECRET)        │
                    │  /api/webhooks/resend (svix-signed)                        │
                    └─────────────┬──────────────────────────┬───────────────────┘
                                  │                          │
                          Supabase Postgres            Resend API
                    (RLS, functions, queue tables)   (idempotency keys)
```

## Routing & hostnames (`src/proxy.ts`)
- `www.garrettwebbsolutions.com` → 308 to the apex (canonical host).
- `app.garrettwebbsolutions.com` serves only `/admin/*` and `/api/*`; anything else redirects to `/admin`.
- On the public production host, `/admin/*` returns 404 — the platform is never exposed there.
- Local development and Vercel previews serve both (`/admin` on the same host). Non-production responses carry
  `X-Robots-Tag: noindex` and `robots.txt` disallows everything.
- The proxy only routes and refreshes the Supabase session cookie. **Authorization is enforced again** in every page
  (`requireMember()`), server action / route handler (`assertMember()`), and by RLS in the database.

## Authentication & authorization
- Supabase Auth: Google OAuth and email/password. Public sign-up is disabled.
- `team_members` is the allow-list. `is_team_member()` (SQL, `SECURITY DEFINER`) returns true only for an active member
  linked to the JWT’s `auth.uid()`; **every RLS policy** uses it, so a revoked member loses data access instantly even with
  an unexpired session. Revocation also bans the auth user to block new sign-ins.
- Access is granted in `claimAccess()` (src/lib/auth.ts) after any sign-in: existing member → ok; pending, unexpired
  invitation for the same email → member created; first-run bootstrap (`INITIAL_ADMIN_EMAILS`, only while zero active
  members) → first admin. Anything else is signed out. Google and password sign-ins go through the same check.
- Invitations and password resets use Supabase one-time links (`generateLink`) verified at `/admin/auth/confirm`,
  but are **sent through our own email pipeline** so they appear in email history.
- `revoke_team_member()` refuses to remove the last active member.

## Database (supabase/migrations)
| Area | Tables |
|---|---|
| Team | `team_members`, `team_invitations` |
| Settings (operational, not versioned) | `business_settings` (timezone, sender identity, master email switch, GA ID, Search Console token) |
| Website | `website_versions` (drafts + immutable snapshots, JSONB `content`), `site_state` (single-row live pointer), `website_publications` (publish/restore log), `redirects`, `media_assets` |
| CRM | `contacts`, `form_submissions`, `opportunities`, `pipeline_stages`, `notes` |
| Email | `email_templates`, `email_template_versions` (immutable), `form_notification_settings`, `form_notification_recipients`, `automations`, `automation_versions` (immutable), `automation_enrollments`, `email_jobs` (queue), `email_messages` (immutable sent snapshots), `email_delivery_events`, `email_suppressions` |
| Operations | `activity_logs` (append-only), `import_batches`, `import_errors`, `rate_limits` |

Key conventions: UUID keys; timestamps `timestamptz` (UTC); money as integer cents; history tables are protected by
triggers (immutable / append-only); multi-step workflows are PL/pgSQL functions so they run in one transaction.

## Website content, versions and publishing
- The whole site is one typed JSON document (`SiteContent`, `src/content/schema.ts`, Zod-validated, `schemaVersion`
  with `migrateContent()` for future upgrades). Components in `src/components/site` receive slices as props — no copy is
  hard-coded. `src/content/registry.ts` tells the CMS which fields each section exposes.
- **Drafts** (`kind='draft'`) are independent full copies. Saves go through `save_draft(id, content, schemaVersion,
  expectedRevision)` — optimistic locking prevents silently overwriting another admin’s edits.
- **Publish** (`publish_draft`): server validates (`parseContent` + `validateForPublish`), then one transaction locks
  `site_state`, copies the draft into a new immutable **snapshot** (`kind='snapshot'`, sequential `version_number`),
  swaps `site_state.active_version_id`, archives the draft, and logs the publication. Concurrent publishes serialize on
  the row lock; stale revisions are rejected.
- **Rollback** (`restore_snapshot`) only moves the pointer to an older snapshot; nothing is deleted.
- **Caching**: public pages read the live document through `unstable_cache` tagged `site-content`;
  publish/restore call `revalidateTag('site-content', { expire: 0 })`. No redeploy or Git commit is needed.
- **Previews**: `/admin/preview/<versionId>/<path>` renders any version with the same components (auth required,
  `noindex`, forms disabled, no analytics). The editor iframe talks to it with `postMessage` (same origin only).
- **Boundaries**: website versions include pages, SEO, navigation, public business info and form definitions.
  Contacts, opportunities, email history, notification recipients, automations, team access, redirects, GA/Search Console
  settings are operational and never roll back with the website.

## Lead capture (`POST /api/forms/submit`)
1. Origin check, body-size limits, multipart parse.
2. Durable rate limits in Postgres (`rate_limit_hit`) — per hashed IP and per form.
3. Honeypot (silent success, nothing stored) and Cloudflare Turnstile server-side verification.
4. Validation against the **published** form definition (stable field ids; unknown fields dropped; options enforced;
   lengths capped; email/phone validated; phone normalized to E.164).
5. Attachments (optional): content-sniffed (JPG/PNG/GIF/WebP/HEIC/PDF), ≤10 × 10 MB, stored in the private
   `submissions` bucket under a key derived from the idempotency key (retries don’t duplicate).
6. `submit_lead(payload)` — **one transaction**: idempotency check (unique key + advisory lock) → contact match
   (unambiguous email/phone match; conflicts create a new contact flagged “needs review”, never a silent merge; blanks
   filled, never overwritten) → submission row (full original data + field-label snapshot) → opportunity in the
   configured initial stage (unassigned) → one `email_jobs` row per enabled notification recipient → automation
   enrollments for active form-triggered automations → activity entries.
7. Success is returned only after the commit. `after()` then processes that submission’s email jobs immediately;
   if that fails (e.g. Resend outage) the cron worker retries. **Email availability never affects lead capture.**

## Email queue and delivery
- Every email (notifications, automations, invitations, tests) is an `email_jobs` row with a unique idempotency key.
- Workers claim jobs atomically (`claim_email_jobs`: `FOR UPDATE SKIP LOCKED`, lease with `locked_until`; expired
  leases are reclaimed; jobs stuck > 23 h become **Delivery unconfirmed** for human review instead of being resent).
- Before each send: eligibility re-check (enrollment still active, contact not archived/anonymized, suppression list,
  promotional consent, master switch, delivery mode). The rendered email is stored as an immutable `email_messages`
  snapshot **before** calling Resend; retries reuse it and the Resend idempotency key (`email-job/<id>`), so an
  accepted-but-unacknowledged send is not duplicated.
- `finish_email_job` records the outcome with exponential backoff and max attempts. Resend webhooks (svix-verified)
  feed `apply_email_event`, which is idempotent per event id and never downgrades a status (late “sent” after
  “delivered”). Hard bounces and complaints add suppressions automatically.
- Delivery modes: `live` (production only), `sandbox` (only team members / allowlist), `log` (never calls Resend).

## Automations
- Triggers: form submitted (any/specific form), opportunity enters stage, manual enrollment.
- Steps are linear (email / wait). Editing creates a new immutable `automation_versions` row; enrollments stay pinned
  to the version they started with. All email steps are scheduled at enrollment (so the schedule is visible) and each is
  re-checked right before sending.
- Duplicate prevention: unique `(automation_id, event_key)`; event keys derive from the submission id / opportunity+stage;
  re-enrollment only when the automation allows it; never two active enrollments for the same contact.
- Cancellation: configurable (stages, won, lost, contact archived) plus always-on (unsubscribe, suppression, manual
  removal, automation turned off). Turning an automation off cancels unsent emails; turning it on never resends them.
- Imports insert rows directly and never call these functions, so they cannot trigger notifications or automations.

## Email scheduling (cron)
`/api/cron/email` processes due jobs and is protected by `CRON_SECRET`. Immediate emails don’t depend on it (they are
processed in `after()` right after the submission). Delayed follow-ups need the worker to run frequently — see
`vercel.json` and the notes in DEPLOYMENT.md for plan limits and the Supabase `pg_cron` alternative.

## Security summary
See `docs/SECURITY.md` for the checklist (RLS everywhere, service-role key server-only, input validation, HTML
sanitization of rich text and emails, sandboxed email previews, signed webhooks/unsubscribe tokens, rate limiting,
CSV formula-injection protection, security headers, noindex on non-production).
