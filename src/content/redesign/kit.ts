import type { z } from 'zod';
import type { ImageRef, Section, SectionSchema } from '../schema';
import type { CompareImage } from '../modern';

/** Shared building blocks for the website 2.0 content (pages, service pages). */
export const g = (id: string, w: number, h: number, alt: string): ImageRef => ({ src: `/site-assets/gallery/project-${id}.jpg`, alt, width: w, height: h });
export const cmp = (id: string, w: number, h: number, alt: string, caption?: string, split: 'h' | 'v' = 'h'): CompareImage => ({ ...g(id, w, h, alt), split, beforeFirst: true, caption });
export const img = (src: string, w: number, h: number, alt: string): ImageRef => ({ src, alt, width: w, height: h });

export const PHONE = { label: 'Call 662.584.6019', href: 'tel:+16625846019' };
export const QUOTE = { label: 'Get a free quote', href: '/contact-us' };

export const IMG = {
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

export const C = {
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
export const resetIds = () => { n = 0; };
const sid = (p: string) => `${p}-${++n}`;
type SectionIn = z.input<typeof SectionSchema>;
/** Section with defaults applied later by parseContent(), so optional/defaulted fields can be omitted. */
export const sec = <T extends Section['type']>(prefix: string, type: T, data: Extract<SectionIn, { type: T }>['data']): Section =>
  ({ id: sid(prefix), type, hidden: false, data } as unknown as Section);

export const TRUST = ['Locally owned in Tupelo', 'Fully insured', 'Free, no-pressure quotes', 'We make it right — guaranteed'];

export function faq(prefix: string, heading: string, items: { q: string; a: string }[], tone: 'white' | 'mist' = 'white') {
  return sec(prefix, 'mFaq', { heading, intro: 'Straight answers to what people ask us most.', items, tone });
}
export function cta(prefix: string, heading = 'Get your free quote today', formKey = 'quick_quote', image?: ImageRef) {
  return sec(prefix, 'mCta', {
    heading,
    text: 'Tell us what needs cleaning and someone from our team will be in touch as soon as possible to talk through your project and get you a quote.',
    points: ['No pressure, no obligation', 'Honest, upfront pricing', 'Results we stand behind'],
    formKey,
    image,
  });
}
export const process = (prefix: string, tone: 'navy' | 'white' | 'mist' = 'navy') =>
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
