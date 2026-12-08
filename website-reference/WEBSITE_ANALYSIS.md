# garrettwebbsolutions.com — Website Analysis & Recreation Notes

Source: the archived GoHighLevel (GHL) site in `website-reference/` (rendered DOM, copy, screenshots at 1440 / 768 / 390,
asset inventory, crawl sitemap). Measurements below were taken from `rendered-html/*.html` with a Playwright
extractor (computed styles + boxes at 1440px and 390px). The recreation lives in `src/app/(site)`, `src/components/site`,
`src/content` and `src/lib/site`.

---

## 1. Page inventory & URL structure

| Path | Template | Notes |
|---|---|---|
| `/` | Home | Header nav links to `/home` (same content). |
| `/home` | duplicate of `/` | No canonical on the original. **Recreated as a 308 redirect to `/`.** |
| `/about-us` | About | |
| `/residential` | Residential services | |
| `/commercial-services` | Commercial services | |
| `/gallery` | "Our Work" | 4-column masonry gallery (55 photos) + a GHL Reputation review widget (omitted, see §11). |
| `/contact-us` | Contact | Full "Free Quote" form; page-level fixed background photo; header overlays it; **two footers** on the original. |
| `/service-area` | Service area | Original `<title>` was **empty** → recreated as "Our Service Area \| Garrett-Webb Solutions" (flagged). |
| `/pressure-washing-{tupelo,oxford,saltillo,pontotoc,amory,fulton,baldwyn,new-albany}-ms` | City template | Hero + custom-HTML body (intro + panels + CTA). **Fulton's title says "Amory"** ("Pressure Washing in Amory, MS \| …") and its description also says Amory — preserved verbatim, flagged for the owner to fix in the CMS. |
| `/articles` | Article grid | 6 newest posts, "More stories" → `/blog`. |
| `/blog` | GHL blog listing | Older GHL header ("RESIDENCIAL SERVICES" typo preserved), no footer, 4 posts/page, pagination (`?page=2`). |
| `/blog/category/commercial` | listing | Same template, title "Commercial Property Maintenance". |
| `/blog/author/67ed3e687cf6cc5057ac01f2` | listing | Title "Garrett Webb solutions". |
| `/blog/tag/<tag>` | listing | 36 tag pages generated from post tags; spaces encoded `%20`; canonical = self. |
| `/post/<slug>` ×6 | Post | No site header/footer on the original (bare GHL blog-post template). |
| `/privacy-policy`, `/privacy`, `/terms`, `/terms-and-conditions`, `/free-quote`, `/services` | **404 on the original** | Not invented. Unknown paths go through the redirect table, then the custom 404. |

Posts: `dirty-exteriors-and-google-review` (2025-12-23), `hire-pressure-washing-company` (2025-04-08),
`tupelo-commercial-pressure-washing` (2025-04-03), `storefront-cleaning-mistakes`, `commercial-concrete-cleaning-liability`,
`commercial-pressure-washing-schedule` (all 2025-04-02). Only `dirty-exteriors…` had a canonical tag on the original.

## 2. Navigation

**Main header** (all pages except blog listings/posts): logo (101×91) left; nav HOME · ABOUT US · SERVICES ▾ · OUR WORK ·
ARTICLES · CONTACT US (Montserrat 14px/500 uppercase, black); right column: phone button "662.584.6019"
(white, 2px navy border, radius 15) above a navy "FREE QUOTE" button (both 219px wide, Montserrat 16/600).
SERVICES links to `/service-area` and opens a dropdown: Commercial Services · Residential Services · Our Service Area.
Nav "HOME" pointed at `/home` on the original; the recreation links to `/`.

**Mobile (≤767px)**: logo + hamburger; full-screen white menu (close ×, items stacked, SERVICES with a chevron that
expands the sub-items) — matches `screenshots/states/mobile-nav-open.png`. The home page additionally shows a full-width
phone button under the header (a mobile-only section on the original; modelled as `chrome.mobilePhoneBar`).

**Blog header** (legacy, `/blog*` only): logo, HOME · ABOUT US · RESIDENCIAL SERVICES · COMMERCIAL SERVICES · OUR WORK ·
CONTACT US, phone + "BOOK NOW" buttons.

**Footer** (light-blue tint): logo · "Our Services" (Pressure/Power/House/Roof Washing, Concrete Cleaning | Deck/Fence
Washing, Gutter Cleaning, Soft Washing, Articles→/articles) · "Our Area" (link to /service-area; Tupelo, Oxford, Saltillo,
New Albany, Pontotoc → city pages) · BOOK NOW → /contact-us · "Follow Us" (Facebook, Instagram) ·
"Garrett Webb Solutions LLC © 2025 All Rights Reserved". A Google "Add to favorites" (swg) button sat under the footer — omitted.

## 3. Per-page sections (as modelled in the CMS)

- **Home**: hero (team photo, "Northeast Mississippi's #1 Rated Pressure Washing Company", CTA, Google 100+ Reviews badge) →
  intro + navy service-area card (Google Map embed, city links, SEE OUR SERVICE AREA) → POPULAR SERVICES (6 image cards on
  charcoal) → quote form card + church-steeple photo → "Real Reviews from Real Customers." (5 review cards, 3 staggered
  columns, "5.0 Star Review Average!") → How It Works (3 step images + "Let's Get Started") → OUR RECENT PROJECTS
  (15-photo slider + Jessi Stevenson review + VIEW OUR GALLERY) → "Why Garrett-Webb Solutions is Tupelo's #1 Choice…" (3 features).
- **About Us**: hero → About Garrett-Webb (text + 6-photo slider) → WHAT WE STAND FOR (3 features) → WHY CHOOSE (text) →
  MEET THE OWNERS (Will Webb, Holt Garrett + navy closing banner) → text card + "CONTACT US TODAY" quick-quote form.
- **Residential**: hero → House washing services (text + 9-photo slider) → WHAT WE CLEAN (6 icon features on navy) →
  Why Residential Pressure Washing Matters (+ Rob Caldwell review) → photo mosaic + navy "Why Homeowners Trust…" card →
  Real Reviews from Local Homeowners (3 cards + See All Google Reviews →) → OUR SIMPLE 3 STEP PROCESS → text card + form.
- **Commercial**: hero → WHY CLEAN BUSINESSES WIN (tinted card + 7-photo slider + SEE OUR WORK) → WHAT WE CLEAN FOR
  BUSINESSES (6 icon features on navy) → Why Businesses Choose… (tinted card + 2 reviews around a church photo) →
  "Trusted by Local Businesses…" logo band (Tupelo PSD, Ace Hardware, Delta Gamma on sky blue) → 3-step process → text card + form.
- **Gallery**: hero → intro → 55-photo masonry (captioned "Garrett-Webb Solutions", radius 8, max-height 370).
- **Contact**: header over background photo → "📢 Get a Fast & Free Quote Today!", subheading, 4 ✔️ lines → full quote form
  → footer → second (compact) footer.
- **Service Area**: hero → intro (two text blocks with ✓ lists) + navy map card → 8 city tiles (photo, navy overlay, serif
  city names, hover underline) → "Why … Mississippi's #1 Choice" features.
- **City pages**: hero (city photo) → intro heading + floated photo → tinted / outlined panels → CTA panel
  ("📞 Request Your Free Quote…") + italic note. Tupelo uses stacked panels; the other seven use the "grid" spacing.

## 4. Forms

Both are GHL forms; options were taken from the embedded field definitions (`picklistOptions`).

**`quick_quote`** (Home, About, Residential, Commercial) — submit "Get in touch TODAY!"
| id | type | label | required | options / placeholder |
|---|---|---|---|---|
| `full_name` | text | Full Name | ✔ | "Name or Company Name" |
| `phone` | tel | Phone Number | ✔ | "Phone #" |
| `email` | email | Email | ✔ | "Email" |
| `contact_method` | checkboxes | Best way to contact you? | | Call, Email, Text |
| `services` | multiselect | Service Details | | House Wash, Driveway/Sidewalk, Roof Cleaning, Deck/Fence, Commercial Property, Other (Short Answer) |
| `referral_source` | select | How did you hear about us? | | Google Search, Facebook Ad, Referral, Repeat Customer, Other |
| `message` | textarea | Tell us more... | | "How can we help you?" |

**`free_quote`** (/contact-us) — submit "Get a FREE Quote!"
`full_name`* ("Full Name or Company Name"), `phone`*, `email`*, `address` (Street Address), `country` (select), `city`,
`state`, `postal_code`, `services` (multi, "Service Details (Select all that apply)", placeholder "What do you need
cleaned?"), `property_type` (Residential / Commercial / Other), `contact_method` (Call/Email/Text), `referral_source`,
`photos` (file, up to 10, images + PDF, 10 MB each, with the original help text), `message` ("Let us know any additional
details you want to share"). The original's Google-Places "Search address" box is not recreated (third-party autocomplete);
the street/city/state/postal fields remain.

Submission: multipart POST to `/api/forms/submit` per `src/lib/forms/contract.ts` (idempotency key per mounted form,
honeypot `website`, `startedAt`, source page, referrer, UTM params, Turnstile token when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set).

## 5. Business information (only what the site states)

- Name: Garrett-Webb Solutions / legal: **Garrett Webb Solutions LLC**; owners Will Webb & Holt Garrett.
- Phone: **662.584.6019** (`tel:6625846019`). No email address, street address or business hours are published.
- Socials: Facebook `https://www.facebook.com/profile.php?id=100063639053260`, Instagram `https://www.instagram.com/garrettwebbsolutions/`.
- Google: search link "Garrett Webb Solutions Tupelo, Mississippi"; Maps place `0xab1283975f4f96e7:0x2a12f7e96e4b27b7`.
- Service areas: Tupelo, Oxford, Saltillo, Pontotoc, Amory, Fulton, Baldwyn, New Albany (Northeast Mississippi).
- Claims in copy vary ("60+", "65+", "40+", "100+" five-star reviews) — preserved verbatim.

## 6. Design system

- **Fonts**: Montserrat (headings, nav, buttons, most copy), Lato (body paragraphs, footer lists; GHL requested weight 500
  which Lato does not have → renders 400), Inter (form labels/inputs; city pages *declare* Inter but rendered with the
  Helvetica/Arial fallback), Arial (review cards), Times (city tile names, Google badge caption), system UI (blog posts).
  Self-hosted via `next/font`: Montserrat + Inter (root layout), Lato (site layout).
- **Colors**: navy `#203056` (rgb 32,48,86) and `#212e55` (33,46,85) — used interchangeably; button ink `#212c47`;
  sky button `#8cbce0`; light tint `rgba(215,233,246,.41)` (≈ `#eff6fb` on white); charcoal band `rgba(33,35,40,.8)`;
  hero overlay `rgba(33,44,71,.8)` with the photo at 30% opacity; review stars `#f6ad55`, review text `#2d3748`,
  card border `#718096`; feature text `#5a5a5a`; icon grey `rgb(203,213,224)`; form text `#2c3345`, inputs `#efefef`
  with `#acacac` border; blog tag pills `#d1fadf`.
- **Type scale (desktop)**: hero 35–40px/700 (+20–28px subheads), section titles 32px/700 (display 50px, reviews 43px,
  projects 42px), card/feature titles 20–31px, body 18–23px, buttons 16–20px/600, nav 14px/500.
- **Layout**: GHL grid — 1170px container, rows padding 15px 0, columns padding 10px 5px, sections padding 20px 0.
- **Radii**: buttons 10px (sky) / 15px (navy); cards 15px; review cards 10px; images 5–8px; city tiles 20px.
- **Breakpoints**: GHL switches to the stacked mobile layout at ≤767px; desktop layout is used down to 768px (the original
  tablet header overflowed — logo clipped). The recreation switches the header to the hamburger at ≤1023px.

## 7. SEO

Titles/descriptions/keywords/OG images for every page are preserved in content (`pages.*.seo`, `collections.*.seo`,
`blog.seo`, `blog.tagSeo`). OG image on Home/About/Contact = `seo/og-default.png` (the GWS logo graphic); posts use their
cover. Original canonicals: none on static pages; self-canonicals on tag pages and one post. The recreation emits an
absolute self-canonical on every page (`NEXT_PUBLIC_SITE_URL`), Open Graph + Twitter cards, `robots` noindex when a page
or global indexing is off, a sitemap of live indexable pages (61 URLs), `robots.txt` (disallow-all outside production),
and **LocalBusiness (HomeAndConstructionBusiness) JSON-LD** built only from content (name, legal name, phone, URL, logo,
areaServed cities, sameAs socials) — no ratings, reviews or address invented. No structured data or Search Console
verification tag existed on the original; verification is now configured in settings (`gsc_verification`).

## 8. Analytics & integrations found (not carried over as code)

- Google Analytics 4 **G-Q68XZW9QYV**, Google Ads **AW-16952900700**, Google Tag Manager **GTM-TFD4BNT8**.
  The recreation loads GA4 only when `business_settings.ga_measurement_id` is set **and** `APP_ENV=production`; never on
  previews/admin. Ads/GTM are not loaded (configure later if wanted).
- GHL chat widget ("Hi there, have a question? Text us here"), GHL forms/intl-tel-input/libphonenumber, GHL Reputation
  review widget (gallery), Google News "swg" (Add to favorites), Cloudflare Turnstile (GHL forms), "Back to top" button
  (custom code, desktop), Google Maps embeds.

## 9. Assets

All originals were downloaded from the underlying URLs (`assets.cdn.filesafe.space/…`, `storage.googleapis.com/msgsndr/…`),
not the `images.leadconnectorhq.com` resizing proxy, then normalized into `public/site-assets/` (photos re-encoded to
≤1400px JPEG q72; icons/cards/logos kept as PNG). **Total ≈ 21 MB** (gallery 14 MB, heroes 3 MB, service-area tiles 3 MB).
Folders: `heroes/`, `gallery/` (project-<id>), `services/` (6 card images with baked-in text), `process/` (3 step cards),
`icons/` (residential/commercial line icons), `clients/` (Tupelo PSD, Ace Hardware, Delta Gamma), `commercial/church-campus.webp`,
`about/` (owners), `blog/`, `service-areas/` (8 tiles), `seo/og-default.png`, `third-party/`. Every image keeps its GHL
media id (`mediaId`) in content.

Third-party images hotlinked by the original and downloaded only to keep the pages faithful (provenance — **owner should
replace with their own photos; licensing is unknown**): wallpapers.com Google 5-star graphic (home badge);
pryormorrow.com Delta Gamma house (Oxford); gstatic thumbnail (Saltillo); bnsf.com downtown Amory; wixstatic Fulton image;
tripadvisor Baldwyn photo; justshortofcrazy.com New Albany photo; Tupelo Fairpark statues (Tupelo post).

Failed / not downloaded: `mpartner.olemiss.edu/…284925018_…jpg` (Pontotoc page photo — the host now redirects to an HTML
page; the Pontotoc intro renders without a photo); the inventory's other "error" entries were a redirect for the
wallpapers.com image (re-fetched successfully with redirects) and the Turnstile script (not an asset).

## 10. What the CMS can edit (contract: `src/content/schema.ts`, `src/content/registry.ts`)

Everything visible is content: business info & socials, header/blog-header/footer navigation, each page's SEO and
ordered sections (16 section types, each with an editing spec), service areas (city pages are generated from this
collection — add a city and its page, tile, sitemap entry and JSON-LD `areaServed` appear), testimonials, gallery,
posts/categories/authors (blog listings and tag pages are generated), both forms (labels, placeholders, required/enabled,
options, success message), and global SEO switches (indexing, sitemap, extra disallows). Not editable as text: the six
"Popular services", three "process" cards and the residential/commercial icons are images with text baked in on the
original — they are editable as images (with alt text).

## 11. Intentional discrepancies vs. the original

1. GHL chat widget omitted. 2. Google "Add to favorites" (swg) button omitted. 3. GHL Reputation review widget on /gallery
omitted (it rendered as an empty ~784px band in the archive) together with the empty 140px section after it — the gallery
page is ~800px shorter. 4. "Back to top" floating button omitted (desktop-only custom script). 5. Google-Places address
search on the contact form omitted. 6. `/home` → 308 to `/`. 7. Empty `/service-area` title filled in. 8. One `<h1>` per
page: the original used `<h1>` for nearly every heading (and even list items); the recreation uses h1 for the page title
and h2/h3 elsewhere with identical styling. 9. Header uses the hamburger menu up to 1023px (the original desktop header
overflowed at tablet widths). 10. Feature icons are inline SVG approximations of the Font Awesome glyphs. 11. Sliders
autoplay with a 5s interval and start at the first slide (archived screenshots caught them mid-rotation). 12. Gallery photos
got descriptive alt text (they had none). 13. Blog post bodies are sanitized: inline styles from an allow-list are kept so
designs match, scripts/handlers are dropped; the one JavaScript "Show" toggle (dirty-exteriors post) became a native
`<details>` element. 14. Google Maps embed now loads the place card (the archive showed "Place info couldn't load").
15. When Turnstile is configured its widget adds ~65px above the submit button.
