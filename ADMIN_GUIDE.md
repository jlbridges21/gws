# Garrett Webb Solutions — Admin guide

The business platform lives at **https://app.garrettwebbsolutions.com**. Everything is in the left sidebar:
**Dashboard · Sites · Contacts · Opportunities · Automations · Settings**. Your account menu (bottom-left) has Account and Sign out.

---

## Signing in
- Use **Continue with Google** with the email address you were invited with, or your email and password.
- Forgot your password? Click **Forgot password?** on the sign-in page.
- Only invited people can get in. Signing in with any other Google account is refused.

## Team members
**Settings → Team**
- **Invite**: enter their email → they get an email with a one-time link (valid 24 hours). If the email can’t be sent, you’ll see a link to copy and share yourself.
- **Resend** or **Cancel** pending invitations.
- **Remove** someone’s access: takes effect immediately, even if they’re signed in. You can’t remove the last person on the team.

## Leads
Every website form submission becomes:
1. a **contact** (or is attached to an existing contact with the same email/phone),
2. a new **opportunity** in your first pipeline stage (unassigned), and
3. **team notification emails** plus the customer’s **confirmation email** (if turned on).

If an inquiry’s email matches one contact but its phone matches a different one, we never merge them automatically —
the contact is flagged **Needs review** so you can decide.

### Dashboard
Pick a date range (Today, Last 7/30 days, This month, This year, or Custom). Hover the ⓘ next to each number for its exact definition.
- **Won value** = the dollar values you entered on opportunities marked *Won* — it isn’t accounting revenue.
- **Conversion rate** = of the opportunities created in the period that have been closed, the share marked Won.

### Contacts
- Search, sort and filter; **Add contact**; click a name for the full record.
- On a contact: call/email buttons open your phone or email app; see every form submission (all original answers and photos),
  opportunities, notes, emails sent (with **Preview Email**), automations, and the activity timeline.
- **Archive** hides a contact and stops automated follow-ups; **Restore** brings them back. Nothing is deleted.
- **Delete personal data** (on the contact page) anonymizes a person on request. It can’t be undone.

### Opportunities (pipeline)
- Drag cards between stages, or use a card’s **⋯ → Move to** menu. On phones, use the list view.
- **Won / Lost** are separate from the stage. Mark an opportunity **Won** when the customer commits (for example when
  the job is scheduled) — it can keep moving through *Job Completed* and *Paid*. Lost opportunities are kept for reporting;
  you can **Reopen** them.
- **Customize pipeline**: add, rename, recolor, reorder or remove stages, and choose which stage new website inquiries
  start in. A stage with opportunities can only be removed after choosing where they move. Stages used by an automation
  must be removed from the automation first.

## Website
**Sites → Overview** shows the live site, when it was last published, and your drafts.

### Editing safely: drafts
All website changes are made in a **draft** — a private copy. The live website doesn’t change until you **Publish**.
You can have several drafts at once (e.g. “Summer services”, “New photos”); each is independent.

1. **Sites → Create draft** (starts as a copy of the live website).
2. **Sites → Content**: pick a page from **Editing**, then click a section in the preview (or in the list) and change text,
   buttons, photos, reviews, etc. Changes save automatically (“All changes saved”) and appear in the preview.
3. Use the **desktop / tablet / phone** buttons to check how it looks on each device.
4. Click **Publish** → confirm. The live website updates within seconds. No developer needed.

If two people edit the same draft at once, the second save is stopped (“Conflict — reload needed”) so nobody overwrites anyone.

### Restoring a previous version
**Sites → Versions → Restore** next to any previously published version. The old content goes live immediately and the
newer versions are kept, so you can switch back. Restoring affects website content only — never contacts, opportunities,
emails or settings — and it doesn’t change the website’s code.

### Photos
**Sites → Media**: drag photos in to upload (large photos are resized automatically). Click a photo to rename it or add a
default description (alt text). In the editor, any photo field has **Choose photo / Replace / Remove**. Photos used by the
live site, a saved version, or a sent email can’t be deleted.

### Services, service areas, reviews, gallery, blog
In **Sites → Content → Editing**, choose under *Content used across pages*:
- **Service Areas** → **Add city** creates a new city page at `/pressure-washing-<city>-ms` (starts unpublished — fill it in,
  switch on **Published**, then publish the draft). It appears in service-area lists automatically.
- **Testimonials**, **Gallery**, **Services**, **Blog posts** (new posts start unpublished), categories and authors.
- **Business information**, **Header & menu**, **Footer**, **Blog settings** are under *Site-wide*.

### SEO
**Sites → SEO**: choose a page to edit its Google title, description and sharing image (with previews). *Whole website*
holds search-engine visibility (turning it off asks for confirmation), the sitemap, and the default sharing image.
**Redirects** sends old addresses to new ones (effective immediately).
Google Analytics and Search Console verification: **Settings → Integrations** (effective immediately).

### Forms
**Sites → Forms**: for each form you can
- change labels, placeholders, required fields, choices, button text and the thank-you message (**Fields** — in a draft, then publish),
- set **who gets notified** (any number of addresses; each gets an individual email). Tip: if you list a shared inbox that
  forwards to the founders *and* the founders individually, people get duplicates.
- edit the **notification email**, send a **test notification**, see the form’s **submission history**, and manage the
  customer emails tied to the form.

## Automated emails
**Automations** lists every automated email sequence with its trigger and status.
- **New Inquiry Confirmation** is set up for you (“Thanks for Your Inquiry!”). Open it to edit the subject and text.
- **Insert field** adds personal details like the customer’s first name. **Preview Email** shows exactly what the customer
  will see (desktop and phone); **Send test email** sends it to you only.
- **Follow-ups**: add a **Wait** step (minutes/hours/days) and another **Email** step. The summary shows when each email goes out.
- **Turn off** stops new enrollments and cancels emails that haven’t gone out. Turning it back on won’t resend them.
- Editing an automation doesn’t change emails already scheduled for people who are in it; they finish the version they started.
- Choose what stops a sequence (for example when the opportunity reaches *Job Scheduled*, or is marked Won/Lost).
- Promotional emails (marketing follow-ups) automatically include an unsubscribe link and your mailing address; people who
  unsubscribe never get promotional emails again, even if they submit another inquiry.

### Email history
**Settings → Email → Delivery history**: every email with its status — *Scheduled, Sent (accepted by the provider),
Delivered, Bounced, Failed, Canceled, Suppressed, Delivery unconfirmed*. **Preview Email** shows the exact email that was
sent, even if the template changed later. Failed emails can be retried; “Delivery unconfirmed” ones should be checked first
because they may already have arrived.

## Data
**Settings → Data**
- **Import from GoHighLevel**: export Contacts and Opportunities as CSV from GoHighLevel, upload, match the columns,
  review the preview, and confirm. Imports never send emails or start automations. Download the error report for any rows
  that couldn’t be imported.
- **Export** contacts, opportunities, form submissions, notes and activity as spreadsheets any time.
- Backups: see `docs/BACKUPS.md`.

## Settings at a glance
| Section | What it controls | When changes take effect |
|---|---|---|
| Business | Timezone; summary of public business info | Immediately (public info changes via a website draft) |
| Team | Invitations and access | Immediately |
| Email | Sender name/address, reply-to, mailing address, send on/off, suppression list, delivery history | Immediately |
| Domains | Status of garrettwebbsolutions.com and app.garrettwebbsolutions.com | — |
| Integrations | Google Analytics, Search Console, connection status | Immediately |
| Data | Import / export | — |
| Activity | History of important actions | — |

## Growth tools (added Dec 2026)
- **Search anything:** press ⌘K (Mac) or Ctrl+K, or click Search in the sidebar.
- **Waiting for a first call** (Dashboard): new leads nobody has contacted yet, oldest first. Red means it’s past your
  response target (Settings → Business → Goals). Tap **Contacted** after you reach them — it moves the card to the next stage.
- **Revenue goal** (Dashboard): set your yearly goal in Settings → Business → Goals to see whether you’re on pace.
- **Which marketing brings jobs** (Dashboard): leads, wins and revenue by “How did you hear about us?” answer.
- **Reviews:** add your Google review link in Settings → Integrations, then turn on **Google review request** in
  Automations. Share **garrettwebbsolutions.com/review** on cards, invoices and the truck.
- **Ready-made automations** (off until you turn them on): *Quote follow-up*, *Google review request*, *Annual cleaning reminder*.
- **Instant lead alerts:** Settings → Integrations → Team chat alerts or Text message lead alerts.
- **Connect other tools:** Settings → Integrations → Zapier / Make sends every new lead to anything those tools support.
See `docs/GROWTH_AUDIT.md` for the reasoning and what to build next.
