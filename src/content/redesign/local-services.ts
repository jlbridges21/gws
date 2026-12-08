import type { LocalService, SiteContent } from '../schema';
import { SERVICE_PAGE_PATHS } from './service-pages';

/**
 * Website 2.0 — service-in-city pages for the two main markets (Tupelo and Oxford).
 * Each page has its own local copy and questions; photos, included work and the general FAQ come
 * from the service page. Smaller towns are covered by their city page instead of thin duplicates.
 */

type Key = 'houseWashing' | 'roofCleaning' | 'concreteCleaning' | 'deckFenceCleaning' | 'gutterCleaning';
type Copy = { sub: string; intro: string; localHeading: string; local: string; faq: { q: string; a: string }[]; description: string };

const LABEL: Record<Key, string> = {
  houseWashing: 'House Washing',
  roofCleaning: 'Roof Cleaning',
  concreteCleaning: 'Driveway & Concrete Cleaning',
  deckFenceCleaning: 'Deck & Fence Cleaning',
  gutterCleaning: 'Gutter Cleaning',
};

const TUPELO: Record<Key, Copy> = {
  houseWashing: {
    sub: 'Soft washing for vinyl, brick and painted homes across Tupelo — from established neighborhoods to brand-new builds.',
    description: 'House washing in Tupelo, MS. Safe soft washing removes mildew, pollen and red clay from vinyl, brick and painted siding. Locally owned, insured. Free quotes.',
    intro: '<p>We’re based in Tupelo, so this is the work we do most: washing homes in older neighborhoods with mature shade trees, newer subdivisions where builders left red clay on fresh brick, and everything in between.</p><p>Our <strong>soft wash</strong> uses low pressure and a biodegradable cleaner to remove mildew, algae, pollen and dirt from vinyl, brick, Hardie board and painted wood — without forcing water behind siding or stripping paint.</p>',
    localHeading: 'What Tupelo weather does to your siding',
    local: '<p>Tupelo’s long, humid summers and mild winters give mildew and algae almost a full year to grow, especially on north-facing walls and homes shaded by oaks and pines. Each spring, pollen coats everything yellow-green, and summer storms splash red clay up foundations and onto lower siding.</p><p>Most Tupelo homeowners get the best value from a wash once a year — usually late spring after pollen season — with shaded or wooded lots every 6 to 9 months. If you’re selling, hosting a gathering or just tired of the green streaks, we can usually get you on the schedule quickly.</p>',
    faq: [
      { q: 'How soon can you wash my house in Tupelo?', a: 'Tupelo is home base for our crew, so we can usually schedule within a week or two — sooner in slower seasons. Send photos for a quick quote.' },
      { q: 'Can you remove red clay from new brick in Tupelo subdivisions?', a: 'Usually, yes. Construction clay on newer brick generally comes off well with the right cleaner and technique. Clay that has set for years may lighten rather than vanish, and we’ll tell you up front.' },
      { q: 'Do you wash homes in neighborhoods around Tupelo too?', a: 'Yes — Tupelo and the surrounding area, including Saltillo, Belden, Plantersville and Verona. If you’re close by, just ask.' },
    ],
  },
  roofCleaning: {
    sub: 'Black streaks, algae and moss removed from Tupelo roofs with a gentle soft wash — never high pressure.',
    description: 'Roof cleaning in Tupelo, MS. Soft wash removes black streaks, algae and moss without damaging shingles. Locally owned and insured. Free quotes.',
    intro: '<p>Drive through almost any Tupelo neighborhood and you’ll see roofs with dark streaks running down from the ridge. That’s algae, and in our humid climate it spreads from roof to roof.</p><p>We clean shingle, metal and tile roofs with a <strong>low-pressure soft wash</strong> that kills algae, moss and lichen at the root and rinses clean — the method shingle manufacturers recommend — so your roof looks newer and lasts longer.</p>',
    localHeading: 'Why Tupelo roofs streak so fast',
    local: '<p>Shade from mature trees, warm nights and frequent rain keep Tupelo roofs damp, which is exactly what roof algae needs. North-facing slopes and roofs under pines and oaks usually streak first, and moss follows where leaves and needles collect.</p><p>A professional soft wash typically keeps a Tupelo roof clean for two to four years. Pair it with a house wash and gutter cleaning on the same visit and the whole home is done at once, for less than separate trips.</p>',
    faq: [
      { q: 'Will washing my Tupelo roof void my shingle warranty?', a: 'Not with a soft wash. Pressure washing can remove granules and void warranties; the low-pressure method we use is the one major shingle manufacturers recommend for algae removal.' },
      { q: 'How long does a roof cleaning take in Tupelo?', a: 'Most single-story homes take a few hours. Steep or two-story roofs can take most of a day because of the extra safety setup.' },
      { q: 'Do you clean church and commercial roofs in Tupelo?', a: 'Yes. We’ve cleaned steeples and church campuses and can work on commercial roofs with the right access equipment.' },
    ],
  },
  concreteCleaning: {
    sub: 'Driveways, sidewalks, patios and pool decks across Tupelo cleaned evenly — no stripes, no etching.',
    description: 'Driveway and concrete cleaning in Tupelo, MS. Surface cleaning removes dirt, mildew, oil and red clay from driveways, sidewalks and patios. Free quotes.',
    intro: '<p>Concrete in Tupelo takes a beating: red clay tracked in from the yard, black mildew in shady spots, rust from sprinklers and oil where cars park. Over time a light gray driveway turns patchy and dark.</p><p>We clean driveways, walkways, patios and pool decks with a <strong>professional surface cleaner</strong> for even, stripe-free results, pre-treat stains and post-treat to slow mildew from coming back.</p>',
    localHeading: 'Keeping Tupelo concrete clean longer',
    local: '<p>Shade and humidity are the biggest reasons Tupelo concrete turns dark — mildew grows in the pores of the surface. Driveways and walks along the north side of a home or under trees usually need the most attention.</p><p>Many Tupelo homeowners clean concrete every one to two years, often at the same time as a house wash. If you’re getting ready to sell, a clean driveway and walkway is one of the cheapest ways to improve curb appeal in listing photos.</p>',
    faq: [
      { q: 'Can you remove red clay stains from my Tupelo driveway?', a: 'In most cases. Fresh clay comes off well; older, deep clay staining often lightens significantly. We pre-treat and will tell you what to expect before we start.' },
      { q: 'Do you clean commercial sidewalks and lots in Tupelo too?', a: 'Yes — storefront sidewalks, entrances, drive-thrus and parking areas, usually before opening or after closing.' },
      { q: 'How long until I can park on it?', a: 'You can walk on it right away. We usually suggest waiting until it’s dry to park, often an hour or two in good weather.' },
    ],
  },
  deckFenceCleaning: {
    sub: 'Wood and vinyl decks and fences around Tupelo cleaned gently — no fuzzing, splintering or gouges.',
    description: 'Deck and fence cleaning in Tupelo, MS. Low-pressure cleaning restores wood and vinyl decks and fences and preps wood for stain. Free quotes.',
    intro: '<p>Tupelo backyards get a lot of use, and decks and fences show it: gray, weathered boards, green growth on the shady side of vinyl fences and mildew under the furniture.</p><p>We clean wood and vinyl with <strong>low pressure and the right cleaner</strong>, so boards brighten without being torn up, and vinyl comes back close to its original white or tan.</p>',
    localHeading: 'Before you stain or seal',
    local: '<p>If you plan to stain or seal your deck, cleaning is the step that decides how long the finish lasts. In Tupelo’s humidity, give cleaned wood about 48 hours of dry weather before staining — we’ll let you know when it’s ready.</p><p>Fences are often best done with a house wash, and if you can get permission for the neighbor’s side, we’ll clean both faces so the whole fence matches.</p>',
    faq: [
      { q: 'Do you stain decks in Tupelo?', a: 'Our focus is cleaning and prep. We’ll get the wood properly cleaned and tell you when it’s dry enough to stain or seal.' },
      { q: 'Can you clean a long privacy fence around a Tupelo property?', a: 'Yes. Long wood and vinyl fences are common jobs for us; pricing is based mainly on length and height.' },
      { q: 'Is the cleaner safe for my grass and garden?', a: 'Yes. We use plant-safe solutions and rinse surrounding grass and beds before and after.' },
    ],
  },
  gutterCleaning: {
    sub: 'Clogged gutters and downspouts cleared and the outsides brightened on Tupelo homes.',
    description: 'Gutter cleaning in Tupelo, MS. Gutters and downspouts cleared, flushed and tested, plus gutter brightening to remove black streaks. Free quotes.',
    intro: '<p>With all the oaks, pines and pollen around Tupelo, gutters fill quickly. When they clog, rain spills over the edge onto flower beds, splashes clay onto siding and pools against the foundation.</p><p>We clear debris by hand, <strong>flush and test every downspout</strong> and can brighten the outside of the gutters to remove the black “tiger stripes” a hose won’t touch.</p>',
    localHeading: 'When to clean gutters in Tupelo',
    local: '<p>For most Tupelo homes, twice a year works best: once in late spring after pollen and seed pods drop, and again in late fall after the leaves. Homes under big pines may need a third visit.</p><p>Gutters are best cleaned right before a house wash — debris that falls gets rinsed away and the roofline, gutters and siding all finish clean together.</p>',
    faq: [
      { q: 'Do you clean gutters on two-story homes in Tupelo?', a: 'Yes. Our insured crew handles one- and two-story homes with the right ladders and safety gear.' },
      { q: 'Can you install gutter guards?', a: 'We focus on cleaning and brightening. If your gutters clog constantly, we’ll tell you what we see so you can decide on guards.' },
      { q: 'Can I combine gutter cleaning with a house wash?', a: 'Yes, and it’s the best way to do it — we clean gutters first, then wash the house.' },
    ],
  },
};

const OXFORD: Record<Key, Copy> = {
  houseWashing: {
    sub: 'Soft washing for Oxford homes, rentals and Greek houses — scheduled around move-in, move-out and game days.',
    description: 'House washing in Oxford, MS. Soft washing for homes, rentals and student housing near Ole Miss. Removes mildew, pollen and grime safely. Free quotes.',
    intro: '<p>Oxford has a mix you don’t see everywhere: historic homes near the Square, newer subdivisions, rental houses and condos near campus, and sorority and fraternity houses that need to look their best on short notice.</p><p>Our <strong>soft wash</strong> safely removes mildew, algae, pollen and grime from painted wood, brick, vinyl and Hardie siding — gentle enough for older homes and thorough enough for high-traffic rentals.</p>',
    localHeading: 'Timing a house wash in Oxford',
    local: '<p>Oxford’s calendar runs on the university. Landlords and property managers often book washes between move-out and move-in in May and early August, and many homeowners want everything clean before football season and the first home game crowds.</p><p>Shady lots around Oxford grow mildew quickly in the humid months, so most homes need a wash once a year — older painted homes and heavily shaded lots sometimes more.</p>',
    faq: [
      { q: 'Do you wash rental properties and student housing in Oxford?', a: 'Yes. We work with landlords and property managers and can schedule between tenants so units are ready for move-in.' },
      { q: 'Can you wash an older painted home in Oxford safely?', a: 'Yes. Soft washing uses low pressure, so it cleans without blasting off paint. If paint is already failing, we’ll point it out before we start.' },
      { q: 'Can you get our house clean before a home game weekend?', a: 'Usually, if you book a week or two ahead. Fall weekends fill up, so earlier is better.' },
    ],
  },
  roofCleaning: {
    sub: 'Black streaks and moss removed from Oxford roofs with a gentle soft wash — safe for shingles, metal and tile.',
    description: 'Roof cleaning in Oxford, MS. Soft wash roof cleaning removes black streaks, algae and moss safely from homes and rentals. Free quotes.',
    intro: '<p>Oxford’s tree-lined streets are beautiful, but the shade keeps roofs damp — perfect for the algae that causes black streaks and the moss that follows.</p><p>We remove it with a <strong>low-pressure soft wash</strong> that kills algae, moss and lichen at the root without knocking granules off your shingles, so your roof looks newer and lasts longer.</p>',
    localHeading: 'Streaked roofs and Oxford real estate',
    local: '<p>A streaked roof is one of the first things buyers and renters notice, and in Oxford’s competitive rental and resale market, first impressions matter. A roof cleaning before listing or before a new lease is a small cost for a big visual difference.</p><p>Results usually last two to four years. Older homes with heavy shade may need it a little sooner.</p>',
    faq: [
      { q: 'Do you clean roofs on rental homes in Oxford?', a: 'Yes. We regularly coordinate with landlords and property managers and can schedule around tenants.' },
      { q: 'Is roof cleaning safe for older Oxford homes?', a: 'Yes — no one walks heavily on fragile shingles and we never use high pressure. We’ll note any roof damage we see so you can have it checked.' },
      { q: 'Will my roof look clean right away?', a: 'Most streaking is gone the same day; heavier moss keeps breaking down and washes away over the next few rains.' },
    ],
  },
  concreteCleaning: {
    sub: 'Driveways, walkways, patios and pool decks around Oxford cleaned evenly — perfect before game days and move-ins.',
    description: 'Driveway and concrete cleaning in Oxford, MS. Surface cleaning for driveways, sidewalks, patios and pool decks at homes and rentals. Free quotes.',
    intro: '<p>From tailgate-weekend foot traffic to cars parked on every inch of a rental driveway, Oxford concrete gets dirty fast. Mildew, oil spots and tire marks build up and make a property look tired.</p><p>We use a <strong>professional surface cleaner</strong> for even, stripe-free results and pre-treat stains, so driveways, walkways, patios and pool decks look bright and clean again.</p>',
    localHeading: 'Rentals, game days and curb appeal',
    local: '<p>For Oxford landlords, a clean driveway and entry walk is part of turning a unit between tenants. For homeowners, it’s the easiest way to make the whole property look cared for before fall weekends and holidays.</p><p>Shady walkways and pool decks can get slick with algae — cleaning them is about safety as much as looks.</p>',
    faq: [
      { q: 'Can you clean several rental driveways in one visit?', a: 'Yes. If you manage multiple properties in Oxford, we can schedule them together, which usually lowers the cost per property.' },
      { q: 'Can you remove oil stains from an Oxford rental driveway?', a: 'We pre-treat oil with a degreaser. Fresh stains usually come out; old ones often lighten significantly.' },
      { q: 'Do you clean pool decks?', a: 'Yes — concrete, pavers and stone pool decks, with care around pool equipment and water.' },
    ],
  },
  deckFenceCleaning: {
    sub: 'Decks, porches and fences around Oxford brought back to life — gently, so wood isn’t damaged.',
    description: 'Deck and fence cleaning in Oxford, MS. Low-pressure cleaning restores wood and vinyl decks, porches and fences and preps wood for stain. Free quotes.',
    intro: '<p>Porches and back decks are where Oxford entertains — and where gray, mildewed boards and green-tinged vinyl fences stand out most.</p><p>We clean wood, composite and vinyl with <strong>low pressure and a wood-safe cleaner</strong>, brightening boards without raising fibers or leaving gouges.</p>',
    localHeading: 'Getting outdoor spaces ready',
    local: '<p>Many Oxford homeowners have decks and porches cleaned in spring, before the season of cookouts and graduations, or late summer before football. If you plan to stain, cleaning first is what makes the finish last; allow about 48 hours of dry weather afterward.</p>',
    faq: [
      { q: 'Do you clean porches on older Oxford homes?', a: 'Yes. Painted porch floors and railings are cleaned gently so paint isn’t stripped.' },
      { q: 'Can you clean a fence shared with a neighbor?', a: 'We’ll clean your side, and both sides if the neighbor agrees — it usually looks best when the whole fence matches.' },
      { q: 'How long does a deck cleaning take?', a: 'Most decks are done in a few hours. We’ll tell you when the wood is dry enough to stain.' },
    ],
  },
  gutterCleaning: {
    sub: 'Gutters and downspouts cleared on Oxford homes and rentals, with the outsides brightened too.',
    description: 'Gutter cleaning in Oxford, MS. Gutters and downspouts cleared and flushed on homes and rentals, plus gutter brightening. Free quotes.',
    intro: '<p>Oxford’s big shade trees mean gutters fill with leaves, needles and seed pods every year. Clogged gutters overflow, stain siding, soak flower beds and push water toward foundations.</p><p>We clear gutters by hand, <strong>flush every downspout</strong> and can brighten gutter faces to remove the black streaks that make a roofline look dirty.</p>',
    localHeading: 'Gutters on rentals and older homes',
    local: '<p>For landlords, clean gutters prevent the water problems that turn into expensive repairs between tenants. For older Oxford homes with wood fascia, overflowing gutters are a common cause of rot.</p><p>Twice a year — late spring and late fall — keeps most homes in good shape.</p>',
    faq: [
      { q: 'Do you clean gutters for Oxford property managers?', a: 'Yes. We can schedule multiple properties together and send photos when each one is finished.' },
      { q: 'Do you check for damage while cleaning?', a: 'We’ll let you know about loose gutters, leaks or rotted fascia we notice so you can have them repaired.' },
      { q: 'Can I combine gutters with a house wash?', a: 'Yes — gutters first, then the house wash, so everything finishes clean together.' },
    ],
  },
};

/** Builds the service-in-city pages for every service page and main city that exist in this version. */
export function localServices(c: SiteContent): LocalService[] {
  const out: LocalService[] = [];
  const cities: [string, Record<Key, Copy>][] = [['tupelo', TUPELO], ['oxford', OXFORD]];
  for (const [slug, copy] of cities) {
    const area = c.collections.serviceAreas.find((a) => a.slug === slug && a.published);
    if (!area) continue;
    for (const key of Object.keys(copy) as Key[]) {
      if (!c.pages[key]) continue;
      const k = copy[key];
      const title = `${LABEL[key]} in ${area.name}, ${area.state}`;
      out.push({
        id: `local-${key}-${slug}`,
        slug: `${SERVICE_PAGE_PATHS[key].slice(1)}-${slug}-ms`,
        serviceKey: key,
        areaId: area.id,
        published: true,
        heading: `${LABEL[key].charAt(0)}${LABEL[key].slice(1).toLowerCase()} in ${area.name}, ${area.state}`,
        subheading: k.sub,
        introHtml: k.intro,
        localHeading: k.localHeading,
        localHtml: k.local,
        faq: k.faq,
        seo: { title: `${title} | Garrett-Webb Solutions`.length <= 65 ? `${title} | Garrett-Webb Solutions` : `${title} | Garrett-Webb`, description: k.description, noindex: false },
      });
    }
  }
  return out;
}
