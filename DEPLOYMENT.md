# Deployment guide

Step-by-step setup for someone who is not a professional software engineer. Do the steps in order.
Nothing here changes the live website until **Part 9 (DNS cutover)**, which requires an explicit decision.

> **Accounts you’ll need:** GitHub (code), Supabase (database/auth/files), Vercel (hosting),
> Resend (email), Cloudflare (Turnstile spam protection — free, no domain transfer needed),
> Google Cloud (Google sign-in). All have free tiers; see “Costs” at the end.

---

## Part 0 — What exists today (discovered Dec 2026)

| Item | Current value | Keep? |
|---|---|---|
| DNS provider | Hostinger (`ns1/ns2.dns-parking.com`) | Yes — just edit records there |
| `garrettwebbsolutions.com` A record | `162.159.140.166` (GoHighLevel via Cloudflare) | **Replaced at cutover** |
| `www` | CNAME `sites.ludicrous.cloud` (GoHighLevel) | **Replaced at cutover** |
| MX | `mxa.mailgun.org`, `mxb.mailgun.org` (priority 10) — GoHighLevel/LeadConnector mail | ⚠️ see below |
| SPF (TXT @) | `v=spf1 include:spf.leadconnectorhq.com include:mailgun.org ~all` | Keep until GHL is retired |
| Google Search Console | TXT `google-site-verification=8_s43s93...` | **Keep** (domain already verified) |
| DMARC | `_dmarc` TXT `v=DMARC1;p=none;` | Keep (see Part 5 recommendations) |

> ⚠️ **Inbound email warning.** The domain’s MX records point to **Mailgun, which GoHighLevel provides.**
> Any address like `you@garrettwebbsolutions.com` currently receives mail through GoHighLevel.
> **Before canceling GoHighLevel** you must move inbound mail somewhere else (e.g. Google Workspace,
> Zoho Mail, or a free forwarder such as Cloudflare Email Routing or ImprovMX) and update the MX + SPF records,
> or that mail will stop arriving. This app does **not** host inbound email and the steps below never touch MX records.
> If the team only uses Gmail addresses (no `@garrettwebbsolutions.com` mailboxes), confirm that before cutover.

---

## Part 1 — Supabase (database, sign-in, file storage)

1. Create a project at <https://supabase.com/dashboard> → **New project**. Region: `us-east-1` (closest to Mississippi
   among common choices). Save the database password in a password manager.
2. **Apply the database schema.** Easiest path, from this folder on a computer with Node installed:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push
   ```
   This runs every file in `supabase/migrations/` in order (tables, security rules, functions, default pipeline stages,
   default emails). Alternative: open **SQL Editor** in Supabase and run each migration file in filename order.
   (Do **not** run anything in `supabase/local/` — that folder is only for local testing.)
3. **Storage buckets** are created by the migrations (`media` public, `submissions` private). Check **Storage** shows both.
4. **API keys:** Project Settings → API. Copy the Project URL, the `anon`/publishable key and the `service_role`/secret key.
   The service-role key bypasses all security rules — only ever paste it into Vercel’s environment variables.
5. **Auth settings** (Authentication → Sign In / Providers / URL Configuration):
   - **Disable “Allow new users to sign up.”** (Access is invite-only; the app also enforces this.)
   - Email provider: enabled; “Confirm email” on.
   - Site URL: `https://app.garrettwebbsolutions.com`
   - Redirect URLs: `https://app.garrettwebbsolutions.com/admin/auth/callback`, `https://app.garrettwebbsolutions.com/admin/auth/confirm`,
     and for staging `https://*-YOUR-VERCEL-TEAM.vercel.app/admin/auth/**`.
   - Invitation and password emails are sent by the app through Resend (so they appear in email history);
     Supabase’s own email templates are not used for those flows.

## Part 2 — Google sign-in (optional but recommended)

1. <https://console.cloud.google.com> → create a project “Garrett Webb Solutions”.
2. **APIs & Services → OAuth consent screen**: External, app name “Garrett Webb Solutions”, support email = a founder.
   Scopes: email, profile, openid only. Publish the app (no verification needed for these basic scopes).
3. **Credentials → Create credentials → OAuth client ID** → Web application.
   Authorized redirect URI: `https://YOUR-PROJECT.supabase.co/auth/v1/callback` (shown in Supabase → Auth → Providers → Google).
4. Paste the Client ID and Secret into Supabase → Authentication → Providers → Google → Enable.

Only emails that were invited (or the bootstrap admin) can get in — signing in with any other Google account is rejected and signed out.

## Part 3 — Cloudflare Turnstile (form spam protection)

1. <https://dash.cloudflare.com> → Turnstile → **Add widget**. Hostnames: `garrettwebbsolutions.com`, and your staging hostname.
   Widget mode: Managed. (Your domain does **not** need to be on Cloudflare.)
2. Copy the **Site key** → `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, **Secret key** → `TURNSTILE_SECRET_KEY`.

## Part 4 — Vercel (hosting)

1. Push this repository to GitHub (private). In <https://vercel.com/new> import it. Framework: Next.js (auto-detected).
2. **Environment variables** (Settings → Environment Variables). Use `.env.example` as the checklist.
   - Production: `APP_ENV=production`, `NEXT_PUBLIC_SITE_URL=https://garrettwebbsolutions.com`, `NEXT_PUBLIC_APP_URL=https://app.garrettwebbsolutions.com`.
   - Preview/staging: `APP_ENV=staging`, URLs = your staging URL for both (e.g. `https://gws-staging.vercel.app`).
     **Use a separate Supabase project for staging** so tests never touch real customers.
   - Generate secrets with `openssl rand -hex 32` for `CRON_SECRET` and `UNSUBSCRIBE_SECRET` (never change `UNSUBSCRIBE_SECRET` after launch).
   - `INITIAL_ADMIN_EMAILS` = the founder who will sign in first.
3. Deploy. Visit `https://<deployment>/admin/login` and sign in as the bootstrap admin (Google, or use “Forgot password?” to set one).
4. **Invite the other two founders**: Settings → Team → Invite.
5. **Import the website content**: Sites → “Import original website” (first run only; it never overwrites existing content).

### Scheduled email worker (Cron)
Immediate emails (team notifications, the customer confirmation) are sent right after each form submission.
**Delayed** steps (follow-ups, retries) need the worker `/api/cron/email` to run every minute or so:

- `vercel.json` registers a **once-daily** run (`0 13 * * *`) — the only schedule the Vercel **Hobby** plan allows
  (more frequent schedules fail deployment on Hobby). It’s a safety net, not enough for follow-ups.
- **Recommended (Vercel Pro):** change the schedule in `vercel.json` to `* * * * *` and redeploy. Vercel sends
  `Authorization: Bearer $CRON_SECRET` automatically.
- **Free alternative:** Supabase `pg_cron` + `pg_net` calling the endpoint every minute (SQL in the comment at the top of
  `src/app/api/cron/email/route.ts`), or an external scheduler such as cron-job.org sending the same Bearer header.

## Part 5 — Resend (sending email) — without breaking existing email

1. <https://resend.com> → Domains → **Add domain** `garrettwebbsolutions.com`, region us-east-1.
2. Resend shows DNS records to add **at Hostinger**. They are normally:
   - `TXT resend._domainkey` (DKIM)
   - `MX send` → `feedback-smtp.us-east-1.amazonses.com` (priority 10) — on the **`send` subdomain only**
   - `TXT send` → `v=spf1 include:amazonses.com ~all` — on the **`send` subdomain only**

   Use exactly the values Resend shows. These live on subdomains, so they **do not** conflict with the root MX
   (Mailgun) or the root SPF record. **Do not edit or add a second SPF record on `@`** — there must only ever be one.
3. Click **Verify** in Resend; wait until it says Verified.
4. **API key**: Resend → API Keys → create “production – sending access” → `RESEND_API_KEY`.
5. **Webhook**: Resend → Webhooks → Add endpoint `https://app.garrettwebbsolutions.com/api/webhooks/resend`,
   events: sent, delivered, delivery_delayed, bounced, complained, failed. Copy the signing secret → `RESEND_WEBHOOK_SECRET`.
6. In the app: Settings → Email → set **Sender name** “Garrett Webb Solutions”, **Sender email** e.g. `hello@garrettwebbsolutions.com`
   (any address on the verified domain), **Reply-to** = the inbox the team actually reads, and the **mailing address**
   (required in promotional emails). Send yourself a test, then turn on **Send emails**.
7. DMARC: current policy `p=none` is fine to start. After a few weeks of clean sending, consider
   `v=DMARC1; p=quarantine; rua=mailto:<your inbox>` — change it only once all senders (including any remaining
   GoHighLevel mail) are authenticated.

## Part 6 — Before launch (staging test)

Work through `LAUNCH_CHECKLIST.md` on the staging URL: forms → leads appear → notifications → confirmation email →
pipeline → drafts/publish/rollback → imports.

## Part 7 — Import GoHighLevel data

Export Contacts and Opportunities as CSV from GoHighLevel, then Settings → Data → Import. Imports never send emails
or trigger automations. Keep the CSV files as part of your records.

## Part 8 — Backups
See `docs/BACKUPS.md`.

## Part 9 — DNS cutover (requires explicit approval — changes the live site)

1. In Vercel → Project → Settings → Domains add: `garrettwebbsolutions.com`, `www.garrettwebbsolutions.com`
   (set to redirect to the apex), and `app.garrettwebbsolutions.com`.
2. Vercel displays the exact records to create. Typically an `A` record for `@` and `CNAME` records for `www` and `app`
   — **use the values Vercel shows for your project; do not copy example values.**
3. At Hostinger → DNS: replace only the `@` A record and the `www` record, and add `app`. **Leave MX, TXT (SPF, Google
   verification), `_dmarc`, and the Resend records unchanged.**
4. Wait for Vercel to show “Valid Configuration” and HTTPS certificates (minutes to a few hours).
5. Verify (Settings → Domains in the app shows green checks only when the domains are really served by this app),
   then complete the “After cutover” section of `LAUNCH_CHECKLIST.md`.

**Rollback:** if something is wrong, put the previous `@` A record (`162.159.140.166`) and `www` CNAME
(`sites.ludicrous.cloud`) back at Hostinger — GoHighLevel keeps serving the old site as long as the subscription is active.
Don’t cancel GoHighLevel until the new site has run cleanly and all data is exported.

## Costs (typical — verify current pricing)
Supabase Free (pauses after 7 days of inactivity on Free — **use Pro ($25/mo) for production** for daily backups and no pausing);
Vercel Hobby is free but for commercial use Vercel requires Pro ($20/mo per member) — Pro also enables per-minute cron;
Resend Free: 3,000 emails/month, 100/day; Turnstile: free.
