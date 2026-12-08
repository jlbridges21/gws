# Backups, exports and restoration

Garrett Webb Solutions owns all of its data. This page explains what is backed up, how to export it, and how to recover.

## Two very different kinds of “restore”

| | Website version rollback | Full database restore |
|---|---|---|
| Where | Sites → Versions → Restore | Supabase dashboard (or `pg_restore`) |
| Affects | Only website content (pages, text, photos, SEO, form labels) | **Everything**: contacts, opportunities, emails, settings, website versions |
| Undo | Restore another version any time | Data created after the backup is lost |
| Use when | A website change was a mistake | The database itself is damaged or data was deleted by mistake |

Website rollback never changes contacts, opportunities, team access or email history.

## What Supabase backs up (verify on your plan)
- **Free plan:** no downloadable automatic backups — rely on the weekly manual export below.
- **Pro plan:** daily automatic backups retained for 7 days (Database → Backups). Point-in-time recovery is a paid add-on.
- Supabase backups cover the database, **not** Storage files (uploaded photos, visitor attachments).

Plans change — confirm current retention under *Database → Backups* in your project.

## Recommended routine (low cost)
1. **Weekly**: Settings → Data → export Contacts, Opportunities and Form submissions (CSV). Keep them in a shared, access-controlled drive.
2. **Monthly** (or before big changes): full database dump from a computer with the Postgres tools installed:
   ```bash
   pg_dump "postgresql://postgres:[DB-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres" \
     --no-owner --no-privileges --format=custom --file=gws-$(date +%F).dump
   ```
   (Connection string: Supabase → Project Settings → Database. Store the dump encrypted — it contains customer data.)
3. **Media**: website images bundled with the site are in the code repository (`public/site-assets`). Images uploaded later live in
   the `media` bucket; download them periodically (Storage → media → select all → download) or with the Supabase CLI.
   Visitor photo attachments are in the private `submissions` bucket.
4. **Code & configuration**: the GitHub repository is the source of truth for the application. Keep a private, offline note of every
   environment variable *name* and where its value comes from (values live in Vercel; secrets can be regenerated except
   `UNSUBSCRIBE_SECRET` — losing it only invalidates old unsubscribe links, the suppression list itself is in the database).

## Restoring
- **Bad deployment (code)**: Vercel → Deployments → pick the previous good deployment → *Promote to Production* (instant).
- **Bad website edit**: Sites → Versions → Restore.
- **Database problem**: Supabase → Database → Backups → Restore (Pro), or restore a dump into a new project:
  ```bash
  pg_restore --no-owner --no-privileges --dbname "postgresql://postgres:[PW]@db.[NEW-REF].supabase.co:5432/postgres" gws-YYYY-MM-DD.dump
  ```
  then point Vercel’s Supabase environment variables at the new project and redeploy.

## Email history retention
Sent-email snapshots (`email_messages`) and activity history are kept indefinitely so past emails can be previewed exactly.
They are immutable by design. If you need to remove personal data for a person, use **Delete personal data** on the contact
(anonymizes the contact and their submissions); sent-email snapshots are retained as a business record — review this with
your legal advisor and, if required, purge specific rows with a deliberate SQL statement run by a technical person.
