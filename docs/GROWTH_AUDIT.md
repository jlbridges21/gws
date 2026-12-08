# Platform & growth audit (Dec 2026)

Two lenses: (1) what an internal user needs to fully replace GoHighLevel day to day, and (2) what moves a
pressure-washing company toward $1M/year. Only high-impact, low-effort items were built; bigger ideas are listed
at the end so they can be picked up when the business is ready.

## What drives revenue for a local pressure-washing company
Revenue = leads × close rate × average job value × repeat rate. The cheapest levers, in order:
1. **Speed to lead** — the first company to call back usually wins. Leads should be contacted within minutes.
2. **Google reviews** — review count and recency drive Map Pack ranking and close rate. Ask every happy customer.
3. **Quote follow-up** — many quotes die from silence, not price. Two polite nudges recover jobs.
4. **Repeat & annual customers** — North Mississippi exteriors need cleaning yearly; past customers are the cheapest jobs.
5. **Knowing what works** — which marketing source produces *won* revenue, and which services earn the most.
6. **Accurate ad tracking** — if Google/Meta ads run, they must be told which clicks became quote requests or calls.

## Gaps found → what was built

| Gap (vs. GoHighLevel / growth need) | Built | Where |
|---|---|---|
| No view of leads nobody has called yet | **“Waiting for a first call”** list on the dashboard with lead age (red past your target), one-tap Call / Text / **Contacted** | Dashboard |
| No response-time target | Configurable target (5 min–24 h) | Settings → Business → Goals |
| No way to see progress toward a revenue goal | **Yearly revenue goal** tracker: won this year, pace line, ahead/behind, jobs needed at your average ticket | Dashboard, Settings → Business |
| “How did you hear about us?” answers weren’t used | Now becomes the **lead source**; **“Which marketing brings jobs”** table shows leads, wins, close rate and won value per source | Lead capture, Dashboard |
| No revenue by service | **Won revenue by service** + average job value | Dashboard |
| No review engine | **Google review link** setting, shareable short link **garrettwebbsolutions.com/review**, `{{business.review_url}}` email field, ready-made **Google review request** automation (sends 3 h after a job is moved to *Job Completed*) | Settings → Integrations, Automations |
| Quotes go cold | Ready-made **Quote follow-up** automation (day 2 and day 6 after *Quote Sent*; stops automatically when scheduled, won or lost) | Automations |
| No repeat-business engine | Ready-made **Annual cleaning reminder** (≈11 months after *Paid*; promotional, includes unsubscribe) | Automations |
| Leads only arrive by email | **Instant lead alerts** to Slack / Google Chat / Discord / Teams, and **text messages** to founders via Twilio | Settings → Integrations |
| Old site had Google Ads tag; new one didn’t | **Google Ads conversion tracking** (quote form + phone tap), **Meta Pixel** (Lead + Contact), **GA4 events** (`generate_lead`, `phone_call_click`) — live site only, no personal data | Settings → Integrations |
| Email setup required editing Vercel | **Guided 5-step email setup** with paste-in API key (verified before saving), webhook address to copy, domain status, test button | Settings → Integrations |
| No way to connect other tools later | **Zapier / Make webhook** — every new lead sent anywhere (Sheets, QuickBooks, Jobber, calendars), optional HMAC signature | Settings → Integrations |
| Finding a customer took several clicks | **Global search (⌘K / Ctrl+K)** across contacts, opportunities and pages | Sidebar |
| Contacts had Call/Email but no Text | **Text** button (opens your phone’s messaging app) | Contact page, dashboard |

All three ready-made automations are created **turned off**. Review them in Automations, edit the wording if you like,
and turn them on. The review request needs the Google review link (Settings → Integrations → Google reviews).

### How secrets are handled
Keys pasted in Settings are encrypted (AES-256-GCM) in a table only the server can read; the UI only ever shows the last
4 characters. A value set as a Vercel environment variable always wins. Webhook targets must be public `https://` URLs.

## Recommended next (not built — bigger or needs a decision)
- **Two-way SMS with customers** (texting from the platform, SMS confirmations/review requests): needs A2P 10DLC
  registration, consent handling and an inbox UI. The Twilio connection added here is the foundation.
- **Online booking / scheduling** and **quotes & invoices with online payment** (or a Jobber/QuickBooks sync via the
  Zapier hook). Excluded from the original scope; revisit once lead volume justifies it.
- **Instant price estimator** on the website (e.g. house size → ballpark range). High conversion potential, but needs
  your real pricing rules.
- **Google Business Profile API** (pull review count/rating to the dashboard, reply to reviews): requires Google API
  approval for the business profile.
- **Address autocomplete** on the quote form (Google Places): small cost per lookup; useful once volume grows.
- **Maintenance-plan customers** (recurring service list + reminders): build when you start selling plans.
