import type { Page, SiteContent } from '../schema';
import { C, IMG, PHONE, QUOTE, cta, faq, g, process, sec } from './kit';

/**
 * Website 2.0 — dedicated service pages. Each page targets one service people search for
 * ("house washing Tupelo", "roof cleaning Oxford MS" …) with its own copy, before/after photos,
 * FAQ (FAQPage schema), links to every city page and related articles.
 */

type ServicePageKey = 'houseWashing' | 'roofCleaning' | 'concreteCleaning' | 'deckFenceCleaning' | 'gutterCleaning' | 'fleetWashing' | 'parkingLotCleaning';

export const SERVICE_PAGE_PATHS: Record<ServicePageKey, string> = {
  houseWashing: '/house-washing',
  roofCleaning: '/roof-cleaning',
  concreteCleaning: '/driveway-concrete-cleaning',
  deckFenceCleaning: '/deck-fence-cleaning',
  gutterCleaning: '/gutter-cleaning',
  fleetWashing: '/fleet-washing',
  parkingLotCleaning: '/parking-lot-sidewalk-cleaning',
};

const chrome = { header: 'default', footer: 'default', mobilePhoneBar: false } as const;

function areas(prefix: string, c: SiteContent, service: string, serviceKey?: ServicePageKey) {
  return sec(prefix, 'mAreas', {
    serviceKey,
    heading: `${service} near you`,
    intro: `Based in Tupelo, we provide ${service.toLowerCase()} across Northeast Mississippi. Pick your city for local details.`,
    areaIds: c.collections.serviceAreas.filter((a) => a.published).map((a) => a.id),
    tone: 'white',
  });
}

function related(prefix: string, c: SiteContent, slugs: string[], heading = 'Helpful guides') {
  const have = new Set(c.collections.posts.filter((p) => p.published).map((p) => p.slug));
  const postSlugs = slugs.filter((s) => have.has(s));
  return sec(prefix, 'mPosts', { heading, intro: 'Answers to the questions we hear most, written by our crew.', limit: 3, postSlugs, button: { label: 'All articles', href: '/blog' }, tone: 'mist' });
}

function reviews(prefix: string, c: SiteContent, ids: string[], heading: string) {
  const known = ids.filter((id) => c.collections.testimonials.some((t) => t.id === id));
  return sec(prefix, 'mReviews', { heading, intro: 'Real reviews from customers across Northeast Mississippi.', testimonialIds: known, button: { label: 'See our work', href: '/gallery' }, tone: 'white' });
}

function houseWashing(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.houseWashing,
    title: 'House Washing',
    chrome,
    seo: {
      title: 'House Washing in Tupelo & Oxford, MS | Soft Wash Siding & Brick',
      description: 'Professional house washing in Tupelo, Oxford and Northeast Mississippi. Safe soft washing for vinyl, brick and painted siding. Fully insured. Free quotes.',
      keywords: 'house washing tupelo ms, house washing oxford ms, soft wash house, vinyl siding cleaning, brick house washing, exterior house cleaning mississippi',
      noindex: false,
    },
    sections: [
      sec('hw-hero', 'mHero', {
        variant: 'page',
        heading: 'House washing in Tupelo, Oxford & Northeast Mississippi',
        subheading: 'A safe, low-pressure soft wash that removes mildew, algae, pollen and red clay from vinyl, brick and painted siding — and keeps it off longer.',
        background: IMG.residential,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('hw-intro', 'mSplit', {
        heading: 'A clean house in one visit — without risking your siding',
        body: '<p>Green and black streaks on the north side, a chalky film on the trim, red clay splashed up the brick: Mississippi humidity, pollen and shade make houses dirty fast. Blasting siding with high pressure can crack vinyl, force water behind panels and etch brick.</p><p>We <strong>soft wash</strong> instead. A biodegradable cleaning solution does the work, then a gentle rinse carries away the grime. The organic growth is killed at the root, so your house stays clean for longer than a quick spray ever could.</p>',
        bullets: ['Vinyl, brick, stucco, Hardie board and painted wood', 'Siding, soffits, fascia, trim and outside of gutters', 'Front porch, entry and garage door included', 'Plants and landscaping rinsed before and after', 'Windows rinsed so they dry clear'],
        compare: C.house,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('hw-why', 'mFeatures', {
        heading: 'Why homeowners choose a soft wash',
        intro: 'Low pressure where it matters, real cleaning power where it counts.',
        tone: 'navy',
        items: [
          { title: 'Safe for every surface', text: 'No stripped paint, cracked vinyl or etched mortar. We match the method to the material.', icon: 'shield' },
          { title: 'Lasts longer', text: 'Killing mildew and algae at the root keeps streaks from coming right back.', icon: 'clock' },
          { title: 'Plant-friendly', text: 'Biodegradable solutions, with landscaping pre-wet and rinsed so it stays healthy.', icon: 'leaf' },
          { title: 'Done in a day', text: 'Most homes are finished in a few hours. You don’t even need to be home.', icon: 'calendar' },
        ],
      }),
      sec('hw-results', 'mBeforeAfter', {
        heading: 'House washing before & after',
        intro: 'Drag any photo to compare. Real homes we’ve cleaned in Northeast Mississippi.',
        items: [C.house, C.siding, C.chimney, C.stairs],
        button: { label: 'See more results', href: '/gallery' },
        tone: 'mist',
      }),
      sec('hw-price', 'mSplit', {
        heading: 'What does house washing cost?',
        body: '<p>Every home is different, so we quote each one individually — free, and usually the same day. What affects the price:</p><ul><li><strong>Size and height</strong> — square footage and number of stories.</li><li><strong>Siding type</strong> — vinyl, brick, painted wood or a mix.</li><li><strong>How much buildup</strong> — light pollen or years of mildew and clay.</li><li><strong>Add-ons</strong> — roof, driveway, deck, fence or gutters done the same day cost less than separate visits.</li></ul><p>Send a few photos through the form and we can often give you a firm number without a site visit.</p>',
        bullets: [],
        image: IMG.lift,
        imageSide: 'left',
        button: { label: 'Get my free quote', href: '/contact-us' },
        tone: 'white',
      }),
      process('hw-process', 'mist'),
      reviews('hw-reviews', c, ['rob-caldwell', 'william-jones', 'tj-long', 'jessi-stevenson'], 'What homeowners say about our house washing'),
      faq('hw-faq', 'House washing questions', [
        { q: 'How often should I have my house washed?', a: 'Once a year is right for most homes in Northeast Mississippi. Shaded homes, homes near trees, lakes or fields, and houses that get heavy pollen or red clay splash may need it every 6–9 months.' },
        { q: 'Will soft washing damage my siding, paint or windows?', a: 'No. Soft washing uses low pressure — about what a garden hose puts out — plus a cleaning solution, so it cleans without forcing water behind siding, stripping paint or breaking window seals.' },
        { q: 'Can you get red clay off brick and siding?', a: 'Usually, yes. Fresh red clay splash comes off well. Clay that has set into porous brick for years may lighten rather than disappear completely, and we’ll tell you what to expect before we start.' },
        { q: 'Is it safe for my plants, pets and kids?', a: 'We use biodegradable solutions, pre-wet and rinse your landscaping, and ask that pets and kids stay inside while we work. Once everything is rinsed and dry, it’s back to normal.' },
        { q: 'Do I need to be home?', a: 'No. We just need access to an outdoor water spigot and the areas being cleaned. We’ll confirm the details with you beforehand and send photos when we’re done if you’d like.' },
        { q: 'How long does a house wash take?', a: 'Most single-family homes take two to four hours. Larger or multi-story homes, or adding the roof and concrete, can take most of a day.' },
      ]),
      areas('hw-areas', c, 'House washing', 'houseWashing'),
      related('hw-posts', c, ['house-washing-tupelo-ms-homeowners-guide', 'remove-red-clay-stains-siding-brick-mississippi', 'mildew-algae-siding-north-mississippi', 'brick-house-washing-tupelo-ms', 'soft-washing-vs-pressure-washing-tupelo']),
      cta('hw-cta', 'Get a free house washing quote', 'quick_quote', IMG.contact),
    ],
  };
}

function roofCleaning(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.roofCleaning,
    title: 'Roof Cleaning',
    chrome,
    seo: {
      title: 'Roof Cleaning in Tupelo & Oxford, MS | Black Streak Removal',
      description: 'Soft wash roof cleaning in Tupelo, Oxford and Northeast Mississippi. We remove black streaks, algae and moss safely — never high pressure. Free quotes.',
      keywords: 'roof cleaning tupelo ms, roof cleaning oxford ms, roof soft wash, black streaks on roof, roof algae removal mississippi, shingle roof cleaning',
      noindex: false,
    },
    sections: [
      sec('rc-hero', 'mHero', {
        variant: 'page',
        heading: 'Roof cleaning in Tupelo, Oxford & Northeast Mississippi',
        subheading: 'Those black streaks are algae eating at your shingles. We remove them with a gentle soft wash — never high pressure — so your roof looks new and lasts longer.',
        background: IMG.lift,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('rc-intro', 'mSplit', {
        heading: 'Black streaks aren’t dirt — they’re algae',
        body: '<p>The dark streaks running down so many North Mississippi roofs are a hardy algae (<em>Gloeocapsa magma</em>) that feeds on the limestone filler in asphalt shingles. Left alone it holds moisture, spreads, invites moss and lichen, and shortens the life of your roof.</p><p>Pressure washing a roof knocks granules off and can void shingle warranties. Our <strong>roof soft wash</strong> uses a cleaning solution applied at low pressure that kills the algae at the root, then rinses clean — the method shingle manufacturers recommend.</p>',
        bullets: ['Asphalt shingle, metal, tile and slate roofs', 'Black streaks, algae, moss and lichen', 'No walking-damage or granule loss', 'Gutters and siding rinsed afterward', 'Results that keep improving for weeks'],
        compare: C.roof,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('rc-why', 'mFeatures', {
        heading: 'Why soft washing is the right way to clean a roof',
        tone: 'navy',
        items: [
          { title: 'Protects your shingles', text: 'Low pressure keeps the protective granules on your roof where they belong.', icon: 'shield' },
          { title: 'Kills it at the root', text: 'Algae and moss are killed, not just blasted off, so they stay gone much longer.', icon: 'leaf' },
          { title: 'Cooler, better-looking roof', text: 'A clean roof reflects more heat and instantly lifts your home’s curb appeal.', icon: 'home' },
          { title: 'Fully insured crew', text: 'Roof work is done by our own trained, insured team — with the right safety gear.', icon: 'badge' },
        ],
      }),
      sec('rc-results', 'mBeforeAfter', {
        heading: 'Roof cleaning before & after',
        intro: 'Drag to compare — real roofs and steeples we’ve cleaned.',
        items: [C.roof, C.steeple, C.chimney],
        button: { label: 'See more results', href: '/gallery' },
        tone: 'mist',
      }),
      sec('rc-price', 'mSplit', {
        heading: 'What affects the cost of roof cleaning?',
        body: '<p>Roof cleaning is quoted per home, and quotes are always free. The biggest factors are:</p><ul><li><strong>Roof size and pitch</strong> — steeper roofs take more time and safety setup.</li><li><strong>Amount of growth</strong> — light streaking versus heavy moss and lichen.</li><li><strong>Access</strong> — height, landscaping and how close trees are.</li><li><strong>Bundling</strong> — adding a house wash or gutter cleaning on the same visit saves you money.</li></ul>',
        bullets: [],
        image: IMG.residential,
        imageSide: 'left',
        button: { label: 'Get my free quote', href: '/contact-us' },
        tone: 'white',
      }),
      process('rc-process', 'mist'),
      reviews('rc-reviews', c, ['rob-caldwell', 'david-bibeau', 'kyle-cofer'], 'What customers say about our roof cleaning'),
      faq('rc-faq', 'Roof cleaning questions', [
        { q: 'What are the black streaks on my roof?', a: 'They’re almost always algae called Gloeocapsa magma. It spreads from roof to roof on the wind, thrives in our humid climate and feeds on the limestone in asphalt shingles.' },
        { q: 'Will roof cleaning damage my shingles?', a: 'Not the way we do it. We never pressure wash shingles. A low-pressure soft wash cleans without removing granules, which is the method recommended by major shingle manufacturers.' },
        { q: 'How long does a roof cleaning last?', a: 'Typically two to four years in Northeast Mississippi, depending on shade, trees and how much moisture the roof holds. Shaded roofs come back sooner.' },
        { q: 'Do the streaks disappear right away?', a: 'Most of the streaking is gone the same day. Heavier moss and lichen keep breaking down and washing away with the next few rains, so the roof often looks even better a few weeks later.' },
        { q: 'Is it safe for my landscaping?', a: 'Yes. We pre-wet and rinse plants, run water through downspouts and take care around beds and gardens.' },
      ]),
      areas('rc-areas', c, 'Roof cleaning', 'roofCleaning'),
      related('rc-posts', c, ['roof-cleaning-oxford-ms-black-streaks', 'soft-washing-vs-pressure-washing-tupelo', 'mildew-algae-siding-north-mississippi', 'is-pressure-washing-safe-plants-pets-kids']),
      cta('rc-cta', 'Get a free roof cleaning quote', 'quick_quote', IMG.contact),
    ],
  };
}

function concreteCleaning(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.concreteCleaning,
    title: 'Driveway & Concrete Cleaning',
    chrome,
    seo: {
      title: 'Driveway & Concrete Cleaning in Tupelo & Oxford, MS',
      description: 'Driveway, sidewalk, patio and pool deck cleaning in Tupelo, Oxford and Northeast Mississippi. Surface cleaning removes dirt, mildew and stains. Free quotes.',
      keywords: 'driveway cleaning tupelo ms, concrete cleaning oxford ms, sidewalk pressure washing, patio cleaning, pool deck cleaning, driveway pressure washing mississippi',
      noindex: false,
    },
    sections: [
      sec('cc-hero', 'mHero', {
        variant: 'page',
        heading: 'Driveway & concrete cleaning in Tupelo, Oxford & Northeast Mississippi',
        subheading: 'Driveways, sidewalks, patios, pool decks and brick pavers cleaned evenly — no stripes, no swirl marks, no etched concrete.',
        background: IMG.contact,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('cc-intro', 'mSplit', {
        heading: 'Concrete that looks poured yesterday',
        body: '<p>Concrete and pavers soak up dirt, mildew, red clay, tire marks and rust. A regular pressure washer wand leaves zebra stripes and can etch the surface. We use a professional <strong>surface cleaner</strong> — a spinning, hooded deck that cleans evenly at the right pressure — then pre-treat stains and post-treat to kill the mildew that turns concrete black.</p>',
        bullets: ['Driveways, sidewalks and walkways', 'Patios, porches and pool decks', 'Brick pavers, flagstone and stamped concrete', 'Oil, rust, clay and mildew stain treatment', 'Even, stripe-free results'],
        compare: C.driveway,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('cc-why', 'mFeatures', {
        heading: 'The details that make the difference',
        tone: 'navy',
        items: [
          { title: 'Surface cleaner, not a wand', text: 'Even cleaning with no stripes, swirls or etching.', icon: 'sparkle' },
          { title: 'Pre- and post-treatment', text: 'Stains are treated first and mildew is killed after so it stays white longer.', icon: 'droplet' },
          { title: 'Edges and joints too', text: 'We detail edges, steps and expansion joints, then rinse everything clean.', icon: 'star' },
          { title: 'Safer surfaces', text: 'Removing slick mildew and algae makes walkways and steps safer underfoot.', icon: 'shield' },
        ],
      }),
      sec('cc-results', 'mBeforeAfter', {
        heading: 'Concrete cleaning before & after',
        intro: 'Drag to compare. Driveways, walkways and patios we’ve restored.',
        items: [C.driveway, C.concrete, C.walkway, C.flagstone, C.pool, C.brickWalk],
        button: { label: 'See more results', href: '/gallery' },
        tone: 'mist',
      }),
      sec('cc-price', 'mSplit', {
        heading: 'What affects the cost of driveway cleaning?',
        body: '<p>Concrete cleaning is priced mainly by square footage, and quotes are free. Other factors:</p><ul><li><strong>Stains</strong> — oil, rust and deep clay stains need extra treatment.</li><li><strong>Surface type</strong> — pavers and flagstone take more care than broom-finished concrete.</li><li><strong>Bundling</strong> — add a house wash and the whole property is done in one visit for less.</li></ul><p>Some old oil and rust stains lighten rather than disappear completely; we’ll always tell you what to expect up front.</p>',
        bullets: [],
        image: g('86740c', 1400, 1279, 'Brick walkway after cleaning'),
        imageSide: 'left',
        button: { label: 'Get my free quote', href: '/contact-us' },
        tone: 'white',
      }),
      process('cc-process', 'mist'),
      reviews('cc-reviews', c, ['diane-thomas', 'jessi-stevenson', 'kyle-cofer'], 'What customers say about our concrete cleaning'),
      faq('cc-faq', 'Driveway & concrete cleaning questions', [
        { q: 'Can you remove oil stains from my driveway?', a: 'We pre-treat oil stains with a degreaser before cleaning. Fresh stains usually come out; old, deep stains often lighten significantly but may leave a shadow.' },
        { q: 'Why does my concrete turn black or green?', a: 'Mildew, algae and mold grow in the pores of concrete, especially in shade. We post-treat after cleaning to kill that growth so it stays clean longer.' },
        { q: 'Will pressure washing damage my concrete?', a: 'Too much pressure from a narrow tip can etch concrete and leave stripes. We use a surface cleaner at the right pressure for each surface, so it cleans evenly without damage.' },
        { q: 'Can you clean brick pavers without washing out the sand?', a: 'Yes. We adjust pressure for pavers and can recommend re-sanding joints if they were already low.' },
        { q: 'How soon can I drive or walk on it?', a: 'Right away for walking. We usually suggest waiting until it’s dry to park on it, which is often within an hour or two in good weather.' },
      ]),
      areas('cc-areas', c, 'Driveway cleaning', 'concreteCleaning'),
      related('cc-posts', c, ['driveway-concrete-cleaning-tupelo-ms', 'keep-concrete-clean-after-pressure-washing-tupelo', 'sidewalk-parking-lot-gum-removal-tupelo-ms', 'diy-vs-professional-pressure-washing-mississippi']),
      cta('cc-cta', 'Get a free driveway cleaning quote', 'quick_quote', IMG.contact),
    ],
  };
}

function deckFenceCleaning(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.deckFenceCleaning,
    title: 'Deck & Fence Cleaning',
    chrome,
    seo: {
      title: 'Deck & Fence Cleaning in Tupelo & Oxford, MS | Wood & Vinyl',
      description: 'Deck, dock and fence cleaning in Tupelo, Oxford and Northeast Mississippi. We restore wood and vinyl safely and get it ready for stain or sealer. Free quotes.',
      keywords: 'deck cleaning tupelo ms, fence cleaning oxford ms, vinyl fence cleaning, wood deck washing, dock cleaning mississippi, fence pressure washing',
      noindex: false,
    },
    sections: [
      sec('df-hero', 'mHero', {
        variant: 'page',
        heading: 'Deck & fence cleaning in Tupelo, Oxford & Northeast Mississippi',
        subheading: 'Gray, green and grimy wood and vinyl brought back to life — cleaned gently so boards don’t fuzz, splinter or gouge.',
        background: IMG.about,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('df-intro', 'mSplit', {
        heading: 'Wood and vinyl need a gentler touch',
        body: '<p>Decks, docks and fences take a beating from sun, rain and humidity. Wood turns gray and grows mildew; vinyl gets green on the shady side. High pressure tears up wood fibers and leaves a fuzzy, splintered surface.</p><p>We clean wood and vinyl with low pressure and the right cleaner, brightening the wood and lifting the growth without damage. If you plan to stain or seal, a clean, properly prepared surface is what makes the finish last.</p>',
        bullets: ['Wood and composite decks', 'Boat docks and piers', 'Wood, vinyl and aluminum fences', 'Pergolas, railings and outdoor furniture', 'Prep for staining or sealing'],
        compare: C.dock,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('df-why', 'mFeatures', {
        heading: 'Cleaned the right way',
        tone: 'navy',
        items: [
          { title: 'No fuzzing or gouging', text: 'Low pressure and the right cleaner protect the wood grain.', icon: 'shield' },
          { title: 'Brighter wood', text: 'Gray, weathered boards come back closer to their original color.', icon: 'sparkle' },
          { title: 'Both sides of the fence', text: 'Tell us if you have access to the neighbor’s side and we’ll clean it all.', icon: 'home' },
          { title: 'Ready for stain', text: 'A properly cleaned surface lets stain and sealer soak in and last.', icon: 'droplet' },
        ],
      }),
      sec('df-results', 'mBeforeAfter', {
        heading: 'Deck & fence cleaning before & after',
        intro: 'Drag to compare real results.',
        items: [C.dock, C.fence, C.stairs],
        button: { label: 'See more results', href: '/gallery' },
        tone: 'mist',
      }),
      process('df-process', 'white'),
      reviews('df-reviews', c, ['tj-long', 'jessi-stevenson', 'jermaine-becky-jones'], 'What customers say'),
      faq('df-faq', 'Deck & fence cleaning questions', [
        { q: 'Will pressure washing damage my wood deck?', a: 'High pressure can. We clean wood with low pressure and a wood-safe cleaner, which brightens the boards without raising fibers or gouging the surface.' },
        { q: 'How long should I wait to stain after cleaning?', a: 'Usually 48 hours of dry weather, so the wood can dry out fully. We can tell you when it’s ready.' },
        { q: 'Can you clean a vinyl fence that’s turned green?', a: 'Yes — green growth on vinyl comes off well with a soft wash and gentle rinse, and the fence looks close to new.' },
        { q: 'Do you clean boat docks?', a: 'Yes. We clean docks and piers on area lakes and take extra care to protect the water and surrounding shoreline.' },
      ]),
      areas('df-areas', c, 'Deck and fence cleaning', 'deckFenceCleaning'),
      related('df-posts', c, ['deck-fence-cleaning-oxford-ms', 'pollen-cleaning-north-mississippi-home-porch', 'best-time-to-pressure-wash-house-mississippi']),
      cta('df-cta', 'Get a free deck or fence cleaning quote', 'quick_quote', IMG.contact),
    ],
  };
}

function gutterCleaning(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.gutterCleaning,
    title: 'Gutter Cleaning',
    chrome,
    seo: {
      title: 'Gutter Cleaning in Tupelo & Oxford, MS | Inside & Out',
      description: 'Gutter cleaning in Tupelo, Oxford and Northeast Mississippi. We clear clogged gutters and downspouts and brighten the outside of your gutters. Free quotes.',
      keywords: 'gutter cleaning tupelo ms, gutter cleaning oxford ms, downspout cleaning, gutter brightening, clogged gutters mississippi',
      noindex: false,
    },
    sections: [
      sec('gc-hero', 'mHero', {
        variant: 'page',
        heading: 'Gutter cleaning in Tupelo, Oxford & Northeast Mississippi',
        subheading: 'Clogged gutters overflow into your foundation, rot fascia boards and stain siding. We clear them out and make the outside shine too.',
        background: IMG.lift,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('gc-intro', 'mSplit', {
        heading: 'Inside and out, top to bottom',
        body: '<p>With all the pines, oaks and pollen in Northeast Mississippi, gutters fill up fast. When they clog, rainwater spills over the edge — washing out flower beds, staining siding and pooling against your foundation.</p><p>We remove the leaves, needles and sludge by hand, flush every downspout to make sure water flows, and can wash the outside of the gutters to remove the black “tiger stripes” that won’t come off with a hose.</p>',
        bullets: ['Debris removed and bagged', 'Downspouts flushed and tested', 'Gutter face brightening (tiger stripes)', 'Roofline and fascia checked for problems', 'Pairs perfectly with a house wash'],
        image: g('953efe', 1400, 1254, 'Garage and gutters after cleaning'),
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('gc-why', 'mFeatures', {
        heading: 'Why clean gutters matter',
        tone: 'navy',
        items: [
          { title: 'Protect your foundation', text: 'Working gutters move water away from your home instead of into it.', icon: 'home' },
          { title: 'Prevent rot and leaks', text: 'Overflowing water rots fascia and soffits and can back up under shingles.', icon: 'shield' },
          { title: 'No more tiger stripes', text: 'We brighten the outside of gutters so the whole roofline looks clean.', icon: 'sparkle' },
          { title: 'Safe from the ladder', text: 'Our insured crew does the climbing so you don’t have to.', icon: 'badge' },
        ],
      }),
      process('gc-process', 'mist'),
      faq('gc-faq', 'Gutter cleaning questions', [
        { q: 'How often should gutters be cleaned?', a: 'Twice a year for most homes — late spring after pollen and seed season, and late fall after the leaves drop. Homes under pines or big oaks may need it more often.' },
        { q: 'What are the black streaks on the outside of my gutters?', a: 'They’re called tiger stripes — oxidation and grime that bond to the gutter finish. A hose won’t remove them, but our gutter brightening usually will.' },
        { q: 'Do you clean downspouts too?', a: 'Yes. We flush every downspout and clear clogs so water actually leaves the gutter and drains away from the house.' },
        { q: 'Can you do gutters and a house wash on the same visit?', a: 'Yes, and it’s the best way to do it: we clean the gutters first, then wash the house so any debris that falls is rinsed away.' },
      ]),
      reviews('gc-reviews', c, ['brad-hollinger', 'kyle-cofer', 'ronald-oswalt'], 'What customers say'),
      areas('gc-areas', c, 'Gutter cleaning', 'gutterCleaning'),
      related('gc-posts', c, ['gutter-cleaning-tupelo-ms', 'how-often-pressure-wash-house-mississippi', 'house-washing-tupelo-ms-homeowners-guide']),
      cta('gc-cta', 'Get a free gutter cleaning quote', 'quick_quote', IMG.contact),
    ],
  };
}


function fleetWashing(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.fleetWashing,
    title: 'Fleet Washing',
    chrome,
    seo: {
      title: 'Fleet Washing in Tupelo & Northeast Mississippi | On-Site',
      description: 'On-site fleet washing in Tupelo, Oxford and Northeast Mississippi. Trucks, trailers, vans and equipment washed at your lot on your schedule. Free quotes.',
      keywords: 'fleet washing tupelo ms, truck washing mississippi, trailer washing, equipment washing, mobile fleet wash northeast mississippi',
      noindex: false,
    },
    sections: [
      sec('fw-hero', 'mHero', {
        variant: 'page',
        heading: 'Fleet washing in Tupelo & Northeast Mississippi',
        subheading: 'Your trucks are rolling billboards. We wash trucks, trailers, vans and equipment right at your lot — early mornings, evenings or weekends.',
        background: IMG.truck,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('fw-intro', 'mSplit', {
        heading: 'Clean trucks without the trip to a truck wash',
        body: '<p>Road film, red clay and diesel soot make a fleet look neglected fast — and customers notice. Driving every unit to a truck wash costs hours of drive time and lost work.</p><p>We bring the water, equipment and crew to you and wash each vehicle on site, so your trucks are clean and back on the road without anyone leaving the yard. Regular schedules keep the whole fleet looking sharp without anyone having to remember to call.</p>',
        bullets: ['Box trucks, pickups and service vans', 'Trailers, wash-out and equipment trailers', 'Heavy equipment and machinery', 'Weekly, bi-weekly or monthly schedules', 'Washed at your lot, around your hours'],
        image: IMG.truck,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('fw-why', 'mFeatures', {
        heading: 'Why businesses wash their fleet with us',
        tone: 'navy',
        items: [
          { title: 'No downtime', text: 'We work early, late or on weekends so trucks are ready when your crews are.', icon: 'clock' },
          { title: 'Your brand, looking sharp', text: 'Clean trucks make a better first impression on every job site.', icon: 'star' },
          { title: 'Protects your investment', text: 'Removing road salt, grime and clay helps paint, decals and metal last.', icon: 'shield' },
          { title: 'On a schedule', text: 'Set it once — we show up on a recurring schedule you choose.', icon: 'calendar' },
        ],
      }),
      process('fw-process', 'mist'),
      reviews('fw-reviews', c, ['foster-golden', 'david-bibeau', 'brad-hollinger'], 'What business owners say'),
      faq('fw-faq', 'Fleet washing questions', [
        { q: 'Do you wash vehicles at our location?', a: 'Yes. We come to your lot or yard with our own water and equipment, so your drivers never have to leave.' },
        { q: 'Can you wash outside business hours?', a: 'Yes. Most fleet washes are done early in the morning, in the evening or on weekends so trucks are clean before the workday.' },
        { q: 'How often should a fleet be washed?', a: 'Most local fleets do well with a wash every one to four weeks, depending on how much road and job-site grime they pick up. We’ll recommend a schedule.' },
        { q: 'What does fleet washing cost?', a: 'Pricing depends on the number and size of vehicles and how often we wash them. Recurring schedules cost less per wash. Quotes are free.' },
      ]),
      areas('fw-areas', c, 'Fleet washing', 'fleetWashing'),
      related('fw-posts', c, ['fleet-washing-tupelo-ms', 'tupelo-commercial-pressure-washing', 'commercial-pressure-washing-schedule']),
      cta('fw-cta', 'Get a free fleet washing quote', 'quick_quote', IMG.truck),
    ],
  };
}

function parkingLotCleaning(c: SiteContent): Page {
  return {
    path: SERVICE_PAGE_PATHS.parkingLotCleaning,
    title: 'Parking Lot & Sidewalk Cleaning',
    chrome,
    seo: {
      title: 'Parking Lot & Sidewalk Cleaning | Tupelo & Oxford, MS',
      description: 'Commercial sidewalk, storefront, drive-thru and parking lot cleaning in Tupelo, Oxford and Northeast Mississippi. Gum and stain removal. Free quotes.',
      keywords: 'sidewalk cleaning tupelo ms, parking lot pressure washing, gum removal mississippi, storefront sidewalk cleaning, drive thru cleaning oxford ms, dumpster pad cleaning',
      noindex: false,
    },
    sections: [
      sec('pl-hero', 'mHero', {
        variant: 'page',
        heading: 'Parking lot & sidewalk cleaning in Tupelo, Oxford & Northeast Mississippi',
        subheading: 'Gum, grease, oil and grime removed from sidewalks, entrances, drive-thrus, dumpster pads and parking areas — after hours, so customers never notice.',
        background: IMG.commercial,
        primary: QUOTE,
        secondary: PHONE,
        trust: [],
      }),
      sec('pl-intro', 'mSplit', {
        heading: 'First impressions start at the curb',
        body: '<p>Customers judge a business before they reach the door. Blackened gum spots, grease trails from the drive-thru, oil-stained parking spaces and a smelly dumpster pad all say “nobody’s looking after this place.”</p><p>We use commercial hot-water and surface-cleaning equipment to remove gum, grease and grime from concrete, treat stains and leave walkways safer underfoot. Work is scheduled before opening or after closing so it never gets in your customers’ way.</p>',
        bullets: ['Storefront sidewalks and entrances', 'Gum removal', 'Drive-thru lanes and grease stains', 'Dumpster pads and loading areas', 'Parking spaces, curbs and garages'],
        compare: C.entrance,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('pl-why', 'mFeatures', {
        heading: 'Cleaner, safer and on your schedule',
        tone: 'navy',
        items: [
          { title: 'After hours', text: 'We work before opening or after closing so there is no disruption.', icon: 'clock' },
          { title: 'Safer walkways', text: 'Removing grease, algae and grime reduces slips at your entrance.', icon: 'shield' },
          { title: 'Gum and stains', text: 'Hot water and surface cleaners lift gum and set-in stains evenly.', icon: 'sparkle' },
          { title: 'Recurring plans', text: 'Monthly or quarterly visits keep high-traffic areas clean year-round.', icon: 'calendar' },
        ],
      }),
      sec('pl-results', 'mBeforeAfter', {
        heading: 'Commercial concrete before & after',
        intro: 'Drag to compare.',
        items: [C.entrance, C.concrete, C.facade, C.driveway],
        button: { label: 'See more results', href: '/gallery' },
        tone: 'mist',
      }),
      process('pl-process', 'white'),
      reviews('pl-reviews', c, ['david-bibeau', 'foster-golden', 'brad-hollinger'], 'What business owners say'),
      faq('pl-faq', 'Parking lot & sidewalk cleaning questions', [
        { q: 'Can you remove chewing gum from sidewalks?', a: 'Yes. Hot water and the right equipment remove most gum completely, including old, flattened gum spots.' },
        { q: 'When do you do the work?', a: 'Usually before you open or after you close, so customers and staff aren’t affected.' },
        { q: 'Do you clean drive-thru lanes and dumpster pads?', a: 'Yes. We degrease drive-thru lanes and clean and deodorize dumpster pads and loading areas.' },
        { q: 'Do you offer recurring service?', a: 'Yes. Many businesses schedule monthly or quarterly cleanings so entrances and walkways stay clean without anyone having to remember to call.' },
      ]),
      areas('pl-areas', c, 'Sidewalk and parking lot cleaning', 'parkingLotCleaning'),
      related('pl-posts', c, ['sidewalk-parking-lot-gum-removal-tupelo-ms', 'storefront-cleaning-mistakes', 'commercial-concrete-cleaning-liability', 'restaurant-exterior-cleaning-oxford-tupelo-ms']),
      cta('pl-cta', 'Get a free commercial cleaning quote', 'quick_quote', IMG.commercial),
    ],
  };
}

/** All website 2.0 service pages. */
export function servicePages(c: SiteContent): Record<ServicePageKey, Page> {
  return {
    houseWashing: houseWashing(c),
    roofCleaning: roofCleaning(c),
    concreteCleaning: concreteCleaning(c),
    deckFenceCleaning: deckFenceCleaning(c),
    gutterCleaning: gutterCleaning(c),
    fleetWashing: fleetWashing(c),
    parkingLotCleaning: parkingLotCleaning(c),
  };
}
