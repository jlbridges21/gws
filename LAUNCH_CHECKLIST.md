# Launch checklist

Work top to bottom. Items marked 🔒 need an explicit decision/approval from the owners.

## Accounts & configuration
- [ ] Supabase **production** project created; migrations applied (`supabase db push`); public sign-ups **disabled**; redirect URLs set
- [ ] Supabase **staging** project (separate data) for testing
- [ ] Google OAuth client created and enabled in Supabase (optional)
- [ ] Vercel project created; Production + Preview environment variables set from `.env.example`
- [ ] `APP_ENV=production` only on the Production environment
- [ ] `CRON_SECRET`, `UNSUBSCRIBE_SECRET` generated; `INITIAL_ADMIN_EMAILS` set to the first founder
- [ ] Cloudflare Turnstile widget created with **real** keys (not test keys)
- [ ] Resend domain added and **Verified** (DKIM + `send` subdomain records only — no change to root MX/SPF)
- [ ] Resend webhook created → `RESEND_WEBHOOK_SECRET` set
- [ ] Scheduled email worker frequency decided (Vercel Pro per-minute cron, or Supabase pg_cron) — see ARCHITECTURE.md

## Platform setup (on the production deployment URL before DNS)
- [ ] First founder signs in; invites the other two founders; both accept
- [ ] Sites → Import original website (version 1 live)
- [ ] `npm run draft:redesign` (with production env vars) to add the unpublished “Website 2.0 — modern redesign” draft; review it in Sites → Overview, then publish when approved 🔒
- [ ] Settings → Email: sender name/email, reply-to inbox, mailing address; test email received
- [ ] Sites → Forms: notification recipients confirmed for **both** forms (Quick Quote, Free Quote) 🔒 correct addresses
- [ ] Automations → New Inquiry Confirmation reviewed; phone number correct; test email received
- [ ] Settings → Business: timezone; Sites → Content → Business information correct (phone, socials) 🔒
- [ ] Settings → Integrations: Google Analytics ID (existing: `G-Q68XZW9QYV`) 🔒 confirm; Search Console is already DNS-verified
- [ ] Settings → Email → **Send emails: On** 🔒

## Staging / pre-launch verification
- [ ] Compare every page with the original (see `website-reference/comparison/` and TEST_REPORT.md)
- [ ] Submit both forms on staging → lead, contact, opportunity, team notification, confirmation email, previews
- [ ] Drafts: edit → preview → publish → live; restore previous version
- [ ] Pipeline: drag stages; won/lost; reports
- [ ] Import GoHighLevel CSV exports (contacts, then opportunities) 🔒 authorize the import
- [ ] Backups: confirm Supabase plan backups; take a first `pg_dump` (docs/BACKUPS.md)
- [ ] 🔒 **Inbound email plan**: the domain’s MX points to Mailgun (GoHighLevel). Decide where `@garrettwebbsolutions.com` mail
      will be hosted after GoHighLevel (if any address is in use) and move it **before** canceling GoHighLevel

## DNS cutover 🔒 (requires explicit approval)
- [ ] Add domains in Vercel; copy the exact records Vercel shows
- [ ] At Hostinger change only `@` (A) and `www`, add `app`; leave MX/TXT/_dmarc/Resend records untouched
- [ ] Vercel shows Valid Configuration + certificates

## After cutover
- [ ] https://garrettwebbsolutions.com loads; `www` redirects to apex; all old URLs return 200 (run the URL check)
- [ ] https://app.garrettwebbsolutions.com/admin sign-in works
- [ ] Real form submission → lead + notifications + confirmation delivered (Settings → Email → Delivery history shows *Delivered*)
- [ ] `robots.txt` allows indexing; `sitemap.xml` lists the pages; submit sitemap in Search Console
- [ ] Settings → Domains shows both green
- [ ] Monitor for a week; then export everything from GoHighLevel (contacts, opportunities, conversations you want to keep)
- [ ] 🔒 Cancel GoHighLevel only after the above and after inbound email has been moved
