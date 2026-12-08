# Website 2.0 — design & SEO audit (December 2026)

Every page of the "Website 2.0 — modern redesign" draft was reviewed on desktop (1440px) and mobile (375px):
home, about, residential, commercial, gallery, contact, service area, all 8 city pages, the blog listing,
categories and articles. Findings are listed with what was changed. Nothing here is published until the draft is.

## The biggest SEO gap — fixed
**No page existed for any individual service.** "Roof cleaning Tupelo", "house washing Oxford MS" and
"driveway cleaning Tupelo" are what people search for, and every service link pointed at the same
/residential page. Google ranks a page that is clearly about one service in one area.

Added five dedicated service pages (editable in Sites → Content like any other page):

| Page | Address | Targets |
|---|---|---|
| House washing | /house-washing | house washing, soft wash, brick & vinyl siding cleaning |
| Roof cleaning | /roof-cleaning | roof cleaning, black streaks, algae & moss removal |
| Driveway & concrete cleaning | /driveway-concrete-cleaning | driveway, sidewalk, patio, pool deck cleaning |
| Deck & fence cleaning | /deck-fence-cleaning | deck, dock, wood & vinyl fence cleaning |
| Gutter cleaning | /gutter-cleaning | gutter & downspout cleaning, gutter brightening |

Each has unique copy, an honest "what affects the price" section (cost searches are common), before/after
photos, process, reviews, a service-specific FAQ (eligible for FAQ rich results), links to all 8 city pages,
related articles and a quote form. Menus, footer, home and residential cards now link to them.

## Other SEO changes
- **Structured data:** Service schema on service and city pages; BreadcrumbList on city pages, articles and
  blog listings; richer BlogPosting (absolute image, publisher logo, canonical URL); business schema now
  states the home city (Tupelo, MS) and lists the services offered.
- **City pages:** removed the duplicate H1 (each had two), the stray client logo and the repeated in-text
  quote box; added "Our services in {city}" links to every service page, local before/after photos and
  reviews that don't name a different town; review count wording made consistent (100+).
- **Internal linking:** every article now ends with a link to the matching service page; service pages
  link to related articles and every city; city pages link to every service.
- **Duplicate listing:** /articles now points search engines to /blog as the main article list.
- **Map:** the Google map was missing on Contact and Service area (a bug); it's back.

## Design & usability changes
- Contact: shorter banner so the form starts higher; removed country/state/ZIP from the quote form.
- Forms: 16px fields on phones (stops iPhone zoom-in), larger checkbox tap targets.
- Faster pages: before/after sliders, service cards and the gallery now load resized modern images instead
  of full 1400px JPEGs.
- Motion: page-entrance animation shortened (text visible sooner); the hero slider sweep is kept.
- Before/after strips get previous/next arrow buttons for mouse users.
- Reviews sections show a "5.0 on Google · 100+ reviews" badge linking to the Google reviews.
- Articles: table of contents on long articles, narrower line length for easier reading.
- Home: calmer hero overlay, a real house photo on the main service card, an "after" photo on the final
  quote section, and a shorter page (the "Why Tupelo chooses" section is hidden — switch it back on in the
  editor any time). City grids no longer leave a lone city on its own row.
- Residential: the gutter card's photo now shows.

## About "guaranteeing" page-one rankings
No one can honestly guarantee a #1 Google ranking. The site now has what local ranking depends on that a
website controls: a page per service, a page per city, FAQ/Service/Breadcrumb schema, fast pages, internal
links and 31 local articles. The rest happens off the website:

1. **Google Business Profile** — the biggest factor for the map results. Keep services, service areas, hours
   and photos current; post weekly photos of real jobs.
2. **Reviews** — keep them coming (the review request automation and the /review short link are built in).
   Aim for steady new reviews that mention the service and town.
3. **Search Console** — after publishing, submit https://garrettwebbsolutions.com/sitemap.xml and watch which
   searches each page appears for.
4. **Consistent name/phone** on Facebook, Nextdoor, Yelp, BBB and local directories.

## Still worth doing (needs your photos or decisions)
- More unique before/after photos per service and per city (some photos repeat across pages).
- Gallery filters by service, and replacing photos that have "Before/After" text burned in.
- A professional team-at-work photo for About.

---

# Round 2 — contact page, city pages and site structure

## Contact page
**Critique.** A full-width banner pushed the form below the fold. The form was long, with no sense of
what happens after submitting. Calling and texting, which most local customers prefer, weren't prominent,
and nothing reassuring sat next to the form.

**Changes.**
- New contact layout:
  - The page heading and the quote form sit at the top of the page.
  - Big **Call** and **Text photos** buttons. Texting a photo is the fastest way to get a ballpark.
  - A three-step "What happens next".
  - A Google rating line and reassurance points.
- On phones, the form comes right after the heading, with the call and text buttons below it.
- Reviews, a map with every city, and FAQs follow the form.

## City pages (e.g. Saltillo)
**Critique.**
- The pages were the old site's text blocks in one long column.
- City seals and logos rendered full width.
- Services appeared as plain bullet lists.
- City pages weren't in the menu.

**Changes.**
- A full redesign:
  - A banner with trust points.
  - A lead section with a framed city photo.
  - **Photo cards for every service in that city.** They link to the city's own service page when there is one.
  - Local text reorganized into readable cards. Duplicate service lists, reviews and quote boxes were removed.
  - Before-and-after photos and reviews that don't mention other towns.
  - A city FAQ, with FAQ markup that Google reads.
  - A quote form and nearby towns.
- New **Service areas** menu listing every city. Services and Service areas are now the first two menu items.

## Service-in-city pages: the SEO recommendation
Creating every combination (7 services × 8 cities = 56 pages) would produce near-identical "doorway pages".
Google's spam policies specifically target those, and they can drag the whole site down.

The approach used instead:
1. **Service pages:** one strong page per service. There are now 7, with new **Fleet washing** and
   **Parking lot & sidewalk cleaning** pages.
2. **City pages:** one strong page per city, covering all services in that town.
3. **Service-in-city pages:** only where search volume and genuinely local things to say exist, which means
   **Tupelo and Oxford**. That makes 10 pages, such as /gutter-cleaning-tupelo-ms and /house-washing-oxford-ms.
   Each page has:
   - Its own written content: Tupelo's red clay and pine pollen; Oxford's rentals, move-in dates and game days.
   - Its own local FAQ.
   - Before-and-after photos, what's included, reviews, Service and FAQ markup, and links to the other
     services in that city.

Service pages now link each city to its local service page when one exists.

**Adding more service-in-city pages later:** use Sites → Content → **Services by City** → Add. Only add one
when there's enough work in that town to write something specific about it. Saltillo is the likely next
candidate.
