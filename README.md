# Garrett Webb Solutions — website & business platform

A single Next.js application that serves:

- **garrettwebbsolutions.com** — the public website (recreated from the original GoHighLevel site, content-managed), and
- **app.garrettwebbsolutions.com** — the private platform for the three founders: website editor with drafts/publishing/rollback,
  lead capture, contacts, opportunities pipeline, email notifications and automations, reporting, imports/exports.

It replaces the parts of GoHighLevel the business actually uses. See `ARCHITECTURE.md` for how it fits together,
`DEPLOYMENT.md` to go live, `ADMIN_GUIDE.md` for day-to-day use, and `CLAUDE.md` for developer conventions.

## Tech stack
Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · shadcn/ui (Base UI) · Lucide ·
Supabase (Postgres + RLS, Auth, Storage) · Resend · Cloudflare Turnstile · Zod · dnd-kit · TipTap · Vitest · Playwright.

## Local development (no Docker required)
Requirements: Node 22+, PostgreSQL 15+ running locally (`psql -h /tmp` must work), PostgREST (`brew install postgrest`).

```bash
npm install
cp .env.example .env.local          # then fill local values (see below)
npm run db:reset:local              # create local DB "gws_local", apply migrations, regenerate types
tools/dev-stack/start.sh            # PostgREST + Supabase-compatible gateway on :54321 (keep running)
node tools/dev-stack/keys.mjs       # prints local anon/service keys for .env.local
node tools/dev-stack/create-user.mjs you@example.com 'a-long-password'
npm run seed:site                   # import the original website content (first run only)
npm run dev                         # site: http://localhost:3000   platform: http://localhost:3000/admin
```
Local `.env.local`: `APP_ENV=development`, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, the keys printed above,
`INITIAL_ADMIN_EMAILS=you@example.com`, `EMAIL_DELIVERY_MODE=log`, and Cloudflare’s test Turnstile keys
(`1x00000000000000000000AA` / `1x0000000000000000000000000000000AA`).

The local gateway (`tools/dev-stack/gateway.mjs`) implements just enough of Supabase Auth/Storage/REST for development
and tests. Google sign-in only works against a real Supabase project. You can also point `.env.local` at a real
**development** Supabase project instead.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | TypeScript (strict) |
| `npm run lint` | ESLint |
| `npm test` | Unit + database integration tests (Vitest; DB tests use a throwaway `gws_test` database) |
| `npm run test:e2e` | Playwright end-to-end tests against the running local stack |
| `npm run db:reset:local` | Rebuild the local database from migrations (destroys local data) |
| `npm run seed:site` | Import the original website content if no versions exist (never overwrites) |

## Database migrations
All schema, security policies and functions are in `supabase/migrations/` (applied in filename order).
Production: `npx supabase link --project-ref <ref> && npx supabase db push`. Never change the schema by hand —
add a new migration file, then regenerate types (`node tools/gen-types.mjs` locally, or `supabase gen types`).

## Repository layout
See the directory map in `CLAUDE.md`. The original-site archive and analysis are in `website-reference/`
(large binaries are git-ignored; `WEBSITE_ANALYSIS.md`, `sitemap.json`, `asset-inventory.json` and extracted content are kept).
