# Garrett Webb Solutions — Website & Business Platform

Private, single-business application (3 co-founders) that replaces GoHighLevel:
public website (garrettwebbsolutions.com) + authenticated platform (app.garrettwebbsolutions.com, served under `/admin`).
Not a SaaS. No multi-tenancy, no custom roles: every active team member is a full administrator.

@AGENTS.md

## Stack
Next.js 16 (App Router, `src/`, **`cacheComponents: false`** — previous caching model on purpose), React 19, TypeScript strict,
Tailwind v4, shadcn/ui (**Base UI flavour**: compose with the `render` prop, not `asChild`), Lucide, Supabase (Postgres/Auth/Storage),
Resend, Cloudflare Turnstile, Zod 4, dnd-kit, TipTap 3, Vitest, Playwright. Next 16 renamed `middleware` → **`src/proxy.ts`**.
`revalidateTag(tag, profile)` needs two args (use `{ expire: 0 }` for immediate) or `updateTag(tag)` inside server actions.
Read `node_modules/next/dist/docs/` before using unfamiliar Next APIs.

## Directory map
```
src/proxy.ts                 hostname routing (app.* -> /admin), www->apex, session refresh, noindex on non-prod
src/app/(site)/...           public website routes (server-rendered from the LIVE published content)
src/app/admin/login, auth/*  sign-in, OAuth callback, email-link confirm, set password, sign-out
src/app/admin/(platform)/... authenticated platform (layout calls requireMember())
src/app/admin/preview/...    private draft previews (auth required, noindex)
src/app/api/forms/submit     public lead capture endpoint
src/app/api/cron/email       protected queue worker (Vercel Cron, Bearer CRON_SECRET)
src/app/api/webhooks/resend  signature-verified provider webhooks
src/content/                 website content schema (zod), section/field registry, seed content, migrations
src/components/site/         public website components (also used by draft previews — single rendering path)
src/components/admin/        platform shell & shared admin UI (PageHeader, EmptyState, SubNav)
src/components/ui/           shadcn primitives (do not restyle wholesale)
src/lib/                     env, supabase clients, auth, email, forms, format, phone, activity
supabase/migrations/         ALL schema, RLS, functions (never change schema without a migration)
supabase/local/              local-only Postgres auth shim + reset script
tools/dev-stack/             local-only PostgREST + Supabase-compatible gateway (no Docker needed)
tools/archive/               crawler used to archive the original site (website-reference/)
```

## Data access rules (security-critical)
- **Team actions use `createClient()` from `@/lib/supabase/server`** (user session → RLS enforces `is_team_member()`).
  Every server action / route handler starts with `const member = await assertMember()`; pages use `requireMember()`
  (the platform layout already does). Never trust the client for authorization.
- **`createAdminClient()` bypasses RLS** — only for: public lead capture, email queue/cron, webhooks, unsubscribe,
  team invitations/claiming access, and reading the live website. Never import it into a client component.
- Multi-step business operations are Postgres functions (transactional): `submit_lead`, `move_opportunity`,
  `set_opportunity_status`, `delete_stage`, `save_draft`, `publish_draft`, `restore_snapshot`, `enroll_in_automation`,
  `manual_enroll`, `manual_unenroll`, `set_automation_status`, `set_contact_archived`, `claim_email_jobs`,
  `finish_email_job`, `apply_email_event`, `revoke_team_member`, `dashboard_metrics`, `lead_volume`. Prefer calling these
  over re-implementing their logic in TypeScript.
- Money = integer cents (`value_cents`). Timestamps = UTC `timestamptz`; display with the business timezone
  (`business_settings.timezone`, default America/Chicago) via `src/lib/format.ts`.
- Activity history is append-only (`activity_logs`); use `logActivity()` from `src/lib/activity.ts` for TS-side events.
  Never log secrets, tokens, or unnecessary personal data.
- Typed DB: `src/lib/supabase/database.types.ts` (regenerate: `supabase/local/reset.sh && node tools/gen-types.mjs`).
- Server actions return `ActionResult` (`src/lib/action-result.ts`) and map DB errors with `friendlyDbError()`.

## Website content & versions
- Editable content lives in `website_versions.content` (JSONB validated by `src/content/schema.ts`). Never hard-code
  editable copy in components; components receive content as props.
- Drafts (`kind='draft'`) are edited via `save_draft(id, content, schemaVersion, expectedRevision)` (optimistic locking).
  Publishing (`publish_draft`) copies the draft into an immutable snapshot and atomically moves `site_state.active_version_id`.
  Restore = `restore_snapshot`. Snapshots can never be modified or deleted (DB trigger).
- Public pages read the live version via `getLiveContent()` (cached, tag `site-content`); publishing calls
  `revalidateTag('site-content', { expire: 0 })`. Drafts render only at `/admin/preview/...` with the SAME components.
- Seeding the original site: `seed_initial_site()` runs only when no versions exist — it never overwrites content.

## Email rules
- All email goes through the durable queue (`email_jobs`) → render → immutable snapshot (`email_messages`) → Resend with
  `Idempotency-Key = job id`. Never send email from a request without a job row. Never retry ambiguous sends blindly.
- `EMAIL_DELIVERY_MODE`: `live` (production only), `sandbox` (only team members/allowlist receive), `log` (never calls provider).
  `business_settings.email_sending_enabled` is the master switch; when off, jobs are marked `suppressed`.
- Merge fields `{{contact.name}}` etc. are resolved at send time, HTML-escaped; unresolved fields never reach customers.
- Promotional emails require unsubscribe link + List-Unsubscribe header + mailing address; suppressions are checked before every send.

## UI conventions (platform)
Light theme, white surfaces, slate neutrals, brand navy `#203056` (= `primary`). One `PageHeader` per page with actions
on the right. Use `EmptyState` for empty lists, skeletons for loading (`loading.tsx`), `AlertDialog` for destructive
confirmations, `sonner` toasts for results. No developer jargon in UI text. Every visible control must work.
Pagination for lists (25–50 rows). Mobile: tables collapse to stacked rows; Kanban has a list alternative.

## Local development (no Docker)
```
supabase/local/reset.sh          # recreate local DB + apply migrations (LOCAL ONLY)
tools/dev-stack/start.sh         # PostgREST :54330 + gateway :54321 (auth/storage/rest)
npm run dev                      # http://localhost:3000 (site) and http://localhost:3000/admin (platform)
```
`.env.local` points at the local stack. Local login: create a user with `node tools/dev-stack/create-user.mjs email password`
(first user listed in INITIAL_ADMIN_EMAILS becomes admin on first sign-in).

## Testing
`npm run typecheck`, `npm run lint`, `npm test` (Vitest unit + DB integration against local Postgres), `npm run test:e2e` (Playwright).
Never send real email in tests (EMAIL_DELIVERY_MODE=log). Never test against production data.

## Playbooks for future changes

### Add a new editable field to an existing section
1. `src/content/schema.ts`: add the field to the section's `data` schema **with a `.default(...)` or `.optional()`** so every
   existing saved version (drafts AND immutable snapshots) still parses.
2. Render it in the section component (`src/components/site/sections/*`).
3. `src/content/registry.ts`: add a `FieldSpec` to that section's `fields` (kinds: text, textarea, richtext, image, link,
   list, group, boolean, select, number, reference). The CMS editor renders it automatically.
4. Run `npx vitest run tests/unit/cms/registry-consistency.test.ts` (checks registry ↔ data shapes on the seed content).
No migration is needed when the field is optional/defaulted. **Never** edit content in the database to "add" a field.

### Breaking content change (rename/restructure)
Bump `CONTENT_SCHEMA_VERSION`, add `MIGRATIONS[oldVersion]` in `schema.ts` that upgrades a raw document, update the seed.
`parseContent()` migrates old drafts/snapshots on read and when a draft is copied; published snapshots stay byte-for-byte
immutable in the DB and are upgraded in memory at render time. Keep old migrations forever.

### New section type
Add a schema to the `SectionSchema` union (new `type` literal), a component + entry in `page-renderer.tsx`, and a
`SECTION_REGISTRY` entry (human name, description, fields). Add it to pages via the seed for fresh installs; for live data,
ship a content migration that inserts the section (hidden by default) — editors then show/hide it. Don't build a generic
page builder: sections are purpose-built.

### New page or template-driven page
Fixed pages: add a key to `PAGE_KEYS`, a `PageSchema` entry, a `PAGE_REGISTRY` entry, a route in `src/app/(site)`, and
a content migration that adds the page to existing versions. Collection-driven pages (like city pages
`/pressure-washing-<slug>-ms` or posts) come from `collections.*` — adding an item in the CMS creates the page; add new
templates in `src/components/site/templates.tsx` and include them in `src/content/paths.ts` (sitemap & redirect guard).

### Modify styles or components
Change components in `src/components/site` freely — copy stays in content. Check the visual comparison
(`node tests/visual/compare.mjs`) and the draft preview (same components).

### Never overwrite edited content
- Seeding (`npm run seed:site` / `seed_initial_site`) refuses when any version exists.
- Don't write to `website_versions` directly; drafts go through `save_draft` (revision check), publishing through `publish_draft`.
- Changing seed files only affects brand-new installs.

### Database changes
New file in `supabase/migrations/` (timestamped, never edit an applied one). Enable + force RLS on new tables and add
`is_team_member()` policies; revoke from anon; grant function execute explicitly. Locally: apply with `psql -f`, then
`node tools/gen-types.mjs`; run `npx vitest run tests/db`. Keep history tables append-only/immutable.

### Email automations without duplicate sends
- Create sends only by inserting `email_jobs` with a deterministic `idempotency_key`; never call Resend directly.
- Use `enroll_in_automation()` with a stable `event_key` (e.g. `submission:<id>`, `stage:<opp>:<stage>`).
- Editing an automation creates a new `automation_versions` row; existing enrollments stay pinned.
- Imports and data fixes must not call `submit_lead`/`move_opportunity` (they trigger automations); insert directly.
- To resend, create a NEW job (new key) — never reset a sent job’s status.
