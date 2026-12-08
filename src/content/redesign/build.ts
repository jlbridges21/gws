import type { ImageRef, Page, Post, Section, SiteContent } from '../schema';
import type { CompareImage } from '../modern';
import postsA from './posts/batch-a.json';
import postsB from './posts/batch-b.json';
import postsC from './posts/batch-c.json';

/**
 * Website 2.0 — builds the modern redesign from the current published content.
 * Keeps business info, service areas, testimonials, gallery and original posts; rewrites
 * page structure and copy; adds 25 local SEO articles. Pure function (tested).
 */

const g = (id: string, w: number, h: number, alt: string): ImageRef => ({ src: `/site-assets/gallery/project-${id}.jpg`, alt, width: w, height: h });
const cmp = (id: string, w: number, h: number, alt: string, caption?: string, split: 'h' | 'v' = 'h'): CompareImage => ({ ...g(id, w, h, alt), split, beforeFirst: true, caption });
const img = (src: string, w: number, h: number, alt: string): ImageRef => ({ src, alt, width: w, height: h });

const PHONE = { label: 'Call 662.584.6019', href: 'tel:+16625846019' };
const QUOTE = { label: 'Get a free quote', href: '/contact-us' };

const IMG = {
  team: img('/site-assets/heroes/home-team-photo.jpg', 1400, 648, 'The Garrett-Webb Solutions team with family in front of the company banner'),
  about: img('/site-assets/heroes/about-us.jpg', 1400, 533, 'Garrett-Webb Solutions crew at work'),
  residential: img('/site-assets/heroes/residential-house-washing.jpg', 1050, 1400, 'House washing in progress on a Tupelo home'),
  commercial: img('/site-assets/heroes/commercial-ace-hardware-storefront.jpg', 1050, 1400, 'Clean commercial storefront after pressure washing'),
  contact: img('/site-assets/heroes/contact-us-background.jpg', 1600, 1200, 'Freshly cleaned home exterior'),
  lift: img('/site-assets/heroes/roof-washing-lift.jpg', 1400, 1050, 'Crew soft washing a church steeple from a lift'),
  truck: img('/site-assets/heroes/service-area-truck-trailer.jpg', 1050, 1400, 'Garrett-Webb Solutions truck and wash trailer'),
  church: img('/site-assets/commercial/church-campus.webp', 1512, 666, 'Church campus after commercial pressure washing'),
  will: img('/site-assets/about/will-webb.jpg', 1050, 1400, 'Will Webb, co-owner of Garrett-Webb Solutions'),
  holt: img('/site-assets/about/holt-garrett.jpg', 1050, 1400, 'Holt Garrett, co-owner of Garrett-Webb Solutions'),
};

const C = {
  walkway: cmp('86740c', 1400, 1279, 'Red brick walkway before and after pressure washing', 'Brick walkway'),
  dock: cmp('abab2a', 1400, 1338, 'Wooden dock deck before and after cleaning', 'Dock deck restored'),
  siding: cmp('372953', 1400, 1303, 'Vinyl siding before and after a soft wash', 'Siding soft wash'),
  roof: cmp('954008', 1400, 1275, 'Shingle roof before and after algae removal', 'Roof algae removed'),
  driveway: cmp('17fd87', 1400, 1093, 'Concrete driveway before and after cleaning', 'Driveway cleaning'),
  flagstone: cmp('d1a762', 1400, 1101, 'Flagstone patio before and after cleaning', 'Flagstone patio'),
  facade: cmp('7ec311', 1400, 1173, 'Building facade before and after washing', 'Building facade'),
  pool: cmp('5c92e7', 1400, 800, 'Brick pool deck before and after cleaning', 'Pool deck'),
  steeple: cmp('c641cc', 1400, 1056, 'Church steeple before and after soft washing', 'Church steeple'),
  brickWalk: cmp('0b8d87', 1400, 1324, 'Herringbone brick walkway before and after', 'Brick path'),
  concrete: cmp('a85027', 1400, 972, 'Stained concrete before and after pressure washing', 'Concrete pad'),
  house: cmp('d477e5', 1400, 1303, 'House siding before and after washing', 'House wash'),
  fence: cmp('3a026a', 1400, 792, 'Vinyl fence before and after cleaning', 'Vinyl fence'),
  entrance: cmp('60bade', 1400, 995, 'Commercial entrance and sidewalk before and after', 'Commercial entrance'),
  stairs: cmp('ada292', 1400, 1256, 'Exterior stairs before and after cleaning', 'Exterior stairs'),
  chimney: cmp('d7b858', 1400, 1324, 'Stone chimney before and after cleaning', 'Stone chimney'),
};

let n = 0;
const sid = (p: string) => `${p}-${++n}`;
const sec = <T extends Section['type']>(prefix: string, type: T, data: Extract<Section, { type: T }>['data']): Section =>
  ({ id: sid(prefix), type, hidden: false, data } as unknown as Section);

const TRUST = ['Locally owned in Tupelo', 'Fully insured', 'Free, no-pressure quotes', 'We make it right — guaranteed'];

function faq(prefix: string, heading: string, items: { q: string; a: string }[], tone: 'white' | 'mist' = 'white') {
  return sec(prefix, 'mFaq', { heading, intro: 'Straight answers to what people ask us most.', items, tone });
}
function cta(prefix: string, heading = 'Get your free quote today', formKey = 'quick_quote', image?: ImageRef) {
  return sec(prefix, 'mCta', {
    heading,
    text: 'Tell us what needs cleaning and someone from our team will be in touch as soon as possible to talk through your project and get you a quote.',
    points: ['No pressure, no obligation', 'Honest, upfront pricing', 'Results we stand behind'],
    formKey,
    image,
  });
}
const process = (prefix: string, tone: 'navy' | 'white' | 'mist' = 'navy') =>
  sec(prefix, 'mProcess', {
    heading: 'Getting started takes two minutes',
    intro: 'A simple, no-hassle process from the first message to the final rinse.',
    steps: [
      { title: 'Request your free quote', text: 'Fill out the quick form or give us a call. Add a few photos and we can often give you a ballpark on the first call.' },
      { title: 'We confirm and schedule', text: 'We reach out to confirm the details, come take a look if needed, and book a time that works around your schedule.' },
      { title: 'We clean. You enjoy.', text: 'Our crew shows up when we say we will, protects your landscaping, and leaves your property looking brand new.' },
    ],
    button: QUOTE,
    tone,
  });

const HOME_FAQ = [
  { q: 'How much does pressure washing cost?', a: 'Every property is different, so pricing depends on the size of the area, the surface, how much buildup there is and how easy it is to reach. Quotes are always free — send a few photos through the form or call 662.584.6019 and we’ll give you an honest number with no hidden fees.' },
  { q: 'Is pressure washing safe for my house and roof?', a: 'Yes, when it’s done the right way. We soft wash siding, roofs and other delicate surfaces with low pressure and the right cleaning solution, and save higher pressure for concrete and other hard surfaces that can handle it.' },
  { q: 'Are your cleaning solutions safe for plants and pets?', a: 'We use biodegradable cleaning solutions and rinse surrounding plants and landscaping before and after we clean. We’ll also let you know if pets should stay inside while we work.' },
  { q: 'Do I need to be home while you clean?', a: 'Not usually. As long as we can reach an outdoor water spigot and the areas being cleaned, most jobs can be done while you’re at work. We’ll confirm everything with you before the day.' },
  { q: 'Are you insured?', a: 'Yes. Garrett-Webb Solutions is fully insured, and every job is done by our own trained crew.' },
  { q: 'What areas do you serve?', a: 'We’re based in Tupelo and serve Oxford, Saltillo, Pontotoc, Amory, Fulton, Baldwyn, New Albany and the surrounding Northeast Mississippi area. Not sure if you’re in range? Just ask.' },
];

const RES_FAQ = [
  { q: 'How often should I wash my house in Mississippi?', a: 'Most homes here benefit from a house wash once a year. Shaded homes, homes near trees or water, and houses with heavy pollen or red clay splash may need it more often.' },
  { q: 'Will washing damage my siding or brick?', a: 'Not with the right method. We soft wash siding and brick with low pressure so it cleans deep without forcing water behind panels or into mortar.' },
  { q: 'Can you remove red clay stains?', a: 'In most cases, yes. Red clay splash on siding and brick usually comes off with the right cleaner and technique. Deep, long-set stains in porous brick may lighten rather than disappear completely — we’ll tell you what to expect up front.' },
  { q: 'Do you clean roofs?', a: 'Yes. Black streaks on shingles are usually algae. We remove them with a low-pressure soft wash, never high pressure, which can strip granules and shorten your roof’s life.' },
];

const COM_FAQ = [
  { q: 'Can you work outside our business hours?', a: 'Yes. We schedule around your hours — early mornings, evenings or weekends — so your customers and staff aren’t disrupted.' },
  { q: 'Do you offer recurring service?', a: 'Yes. Many businesses set up recurring cleanings so sidewalks, entrances and dumpster pads stay clean year-round without anyone having to remember to call.' },
  { q: 'What types of properties do you clean?', a: 'Storefronts, office buildings, restaurants, churches, schools and universities, apartment communities, parking lots and fleets of trucks and equipment.' },
  { q: 'Are you insured for commercial work?', a: 'Yes. We’re fully insured and use commercial-grade equipment operated by our own trained crew.' },
];

function homePage(prev: Page, c: SiteContent): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'Pressure Washing in Tupelo & Oxford, MS | Garrett-Webb Solutions', description: 'Top-rated house washing, roof cleaning, concrete and commercial pressure washing in Tupelo, Oxford and Northeast Mississippi. Free quotes — call 662.584.6019.' },
    chrome: { ...prev.chrome, header: 'default', footer: 'default' },
    sections: [
      sec('home-hero', 'mHero', {
        variant: 'home',
        heading: 'Northeast Mississippi’s top\u2011rated pressure washing company',
        subheading: 'House washing, roof cleaning, concrete and commercial pressure washing across Tupelo, Oxford and beyond. We do the work. You enjoy the clean.',
        background: IMG.team,
        primary: QUOTE,
        secondary: PHONE,
        compare: C.walkway,
        trust: TRUST,
      }),
      sec('home-logos', 'mLogos', {
        heading: 'Trusted by local schools, businesses and hundreds of homeowners',
        logos: [
          img('/site-assets/clients/tupelo-public-school-district.png', 1600, 560, 'Tupelo Public School District'),
          img('/site-assets/clients/ace-hardware.png', 1200, 739, 'Ace Hardware'),
          img('/site-assets/clients/delta-gamma.png', 512, 307, 'Delta Gamma'),
        ],
      }),
      sec('home-services', 'mServices', {
        heading: 'Everything outside, cleaned the right way',
        intro: 'Gentle soft washing for siding and roofs. Real pressure where it belongs. Every surface gets the method that cleans it safely.',
        tone: 'white',
        items: [
          { id: 'house', title: 'House washing', text: 'Safely remove dirt, algae, mildew and red clay from siding and brick to restore your home’s curb appeal.', image: g('372953', 1400, 1303, 'House siding before and after washing'), href: '/residential', afterOnly: true },
          { id: 'roof', title: 'Roof washing', text: 'Soft wash those black streaks and moss away to protect your roof.', image: g('954008', 1400, 1275, 'Roof before and after soft washing'), href: '/residential', afterOnly: true },
          { id: 'concrete', title: 'Driveway & concrete', text: 'Lift oil spots, mildew and built-up grime from driveways, sidewalks and patios.', image: g('17fd87', 1400, 1093, 'Driveway before and after pressure washing'), href: '/residential', afterOnly: true },
          { id: 'commercial', title: 'Commercial', text: 'Storefronts, parking lots, churches, schools and fleets — on your schedule.', image: g('60bade', 1400, 995, 'Commercial entrance cleaned'), href: '/commercial-services', afterOnly: true },
          { id: 'deck', title: 'Decks & fences', text: 'Bring weathered wood and vinyl back to life without damaging it.', image: g('abab2a', 1400, 1338, 'Wood dock deck restored'), href: '/residential', afterOnly: true },
        ],
        button: { label: 'All services', href: '/residential' },
      }),
      sec('home-why', 'mSplit', {
        heading: 'Restore your property’s curb appeal — fast, affordable, guaranteed',
        body: '<p>Whether it’s your home, driveway, commercial building or fleet vehicles, Garrett-Webb Solutions delivers powerful, damage-free cleaning that makes your property look brand new again.</p><p>We’re trusted by the Tupelo Public School District, Ace Hardware and local trucking companies, and we bring the same care to every job, big or small.</p>',
        bullets: ['Locally owned and operated in Tupelo', 'Commercial and residential specialists', '100% satisfaction — if you’re not thrilled, we make it right', 'Transparent pricing with no hidden fees'],
        compare: C.siding,
        imageSide: 'right',
        button: QUOTE,
        tone: 'mist',
      }),
      sec('home-results', 'mBeforeAfter', {
        heading: 'See the difference for yourself',
        intro: 'Drag any photo to compare. Real jobs from homes and businesses across Northeast Mississippi.',
        items: [C.dock, C.roof, C.driveway, C.flagstone, C.facade, C.pool, C.steeple, C.brickWalk],
        button: { label: 'View the full gallery', href: '/gallery' },
        tone: 'white',
      }),
      process('home-process'),
      sec('home-reviews', 'mReviews', {
        heading: 'Real reviews from real customers',
        intro: '5.0-star average on Google from homeowners, churches and businesses.',
        testimonialIds: ['kyle-cofer', 'tj-long', 'brad-hollinger'].filter((id) => c.collections.testimonials.some((t) => t.id === id)),
        button: c.business.socials.google ? { label: 'Read our Google reviews', href: c.business.socials.google } : undefined,
        tone: 'white',
      }),
      sec('home-features', 'mFeatures', {
        heading: 'Why Tupelo chooses Garrett-Webb',
        tone: 'mist',
        items: [
          { title: 'Professional results', text: 'From commercial buildings and parking lots to driveways, fences and roofs, we get it right the first time.', icon: 'sparkle' },
          { title: 'Locally owned', text: 'Born and built in Tupelo. We know the area, the weather and the grime — and we take pride in our neighbors’ homes.', icon: 'home' },
          { title: 'Safe for your property', text: 'Biodegradable cleaning solutions and the right pressure for every surface. Safe for your family, pets and landscaping.', icon: 'leaf' },
          { title: 'On time, every time', text: 'We show up when we say we will and finish what we start. No ghosting, no surprises.', icon: 'clock' },
          { title: 'Fully insured', text: 'Every job is handled by our trained, insured crew with commercial-grade equipment.', icon: 'shield' },
          { title: '5-star service', text: 'Our reputation is our résumé — read what customers say on Google.', icon: 'star' },
        ],
      }),
      sec('home-areas', 'mAreas', {
        heading: 'Proudly serving Tupelo, Oxford and Northeast Mississippi',
        intro: 'Based in Tupelo with crews across Lee, Lafayette and the surrounding counties.',
        areaIds: c.collections.serviceAreas.filter((a) => a.published).map((a) => a.id),
        mapEmbedUrl: mapUrl(c),
        button: { label: 'See our service area', href: '/service-area' },
        tone: 'white',
      }),
      faq('home-faq', 'Questions, answered', HOME_FAQ, 'mist'),
      sec('home-posts', 'mPosts', { heading: 'Tips from the pros', intro: 'Practical advice for keeping your property clean in Mississippi’s climate.', limit: 3, button: { label: 'Read all articles', href: '/blog' }, tone: 'white' }),
      cta('home-cta', 'Get your free quote today', 'quick_quote', g('d1a762', 1400, 1101, 'Flagstone patio after cleaning')),
    ],
  };
}

function mapUrl(c: SiteContent): string | undefined {
  for (const s of c.pages.home.sections) if (s.type === 'introAreaCard') return s.data.card.mapEmbedUrl || undefined;
  return undefined;
}

function aboutPage(prev: Page): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'About Garrett-Webb Solutions | Tupelo Pressure Washing', description: 'Meet Will Webb and Holt Garrett, the locally owned team behind Tupelo’s top-rated pressure washing company. Fast quotes, honest prices, guaranteed results.' },
    sections: [
      sec('about-hero', 'mHero', { variant: 'page', heading: 'Local, hands-on and obsessed with the details', subheading: 'We make properties look brand new without the hassle — fast quotes, honest prices and guaranteed results.', background: IMG.about, primary: QUOTE, secondary: PHONE, trust: [] }),
      sec('about-story', 'mSplit', {
        heading: 'About Garrett-Webb Solutions',
        body: '<p>Garrett-Webb Solutions is Tupelo and Oxford’s trusted pressure washing partner for one reason: we make properties look brand new without the hassle. Whether it’s a dirty driveway or a full-scale commercial contract, we show up, do the job right, and make sure you’re completely satisfied with the outcome.</p><p>We use professional-grade equipment, carry full insurance and back our work with five-star reviews. Customers stick with us because we keep things simple — you reach out, we get it done. A clean property doesn’t just look better; it holds its value.</p>',
        bullets: [],
        image: IMG.team,
        imageSide: 'right',
        tone: 'white',
      }),
      sec('about-values', 'mFeatures', {
        heading: 'What we stand for',
        tone: 'mist',
        items: [
          { title: 'Quick. Affordable. Guaranteed.', text: 'Fast quotes, fair prices and a promise to make it right. From repeat commercial clients to happy homeowners, our reputation is our résumé.', icon: 'badge' },
          { title: 'Locally owned, community focused', text: 'We’re not a faceless franchise. We’re your neighbors and your go-to team for reliable, on-time, no-hassle service.', icon: 'home' },
          { title: 'Eco-friendly and property-safe', text: 'Environmentally safe cleaners and the right pressure for every surface — preserving your property while making it shine.', icon: 'leaf' },
        ],
      }),
      sec('about-team', 'mTeam', {
        heading: 'Meet the owners',
        intro: 'Together, Will and Holt are raising the bar for pressure washing in North Mississippi with premium service, southern grit and professional equipment.',
        tone: 'white',
        members: [
          { name: 'Will Webb', role: 'Co-owner — residential', photo: IMG.will, bio: 'Will is the face of residential excellence. With a personal touch and a sharp eye for detail, he’s focused on delivering beautiful results that homeowners love — and rave about.' },
          { name: 'Holt Garrett', role: 'Co-owner — commercial', photo: IMG.holt, bio: 'Holt brings leadership and commercial project expertise to the business. With a strong work ethic and strategic mindset, he makes sure every commercial job is handled professionally and efficiently.' },
        ],
      }),
      sec('about-why', 'mSplit', {
        heading: 'Why customers keep coming back',
        body: '<p>We don’t see ourselves as a one-time service. Our goal is to earn your trust and become your long-term solution for exterior cleaning — whether that’s a one-time home refresh or recurring commercial upkeep.</p><p>In a market full of contractors who overpromise and underdeliver, we do exactly what we say we’re going to do. We show up on time, communicate clearly and treat every property like it’s our own.</p>',
        bullets: ['Clear communication from quote to clean-up', 'Consistent quality on every visit', 'Real people, real work, real results'],
        compare: C.house,
        imageSide: 'left',
        button: QUOTE,
        tone: 'mist',
      }),
      sec('about-reviews', 'mReviews', { heading: 'What our customers say', testimonialIds: ['kyle-cofer', 'brad-hollinger', 'tj-long'], tone: 'white' }),
      cta('about-cta', 'Let’s get to work'),
    ],
  };
}

function residentialPage(prev: Page): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'House Washing & Residential Pressure Washing | Tupelo, MS', description: 'House washing, roof cleaning, driveway, deck, fence and gutter cleaning in Tupelo, Oxford and Northeast Mississippi. Safe soft washing. Free quotes.' },
    sections: [
      sec('res-hero', 'mHero', { variant: 'page', heading: 'Make your home look new again — without the hassle', subheading: 'Residential pressure and soft washing in Tupelo, Oxford and across Northeast Mississippi.', background: IMG.residential, primary: QUOTE, secondary: PHONE, trust: [] }),
      sec('res-intro', 'mSplit', {
        heading: 'House washing that protects your biggest investment',
        body: '<p>Over time, dirt, mold, algae and grime build up on your siding, roof and driveway. That buildup doesn’t just hurt your curb appeal — left untreated, it can cause long-term damage.</p><p>Professional washing is the easiest, most affordable way to protect your home. We clean from top to bottom using safe, effective methods that won’t damage delicate surfaces or landscaping.</p>',
        bullets: ['Extend the life of your siding, roof and walkways', 'Instantly boost your home’s curb appeal', 'Increase your property value', 'Protect your family from mold, mildew and allergens', 'Save money on future repairs'],
        compare: C.siding,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('res-services', 'mServices', {
        heading: 'What we clean at home',
        intro: 'One call takes care of the whole exterior.',
        tone: 'mist',
        items: [
          { id: 'house', title: 'House washing', text: 'Remove years of grime, mildew and buildup from siding and brick.', image: g('d477e5', 1400, 1303, 'House siding cleaned'), afterOnly: true },
          { id: 'driveways', title: 'Driveways & walkways', text: 'Blast away dirt, oil and stains for a clean entrance.', image: g('86740c', 1400, 1279, 'Brick walkway cleaned'), afterOnly: true },
          { id: 'roofs', title: 'Roofs', text: 'Soft wash away black streaks and protect your shingles.', image: g('954008', 1400, 1275, 'Roof cleaned'), afterOnly: true },
          { id: 'patios', title: 'Patios & decks', text: 'Refresh outdoor spaces for relaxing and entertaining.', image: g('d1a762', 1400, 1101, 'Flagstone patio cleaned'), afterOnly: true },
          { id: 'fences', title: 'Fences', text: 'Clean and restore wood and vinyl fences.', image: g('3a026a', 1400, 792, 'Vinyl fence cleaned'), afterOnly: true },
          { id: 'gutters', title: 'Gutters', text: 'Unclog and clean for better drainage and protection.', image: g('953efe', 1400, 1254, 'Garage and gutters cleaned'), afterOnly: true },
        ],
      }),
      sec('res-matters', 'mSplit', {
        heading: 'Why it matters in Mississippi',
        body: '<p>Rain, sun, pollen, red clay and humidity don’t just make your home look dull — they slowly break it down. Left alone, grime leads to staining, wood rot, roof decay and even health issues from mold and mildew.</p><p>We don’t just spray and pray. We use professional-grade equipment, the right pressure for each surface and proven cleaning solutions to restore your home safely. It’s one of the simplest ways to maintain your property, with instant, satisfying results.</p>',
        bullets: [],
        image: IMG.lift,
        imageSide: 'left',
        tone: 'white',
      }),
      sec('res-trust', 'mFeatures', {
        heading: 'Why homeowners trust us',
        tone: 'navy',
        items: [
          { title: 'We show up when we say we will', text: 'No ghosting. No reschedules. Just reliable service you can count on.', icon: 'calendar' },
          { title: 'We treat your home like our own', text: 'We protect landscaping, move items with care and clean up after ourselves.', icon: 'home' },
          { title: 'No harsh chemicals, no damage', text: 'Our equipment is dialed in to clean thoroughly without harming your home.', icon: 'droplet' },
          { title: 'We’re local', text: 'We live here, work here and take pride in making our community look its best.', icon: 'pin' },
        ],
      }),
      sec('res-results', 'mBeforeAfter', { heading: 'Recent residential projects', intro: 'Drag to compare.', items: [C.dock, C.roof, C.driveway, C.flagstone, C.chimney, C.stairs], button: { label: 'View the full gallery', href: '/gallery' }, tone: 'white' }),
      sec('res-reviews', 'mReviews', { heading: 'Real reviews from local homeowners', intro: 'Don’t just take our word for it — see what your neighbors are saying.', testimonialIds: ['rob-caldwell', 'ronald-oswalt', 'jermaine-becky-jones', 'diane-thomas'], tone: 'mist' }),
      process('res-process', 'white'),
      faq('res-faq', 'Homeowner questions', RES_FAQ, 'mist'),
      cta('res-cta', 'Ready for a refresh? Let’s talk.'),
    ],
  };
}

function commercialPage(prev: Page): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'Commercial Pressure Washing in Tupelo & Oxford, MS', description: 'Storefront, parking lot, sidewalk, dumpster pad, church, school and fleet washing in Tupelo, Oxford and Northeast Mississippi. Flexible scheduling. Free quotes.' },
    sections: [
      sec('com-hero', 'mHero', { variant: 'page', heading: 'First impressions matter. Keep your property customer-ready.', subheading: 'Commercial pressure washing for businesses, churches and schools across Tupelo, Oxford and Northeast Mississippi.', background: IMG.commercial, primary: QUOTE, secondary: PHONE, trust: [] }),
      sec('com-logos', 'mLogos', { heading: 'Trusted by local businesses in Tupelo, Oxford and the surrounding area', logos: [img('/site-assets/clients/tupelo-public-school-district.png', 1600, 560, 'Tupelo Public School District'), img('/site-assets/clients/ace-hardware.png', 1200, 739, 'Ace Hardware'), img('/site-assets/clients/delta-gamma.png', 512, 307, 'Delta Gamma')] }),
      sec('com-why', 'mSplit', {
        heading: 'Why clean businesses win',
        body: '<p>When customers pull into your lot or walk up to your door, the first thing they notice is the condition of your property. Clean sidewalks, stain-free walls and grime-free entryways say your business is professional, trustworthy and detail-oriented.</p><p>Regular commercial pressure washing pays off — for your brand, your customers and everyone who steps on site.</p>',
        bullets: ['Boost customer confidence', 'Reduce slip hazards and liability', 'Improve employee morale'],
        image: IMG.church,
        imageSide: 'right',
        button: QUOTE,
        tone: 'white',
      }),
      sec('com-services', 'mServices', {
        heading: 'What we clean for businesses',
        intro: 'From parking lots to equipment, we help local businesses stay sharp, safe and professional.',
        tone: 'mist',
        items: [
          { id: 'storefronts', title: 'Storefronts & entrances', text: 'Make a great first impression with a spotless storefront.', image: g('7ec311', 1400, 1173, 'Commercial facade cleaned'), afterOnly: true },
          { id: 'lots', title: 'Parking lots & sidewalks', text: 'Remove stains, gum and buildup from high-traffic areas.', image: g('60bade', 1400, 995, 'Commercial sidewalk cleaned'), afterOnly: true },
          { id: 'schools', title: 'Churches, schools & universities', text: 'Keep a clean, welcoming and safe campus.', image: g('c641cc', 1400, 1056, 'Church steeple cleaned'), afterOnly: true },
          { id: 'offices', title: 'Office buildings', text: 'Refresh entryways, walkways and building exteriors.', image: g('52d74c', 1400, 1352, 'Commercial building washed', ), afterOnly: true },
          { id: 'dumpsters', title: 'Dumpster pads & grease', text: 'Eliminate odor, stains and buildup behind the building.', image: g('9e7503', 1400, 1345, 'Concrete pad cleaned'), afterOnly: true },
          { id: 'fleets', title: 'Fleets & equipment', text: 'Keep vehicles and equipment clean, safe and ready.', image: IMG.truck, afterOnly: false },
        ],
      }),
      sec('com-trust', 'mFeatures', {
        heading: 'Why businesses choose Garrett-Webb',
        intro: 'You’ve got a business to run. Our job is to make your life easier.',
        tone: 'navy',
        items: [
          { title: 'Flexible scheduling', text: 'Evenings, weekends or early mornings — we work around your hours.', icon: 'calendar' },
          { title: 'No disruption', text: 'In and out with minimal noise and zero mess left behind.', icon: 'clock' },
          { title: 'Industrial-grade equipment', text: 'Commercial tools and techniques that remove the toughest stains safely.', icon: 'truck' },
          { title: 'Insured & professionally trained', text: 'Peace of mind that every job is covered and done right.', icon: 'shield' },
          { title: 'Recurring service', text: 'Set it and forget it with ongoing maintenance plans.', icon: 'sparkle' },
          { title: 'Proven locally', text: 'Trusted by schools, retailers and churches across the region.', icon: 'badge' },
        ],
      }),
      sec('com-results', 'mBeforeAfter', { heading: 'Recent commercial projects', items: [C.facade, C.entrance, C.steeple, C.concrete, C.pool], button: { label: 'View the full gallery', href: '/gallery' }, tone: 'white' }),
      sec('com-reviews', 'mReviews', { heading: 'What business owners say', testimonialIds: ['david-bibeau', 'foster-golden', 'brad-hollinger'], tone: 'mist' }),
      process('com-process', 'white'),
      faq('com-faq', 'Commercial questions', COM_FAQ, 'mist'),
      cta('com-cta', 'Let’s talk business — get a free quote'),
    ],
  };
}

function galleryPage(prev: Page): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'Before & After Pressure Washing Photos | Garrett-Webb', description: 'See real before-and-after results from house washing, roof cleaning, concrete and commercial pressure washing jobs across Tupelo, Oxford and Northeast Mississippi.' },
    sections: [
      sec('gal-hero', 'mHero', { variant: 'page', heading: 'Our work', subheading: 'Real before-and-after results from homes, churches and businesses across Northeast Mississippi. Drag any slider to compare.', background: IMG.lift, primary: QUOTE, trust: [] }),
      sec('gal-grid', 'mGallery', { heading: 'Featured transformations', intro: 'Tap any photo below to view it full size.', compares: [C.dock, C.walkway, C.roof, C.siding, C.flagstone, C.steeple, C.driveway, C.facade, C.fence], itemIds: [] }),
      sec('gal-reviews', 'mReviews', { heading: 'The results speak — so do our customers', testimonialIds: ['jessi-stevenson', 'william-jones', 'kyle-cofer'], tone: 'mist' }),
      cta('gal-cta', 'Want results like these?'),
    ],
  };
}

function contactPage(prev: Page, c: SiteContent): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'Free Pressure Washing Quote | Tupelo & Oxford, MS', description: 'Get a fast, free pressure washing quote in Tupelo, Oxford and Northeast Mississippi. Add photos for a same-day ballpark, or call 662.584.6019.' },
    sections: [
      sec('con-hero', 'mHero', { variant: 'page', heading: 'Get a fast, free quote', subheading: 'Top-rated pressure washing in Northeast Mississippi. Add a few photos and we can often give you a ballpark on the first call.', background: IMG.contact, primary: { label: 'Start your quote', href: '#quote' }, secondary: PHONE, trust: [] }),
      sec('con-form', 'mCta', {
        heading: 'Tell us about your project',
        text: 'Fill out the form and a member of our team will reach out as soon as possible to confirm your details and answer any questions.',
        points: ['No waiting, no hassle', 'Honest pricing — no hidden fees', '5-star rated service in Tupelo', 'Guaranteed results — if you’re not satisfied, we’ll make it right'],
        formKey: 'free_quote',
      }),
      sec('con-areas', 'mAreas', { heading: 'Where we work', intro: 'Based in Tupelo and serving all of Northeast Mississippi.', areaIds: c.collections.serviceAreas.filter((a) => a.published).map((a) => a.id), mapEmbedUrl: mapUrl(c), tone: 'mist' }),
      faq('con-faq', 'Before you reach out', HOME_FAQ.slice(0, 4)),
    ],
  };
}

function serviceAreaPage(prev: Page, c: SiteContent): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'Pressure Washing Service Area | Tupelo, Oxford & NE Mississippi', description: 'Garrett-Webb Solutions serves Tupelo, Oxford, Saltillo, Pontotoc, Amory, Fulton, Baldwyn, New Albany and surrounding Northeast Mississippi. Free quotes.' },
    sections: [
      sec('area-hero', 'mHero', { variant: 'page', heading: 'Our service area', subheading: 'Pressure washing and soft washing for homes and businesses from Tupelo to Oxford and across Northeast Mississippi.', background: IMG.truck, primary: QUOTE, secondary: PHONE, trust: [] }),
      sec('area-list', 'mAreas', { heading: 'Cities we serve', intro: 'Choose your city to learn more, or ask us about nearby towns — if you’re close, we can probably help.', areaIds: c.collections.serviceAreas.filter((a) => a.published).map((a) => a.id), mapEmbedUrl: mapUrl(c), tone: 'white' }),
      sec('area-why', 'mFeatures', {
        heading: 'Local crews, local knowledge',
        tone: 'mist',
        items: [
          { title: 'We know the grime', text: 'Red clay, pollen, humidity and shade — we know exactly what North Mississippi throws at your property.', icon: 'droplet' },
          { title: 'Fast response', text: 'Based in Tupelo, we get to most of the region quickly for quotes and scheduled work.', icon: 'clock' },
          { title: 'Same standard everywhere', text: 'Every city gets the same crew, equipment and satisfaction guarantee.', icon: 'badge' },
        ],
      }),
      cta('area-cta'),
    ],
  };
}

function articlesPage(prev: Page): Page {
  return {
    ...prev,
    seo: { ...prev.seo, title: 'Pressure Washing Tips & Guides | Garrett-Webb Solutions', description: 'Expert pressure washing, house washing and roof cleaning advice for homeowners and businesses in Tupelo, Oxford and Northeast Mississippi.' },
    sections: [
      sec('art-hero', 'mHero', { variant: 'page', heading: 'Pressure washing tips & guides', subheading: 'Honest, practical advice for keeping homes and businesses in Tupelo, Oxford and Northeast Mississippi clean and protected.', background: IMG.about, trust: [] }),
      sec('art-posts', 'mPosts', { heading: 'Latest articles', limit: 12, button: { label: 'Browse all articles', href: '/blog' }, tone: 'white' }),
      cta('art-cta'),
    ],
  };
}

// Cover photos used more than once across the article batches get a fitting unused photo.
const COVER_SWAPS: Record<string, ImageRef> = {
  'pressure-washing-oxford-ms-rental-properties': g('a85027', 1400, 972, 'Concrete driveway at a rental home before and after cleaning'),
  'gutter-cleaning-tupelo-ms': g('d477e5', 1400, 1303, 'House exterior and gutter line before and after cleaning'),
  'pressure-washing-cost-tupelo-ms-quote-factors': g('ce8f61', 1400, 1320, 'Driveway before and after pressure washing'),
  'diy-vs-professional-pressure-washing-mississippi': g('86740c', 1400, 1279, 'Brick walkway before and after professional cleaning'),
  'how-often-pressure-wash-house-mississippi': g('d1a764', 1400, 1352, 'House siding before and after washing'),
  'mildew-algae-siding-north-mississippi': g('2e001e', 1400, 1286, 'Home exterior before and after mildew removal'),
  'pressure-washing-saltillo-pontotoc-new-albany-ms': img('/site-assets/service-areas/saltillo.jpg', 1400, 1048, 'Saltillo, Mississippi'),
  'brick-house-washing-tupelo-ms': g('d41d8e', 1400, 1252, 'Brick before and after cleaning'),
};

type RawPost = Omit<Post, 'coverImage'> & { coverImage: ImageRef };

export function redesignPosts(): Post[] {
  return ([...postsA, ...postsB, ...postsC] as unknown as RawPost[]).map((p) => {
    const cover = COVER_SWAPS[p.slug] ?? p.coverImage;
    return { ...p, coverImage: cover, seo: { ...p.seo, ogImage: cover, canonical: `/post/${p.slug}` } } as Post;
  });
}

export const REDESIGN_DRAFT_NAME = 'Website 2.0 — modern redesign';

export function buildRedesign(live: SiteContent): SiteContent {
  n = 0;
  const c = structuredClone(live);
  c.theme = 'modern';

  // Services get real links so the footer and menus can point at them.
  const res = '/residential';
  c.collections.services = c.collections.services.map((s) => ({ ...s, href: s.href ?? (/(commercial)/i.test(s.name) ? '/commercial-services' : res) }));

  // Blog: new categories + 25 new local articles (originals kept).
  const cats = c.collections.categories;
  const addCat = (id: string, name: string, description: string) => {
    if (!cats.some((x) => x.id === id)) cats.push({ id, slug: id, name, seo: { title: `${name} | Garrett-Webb Solutions`, description, noindex: false } });
  };
  addCat('residential', 'Home Exterior Care', 'House washing, roof cleaning and exterior care advice for homeowners in Tupelo, Oxford and Northeast Mississippi.');
  addCat('roof-care', 'Roof Care', 'Roof cleaning and soft washing advice for North Mississippi homes.');
  addCat('local-guides', 'Local Guides', 'Local guides to pressure washing and exterior cleaning across Tupelo, Oxford and Northeast Mississippi.');
  const existing = new Set(c.collections.posts.map((p) => p.slug));
  for (const p of redesignPosts()) if (!existing.has(p.slug)) c.collections.posts.push(p);
  c.blog.heading = 'Pressure washing tips & guides';
  c.blog.pageSize = 9;
  c.blog.seo = { ...c.blog.seo, title: 'Pressure Washing Blog | Tupelo & Oxford, MS | Garrett-Webb', description: 'Guides and tips on house washing, roof cleaning, concrete care and commercial pressure washing for Tupelo, Oxford and Northeast Mississippi properties.' };

  // City pages: proper capitalisation for the modern headline (the classic theme uppercases it).
  for (const a of c.collections.serviceAreas) a.hero = { ...a.hero, heading: `Pressure washing in ${a.name}, ${a.state}` };

  // SEO fix carried over from the analysis: Fulton's page reused Amory's title.
  const fulton = c.collections.serviceAreas.find((a) => a.slug === 'fulton');
  if (fulton) fulton.seo = { ...fulton.seo, title: 'Pressure Washing in Fulton, MS | Garrett-Webb Solutions', description: 'House washing, roof cleaning, concrete and commercial pressure washing in Fulton, MS. Locally owned, fully insured, free quotes — call 662.584.6019.' };

  // Navigation: friendlier labels; services menu lists the main offerings.
  c.navigation.header.items = [
    { label: 'Home', href: '/', children: [] },
    { label: 'Services', href: '/residential', children: [
      { label: 'Residential', href: '/residential' },
      { label: 'Commercial', href: '/commercial-services' },
      { label: 'Service area', href: '/service-area' },
    ] },
    { label: 'Our work', href: '/gallery', children: [] },
    { label: 'About', href: '/about-us', children: [] },
    { label: 'Articles', href: '/blog', children: [] },
    { label: 'Contact', href: '/contact-us', children: [] },
  ];
  c.navigation.header.quoteButton = { label: 'Get a free quote', href: '/contact-us' };
  c.navigation.header.phoneButton = { label: c.business.phone, href: 'tel:+16625846019' };

  c.pages.home = homePage(c.pages.home, c);
  c.pages.about = aboutPage(c.pages.about);
  c.pages.residential = residentialPage(c.pages.residential);
  c.pages.commercial = commercialPage(c.pages.commercial);
  c.pages.gallery = galleryPage(c.pages.gallery);
  c.pages.contact = contactPage(c.pages.contact, c);
  c.pages.serviceArea = serviceAreaPage(c.pages.serviceArea, c);
  c.pages.articles = articlesPage(c.pages.articles);
  for (const k of Object.keys(c.pages) as (keyof SiteContent['pages'])[]) c.pages[k].chrome = { ...c.pages[k].chrome, header: 'default', footer: 'default' };
  return c;
}
