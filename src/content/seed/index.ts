import { CONTENT_SCHEMA_VERSION, parseContent, type ImageRef, type Seo, type SiteContent, type SiteContentInput } from '../schema';
import { seedForms } from '../forms';
import { img, byMedia } from './media';
import seoJson from './seo.json';
import { authors, BLOG_SEO, categories, gallery, posts, serviceAreas, services, testimonials } from './collections';

/**
 * The original garrettwebbsolutions.com website (GoHighLevel), captured verbatim from
 * website-reference/ — imported as website version 1 by `npm run seed:site`.
 */

const OG_DEFAULT = img('/site-assets/seo/og-default.png', 'Garrett-Webb Solutions');
type SeoKey = keyof typeof seoJson;
function seo(key: SeoKey, overrides: Partial<Seo> = {}): Seo {
  const s = seoJson[key] as { title: string; description: string; ogImage?: string; keywords?: string; noindex: boolean };
  return {
    title: s.title,
    description: s.description,
    keywords: s.keywords,
    noindex: false,
    ...(s.ogImage ? { ogImage: OG_DEFAULT } : {}),
    ...overrides,
  };
}

const CONTACT = { label: 'GET A FREE QUOTE', href: '/contact-us' };
const MAP_EMBED =
  'https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d422169.24300747365!2d-88.70267!3d34.2435111!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xab1283975f4f96e7%3A0x2a12f7e96e4b27b7!2sWebb%20Solutions%20LLC!5e0!3m2!1sen!2sus!4v1718925894125!5m2!1sen!2sus';
const GOOGLE_REVIEWS_URL =
  'https://www.google.com/maps/place/Garrett-Webb+Solutions+LLC/@34.2436454,-88.7027035,10z/data=!4m8!3m7!1s0xab1283975f4f96e7:0x2a12f7e96e4b27b7!8m2!3d34.2436454!4d-88.7027035!9m1!1b1!16s%2Fg%2F11shvs1b60?entry=ttu&g_ep=EgoyMDI1MDMyNS4wIKXMDSoASAFQAw%3D%3D';
const AREA_IDS = ['oxford', 'saltillo', 'pontotoc', 'amory', 'fulton', 'baldwyn', 'new-albany'];

const PROCESS_STEPS = [
  { ...img('/site-assets/process/step-1-get-your-free-quote.png', 'Get Your Free Quote – Fill out a short form and tell us what you need.') },
  { ...img('/site-assets/process/step-2-we-show-up-on-time.png', 'We Show Up On Time – Our team arrives ready to work with top-tier equipment.') },
  { ...img('/site-assets/process/step-3-enjoy-the-results.png', 'Enjoy the Results – We leave your property spotless and your neighbors jealous.') },
];

const slides = (ids: string[]): ImageRef[] => ids.map((id, i) => byMedia(id, `Garrett-Webb Solutions pressure washing project photo ${i + 1}`));

const WHY_US_ITEMS = [
  {
    iconName: 'hand-sparkles' as const,
    title: 'Professional Pressure Washing That Delivers Results',
    text: 'From commercial buildings and parking lots to residential driveways, fences, and roofs—Garrett-Webb Solutions gets the job done right the first time. ',
  },
  {
    iconName: 'map-marker' as const,
    title: 'Locally Owned. Community Driven. Results Obsessed.',
    text: 'Born and built in Tupelo, Mississippi. We know the area, the weather, and the grime — and we’re committed to helping our neighbors keep their homes and businesses looking their best.',
  },
  {
    iconName: 'globe' as const,
    title: 'Eco-Friendly Pressure Washing with Commercial-Grade Equipment',
    text: 'We use industry-leading tools and biodegradable cleaning solutions that are safe for your family, your pets, and the planet. It’s the power you need, with the care you deserve.',
  },
];

const rawSeed: SiteContentInput = {
  schemaVersion: CONTENT_SCHEMA_VERSION,
  business: {
    name: 'Garrett-Webb Solutions',
    legalName: 'Garrett Webb Solutions LLC',
    phone: '662.584.6019',
    serviceAreaSummary: 'Tupelo, Oxford and Northeast Mississippi',
    socials: {
      facebook: 'https://www.facebook.com/profile.php?id=100063639053260',
      instagram: 'https://www.instagram.com/garrettwebbsolutions/',
      google: 'https://www.google.com/search?q=Garrett+Webb+Solutions+Tupelo%2C+Mississippi',
    },
    logo: img('/site-assets/brand/logo.png', 'Garrett Webb Solutions Logo'),
  },
  navigation: {
    header: {
      items: [
        { label: 'Home', href: '/', children: [] },
        { label: 'About Us', href: '/about-us', children: [] },
        {
          label: 'Services',
          href: '/service-area',
          children: [
            { label: 'Commercial Services', href: '/commercial-services' },
            { label: 'Residential Services', href: '/residential' },
            { label: 'Our Service Area', href: '/service-area' },
          ],
        },
        { label: 'Our Work', href: '/gallery', children: [] },
        { label: 'Articles', href: '/articles', children: [] },
        { label: 'Contact Us', href: '/contact-us', children: [] },
      ],
      phoneButton: { label: '662.584.6019', href: 'tel:6625846019' },
      quoteButton: { label: 'FREE QUOTE', href: '/contact-us' },
    },
    blogHeader: {
      items: [
        { label: 'HOME', href: '/' },
        { label: 'ABOUT US', href: '/about-us' },
        { label: 'RESIDENCIAL SERVICES', href: '/residential' },
        { label: 'COMMERCIAL SERVICES', href: '/commercial-services' },
        { label: 'OUR WORK', href: '/gallery' },
        { label: 'CONTACT US', href: '/contact-us' },
      ],
      phoneButton: { label: '662.584.6019', href: 'tel:6625846019' },
      ctaButton: { label: 'BOOK NOW', href: '/contact-us' },
    },
    footer: {
      servicesHeading: 'Our Services',
      serviceIds: services.map((s) => s.id),
      extraLinks: [{ label: 'Articles', href: '/articles' }],
      areaHeading: { label: 'Our Area', href: '/service-area' },
      areaLinks: [
        { label: 'Tupelo, MS', href: '/pressure-washing-tupelo-ms' },
        { label: 'Oxford, MS', href: '/pressure-washing-oxford-ms' },
        { label: 'Saltillo, MS', href: '/pressure-washing-saltillo-ms' },
        { label: 'New Albany, MS', href: '/pressure-washing-new-albany-ms' },
        { label: 'Pontotoc, MS', href: '/pressure-washing-pontotoc-ms' },
      ],
      bookButton: { label: 'BOOK NOW', href: '/contact-us' },
      followHeading: 'Follow Us',
      copyright: 'Garrett Webb Solutions LLC © 2025 All Rights Reserved',
    },
  },
  pages: {
    home: {
      path: '/',
      title: 'Home',
      seo: seo('home'),
      chrome: { header: 'default', footer: 'default', mobilePhoneBar: true },
      sections: [
        {
          id: 'home-hero',
          type: 'hero',
          hidden: false,
          data: {
            variant: 'home',
            background: img('/site-assets/heroes/home-team-photo.jpg', 'The Garrett-Webb Solutions team and families in front of the company banner'),
            backgroundFit: 'width',
            heading: "Northeast Mississippi's #1 Rated Pressure Washing Company",
            subheading: 'We do the work. You enjoy the clean. Trusted by home & business owners across Tupelo and Northeast Mississippi.',
            button: { label: 'GET A FREE QUOTE TODAY', href: '/contact-us' },
            badge: {
              image: img('/site-assets/third-party/google-five-star-rating.jpg', 'Google 5-Star Reviews'),
              label: '100+ Reviews',
              href: 'https://www.google.com/search?q=Garrett+Webb+Solutions+Tupelo%2C+Mississippi',
            },
            minHeight: 567,
            contentTop: 201,
          },
        },
        {
          id: 'home-intro',
          type: 'introAreaCard',
          hidden: false,
          data: {
            textSize: 'lg',
            blocks: [
              {
                heading: 'Restore Your Property’s Curb Appeal—Fast, Affordable, Guaranteed.',
                body: '<p>Whether it’s your home, driveway, commercial building, or fleet vehicles—Garrett-Webb Solutions delivers powerful, damage-free pressure washing that makes your property look brand new again. Trusted by Tupelo Public School District, Ace Hardware, and local trucking companies, we handle jobs of all sizes with unmatched professionalism and 5-star service.</p>',
              },
              {
                heading: 'Why Choose Garrett-Webb Solutions?',
                body: '<ul><li><strong>Locally Owned &amp; Operated</strong> – We’re proud to serve our neighbors in Tupelo and the surrounding areas.</li><li><strong>Commercial &amp; Residential</strong> – From storefronts to back patios, we’ve got the right tools for the job.</li><li><strong>100% Satisfaction</strong> – If you’re not thrilled, we\'ll make it right. Simple as that.</li><li><strong>Transparent Pricing</strong> – No hidden fees, no games. Just honest work at honest rates.</li><li><strong>Highly Rated</strong> – 60+ 5-star Google reviews and counting.</li></ul>',
              },
            ],
            card: {
              mapEmbedUrl: MAP_EMBED,
              heading: 'Proudly Serving Customers in Tupelo, MS & Surrounding Areas',
              text: 'Garrett Webb Solutions is proud to serve Tupelo, Mississippi and other surrounding areas.',
              areaIds: AREA_IDS,
              button: { label: 'SEE OUR SERVICE AREA', href: '/service-area' },
            },
          },
        },
        {
          id: 'home-popular-services',
          type: 'imageCards',
          hidden: false,
          data: {
            heading: 'POPULAR SERVICES',
            headingStyle: 'display',
            showDivider: true,
            tone: 'charcoal',
            items: [
              img('/site-assets/services/house-washing-card.png', 'House Washing - Safely remove dirt, algae, and grime from your home\'s exterior to restore its curb appeal with our professional pressure washing services.'),
              img('/site-assets/services/driveway-concrete-cleaning-card.png', 'Driveway & Concrete Cleaning - Eliminate tough stains, oil spots, and built-up grime on driveways, sidewalks, and patios for a fresh, like-new finish.'),
              img('/site-assets/services/commercial-pressure-washing-card.png', 'Commercial Pressure Washing – A worker using a pressure washer to clean the exterior of a business storefront.'),
              img('/site-assets/services/fleet-washing-card.png', 'Fleet Washing – A truck being pressure washed, removing dirt and grime for a clean, professional appearance.'),
              img('/site-assets/services/gutter-cleaning-card.png', 'Gutter Cleaning – A worker removing leaves and debris from a clogged gutter to ensure proper water drainage.'),
              img('/site-assets/services/roof-washing-card.png', 'Roof washing in Mississippi by Garrett-Webb Solutions – soft wash roof cleaning removes stains, moss, and mildew'),
            ],
          },
        },
        {
          id: 'home-quote',
          type: 'quoteForm',
          hidden: false,
          data: {
            formKey: 'quick_quote',
            layout: 'formCard',
            headingStyle: 'display',
            heading: 'GIVE YOUR HOME THE REFRESH IT DESERVES',
            subheading: 'We make it easy to get a free quote—no sales pressure, just answers. Fill out our quick form and someone from our team will be in touch ASAP to walk through your needs and deliver a competitive quote.',
            image: byMedia('696114ed2b4f0facf0c641cc', 'Before and after soft wash house cleaning near Ole Miss – Garrett-Webb Solutions'),
          },
        },
        {
          id: 'home-reviews',
          type: 'testimonials',
          hidden: false,
          data: {
            heading: 'Real Reviews from Real Customers.',
            ratingText: '5.0 Star\nReview Average!',
            testimonialIds: ['tj-long', 'kyle-cofer', 'william-jones', 'brad-hollinger', 'foster-golden'],
            layout: 'masonry',
            tone: 'tint',
          },
        },
        {
          id: 'home-how-it-works',
          type: 'imageCards',
          hidden: false,
          data: {
            heading: 'How It Works',
            headingStyle: 'title',
            showDivider: false,
            tone: 'white',
            items: PROCESS_STEPS,
            button: { label: 'Let’s Get Started', href: '/contact-us' },
          },
        },
        {
          id: 'home-recent-projects',
          type: 'projectsShowcase',
          hidden: false,
          data: {
            heading: 'OUR RECENT PROJECTS',
            subheading: 'See the Difference for Yourself',
            images: slides([
              '67e1d151fa737745f85c92e7', '696114ec15e9b5b4a1704fc2', '6941bda60041dc3741180294', '6941bd391a32646023de27e6', '6941be3a6edec54d5060bade',
              '6941bd5fdd1522f774c94426', '6941be64db710a13e452d74c', '67e1d15192717f7abcd41d8f', '696114eccc792f4cfe17c2ff', '67e1d1511870f47bf03a026a',
              '696114ec34aa1e5958e968bf', '67e1d1517c10200e66d477e5', '67e1d1517c10206966d477e4', '67e1d1517c85544de9d1a766', '67e1d1517c85546569d1a765',
            ]),
            testimonialId: 'jessi-stevenson',
            button: { label: 'VIEW OUR GALLERY', href: '/gallery' },
          },
        },
        {
          id: 'home-why-us',
          type: 'featureColumns',
          hidden: false,
          data: { heading: 'Why Garrett-Webb Solutions is Tupelo’s #1 Choice for Pressure Washing', tone: 'white', size: 'sm', items: WHY_US_ITEMS },
        },
      ],
    },

    about: {
      path: '/about-us',
      title: 'About Us',
      seo: seo('about'),
      chrome: { header: 'default', footer: 'default' },
      sections: [
        {
          id: 'about-hero',
          type: 'hero',
          hidden: false,
          data: { variant: 'page', background: img('/site-assets/heroes/about-us.jpg', 'Garrett-Webb Solutions co-owner'), heading: 'ABOUT US', minHeight: 451, contentTop: 219, backgroundFit: 'cover' },
        },
        {
          id: 'about-intro',
          type: 'textMedia',
          hidden: false,
          data: {
            heading: 'ABOUT GARRETT-WEBB SOLUTIONS',
            headingCase: 'upper',
            bodyFont: 'lato',
            bodySize: 'lg',
            textWidth: 591,
            mediaPosition: 'right',
            textCard: 'none',
            tone: 'white',
            body: '<p><strong>Garrett-Webb Solutions is Tupelo and Oxford’s trusted pressure washing partner for one reason—</strong>we make properties look brand new without the hassle. Fast quotes. Honest prices. Guaranteed results. Whether it’s a dirty driveway or a full-scale commercial contract, we show up, do the job right, and make sure you’re completely satisfied with the outcome.</p><p></p><p>We use professional-grade equipment, carry full insurance, and back our work with over 100+ five-star reviews. Our customers stick with us because we keep things simple—you reach out, we get it done. A clean property not only looks better, it holds more value. That’s what we deliver—every time.</p>',
            media: {
              kind: 'slider',
              images: slides(['67e1d15192717f7abcd41d8f', '67e324bcbc742276e41ade0d', '67e324bc1870f4e5213cf744', '67dcb46be4e645647a862638', '67e02ff41870f42564372953', '67e1d1510fc794322ad7b857']),
            },
          },
        },
        {
          id: 'about-values',
          type: 'featureColumns',
          hidden: false,
          data: {
            heading: 'WHAT WE STAND FOR',
            tone: 'tint',
            size: 'md',
            items: [
              { iconName: 'truck-fast', title: 'Quick. Affordable. Guaranteed.', text: 'With over 60+ 5-star reviews on Google, our work speaks for itself. From repeat commercial clients to happy homeowners, our reputation is our resume.' },
              { iconName: 'map-marker', title: 'Locally Owned, Community Focused', text: 'We’re not a faceless franchise. We’re your neighbors, your friends, and your go-to team for reliable, on-time, no-hassle service.' },
              { iconName: 'globe', title: 'Eco-Friendly and Property-Safe', text: 'Our process uses environmentally safe cleaners and the right pressure for every surface—preserving your property while making it shine.' },
            ],
          },
        },
        {
          id: 'about-why',
          type: 'richText',
          hidden: false,
          data: {
            heading: 'WHY CHOOSE GARRETT-WEBB SOLUTIONS?',
            align: 'left',
            style: 'article',
            body: '<p>In a market full of contractors who overpromise and underdeliver, Garrett-Webb Solutions stands out for one simple reason: we do exactly what we say we’re going to do—and we do it well. From Tupelo to Oxford and everywhere in between, home and business owners trust us to restore their properties with care, precision, and speed.</p><p></p><p>We show up on time, use professional-grade equipment, and treat every job like it’s our own. Whether it’s a one-time residential clean or a recurring commercial contract, we bring consistent quality, clear communication, and results you can see. No gimmicks. No shortcuts. Just real people, real work, and real results backed by over 60 five-star reviews.</p>',
          },
        },
        {
          id: 'about-owners',
          type: 'team',
          hidden: false,
          data: {
            heading: 'MEET THE OWNERS',
            members: [
              { id: 'will-webb', name: 'Will Webb', photo: img('/site-assets/about/will-webb.jpg', 'Will Webb, co-owner of Garrett-Webb Solutions'), bio: '<p><strong>Will Webb</strong> is the face of residential excellence. With a personal touch and a sharp eye for detail, Will\'s focus is on delivering beautiful results that homeowners love—and rave about.</p>' },
              { id: 'holt-garrett', name: 'Holt Garrett', photo: img('/site-assets/about/holt-garrett.jpg', 'Holt Garrett, co-owner of Garrett-Webb Solutions'), bio: '<p><strong>Holt Garrett</strong> brings leadership and commercial project expertise to the business. With a strong work ethic and strategic mindset, Holt ensures every commercial job is handled professionally and efficiently.</p>' },
            ],
            closing: 'Together, Will and Holt are committed to raising the bar in the pressure washing industry, combining premium service, southern grit, and high-tech tools to deliver a better experience.',
          },
        },
        {
          id: 'about-contact',
          type: 'quoteForm',
          hidden: false,
          data: {
            formKey: 'quick_quote',
            layout: 'textCard',
            headingStyle: 'title',
            heading: 'CONTACT US TODAY',
            subheading: 'WE’RE READY TO HELP',
            cardHeading: 'WHY CUSTOMERS KEEP COMING BACK',
            cardBody: '<p>We don’t see ourselves as a one-time service. Our goal is to earn your trust and become the long-term solution for your exterior cleaning needs—whether that’s a one-time home refresh or recurring commercial upkeep. We’re building relationships, not just sending invoices.</p><h3>LET’S GET TO WORK</h3><p>If you’re searching for reliable, professional, and honest pressure washing in Tupelo or the surrounding area, you’ve found the right team. Whether it’s your home, driveway, roof, or storefront—we’re ready to make it look its best.</p>',
          },
        },
      ],
    },

    residential: {
      path: '/residential',
      title: 'Residential Services',
      seo: seo('residential'),
      chrome: { header: 'default', footer: 'default' },
      sections: [
        {
          id: 'residential-hero',
          type: 'hero',
          hidden: false,
          data: {
            variant: 'page',
            background: img('/site-assets/heroes/residential-house-washing.jpg', 'Soft washing the siding of a brick home'),
            heading: 'RESIDENTIAL SERVICES',
            subheading: 'Make Your Home Look New Again — Without the Hassle',
            button: CONTACT,
            minHeight: 396,
            contentTop: 124,
            backgroundFit: 'cover',
          },
        },
        {
          id: 'residential-intro',
          type: 'textMedia',
          hidden: false,
          data: {
            heading: 'HOUSE WASHING SERVICES IN TUPELO, OXFORD & NORTHEAST MISSISSIPPI',
            headingCase: 'upper',
            bodyFont: 'lato',
            bodySize: 'lg',
            textWidth: 632,
            mediaPosition: 'right',
            textCard: 'none',
            tone: 'white',
            body: '<p>Your home is one of your biggest investments—and over time, dirt, mold, algae, and grime start to build up on your siding, roof, driveway, and more. That buildup doesn’t just hurt your curb appeal—it can cause long-term damage if left untreated.</p><p></p><p>Professional pressure washing is the easiest, most affordable way to protect your property and restore its original beauty. At Garrett-Webb Solutions, we use safe, effective methods to clean your home from top to bottom—without damaging delicate surfaces or landscaping.</p><p></p><p>✅ Extend the life of your siding, roof, and walkways</p><p>✅ Instantly boost your home’s curb appeal</p><p>✅ Increase your property value</p><p>✅ Protect your family from mold, mildew, and allergens</p><p>✅ Save time and money on future repairs</p><p></p><p>If it’s been a while since your last exterior clean—or if you’ve never had one—you’ll be amazed at the results.</p>',
            media: {
              kind: 'slider',
              images: slides([
                '67e1d1510fc7945f30d7b858', '67e02ff41870f42564372953', '67dcb46be4e645647a862638', '67e1d1510fc794322ad7b857', '67e324bc1870f4e5213cf744',
                '67e1d1511870f47bf03a026a', '67e1d151f31f8f8162a85027', '67e324bcbc742276e41ade0d', '67e1d151fa737745f85c92e7',
              ]),
            },
          },
        },
        {
          id: 'residential-what-we-clean',
          type: 'featureColumns',
          hidden: false,
          data: {
            heading: 'WHAT WE CLEAN',
            tone: 'navy',
            size: 'lg',
            items: [
              { icon: img('/site-assets/icons/residential-house-washing.png', ''), title: 'House Washing', text: 'Remove years of grime, mildew, and buildup from your siding.' },
              { icon: img('/site-assets/icons/residential-driveways-walkways.png', ''), title: 'Driveways & Walkways', text: 'Blast away dirt, oil, and stains for a clean entrance.' },
              { icon: img('/site-assets/icons/residential-roofs.png', ''), title: 'Roofs', text: 'Restore your roof’s curb appeal and prevent long-term damage.' },
              { icon: img('/site-assets/icons/residential-patios-decks.png', ''), title: 'Patios & Decks', text: 'Refresh your outdoor spaces for relaxing or entertaining.' },
              { icon: img('/site-assets/icons/residential-fences.png', ''), title: 'Fences', text: 'Clean, restore, and protect wood or vinyl fences.' },
              { icon: img('/site-assets/icons/residential-gutters.png', ''), title: 'Gutters', text: 'Unclog and clean for better drainage and protection.' },
            ],
          },
        },
        {
          id: 'residential-why-matters',
          type: 'textMedia',
          hidden: false,
          data: {
            heading: 'Why Residential Pressure Washing Matters',
            headingCase: 'normal',
            bodyFont: 'lato',
            bodySize: 'md',
            textWidth: 725,
            mediaPosition: 'right',
            textCard: 'none',
            tone: 'white',
            body: '<p>Your home is constantly exposed to the elements—rain, sun, pollen, mold, and everyday dirt don’t just make your property look dull, they slowly break it down over time. Left untreated, that grime can lead to staining, wood rot, roof decay, and even health issues caused by mold and mildew.</p><p></p><p>That’s where professional pressure washing makes all the difference.</p><p></p><p>At Garrett-Webb Solutions, we don’t just spray and pray. We use professional-grade equipment, the right pressure for each surface, and proven cleaning solutions to restore your home safely and effectively. Whether it’s your siding, roof, driveway, or deck—we’ll bring it back to life without causing damage.</p><p></p><p><strong>Regular pressure washing protects your investment, boosts your curb appeal, and saves you money</strong> in the long run by avoiding costly repairs. It’s one of the simplest ways to maintain your home—and it delivers instant, satisfying results every time.</p>',
            media: { kind: 'testimonials', testimonialIds: ['rob-caldwell'] },
          },
        },
        {
          id: 'residential-trust',
          type: 'textMedia',
          hidden: false,
          data: {
            heading: 'Why Homeowners Trust Garrett-Webb Solutions',
            headingCase: 'normal',
            bodyFont: 'lato',
            bodySize: 'md',
            textWidth: 629,
            mediaPosition: 'left',
            textCard: 'navy',
            tone: 'tint',
            body: '<p>In a world full of cut corners and missed appointments, Garrett-Webb Solutions has built a reputation the old-fashioned way—by doing what we say we’ll do, every single time.</p><p></p><p>Homeowners across Tupelo, Oxford, and Northeast Mississippi trust us because:</p><p></p><p>⏱️ We show up when we say we will – No ghosting. No reschedules. Just reliable service you can count on.</p><p>🧤 We treat your home like it’s our own – We protect landscaping, move items with care, and clean up after ourselves.</p><p>🌎 No harsh chemicals, no damage – Our equipment is dialed in to clean thoroughly without harming your home’s surfaces.</p><p>📍 We’re local—and our results speak for themselves – We live here, work here, and take pride in making our community look its best.</p><p></p><p>We’re not in this for a quick buck. We’re here to earn your trust, your business, and your next referral. That’s why more homeowners are making Garrett-Webb Solutions their go-to for exterior cleaning.</p>',
            media: {
              kind: 'mosaic',
              images: [
                '67e5d6b12790d668b87ec311', '67e5d6b182c9d86897c05feb', '67e5d6b1aebc1aff06b9228e', '67e1d151fa737779a35c92e9', '67e5d6b16c46cc2dd79e7503',
                '67e1d151afbf867e5b0b8d87', '67e5d6b182c9d8f55bc05fea', '67e1d1517c85540e38d1a763', '67e1d1517c85546569d1a765',
              ].map((id, i) => ({ ...byMedia(id, `Before and after residential pressure washing photo ${i + 1}`), caption: 'Garrett-Webb Solutins' })),
            },
          },
        },
        {
          id: 'residential-reviews',
          type: 'testimonials',
          hidden: false,
          data: {
            heading: 'Real Reviews from Local Homeowners',
            subheading: 'Don’t just take our word for it—see what your neighbors are saying.',
            testimonialIds: ['ronald-oswalt', 'jermaine-becky-jones', 'diane-thomas'],
            layout: 'row',
            tone: 'white',
            button: { label: 'See All Google Reviews →', href: GOOGLE_REVIEWS_URL },
          },
        },
        {
          id: 'residential-process',
          type: 'imageCards',
          hidden: false,
          data: { heading: 'OUR SIMPLE 3 STEP PROCESS', headingStyle: 'title', showDivider: false, tone: 'tint', items: PROCESS_STEPS },
        },
        {
          id: 'residential-quote',
          type: 'quoteForm',
          hidden: false,
          data: {
            formKey: 'quick_quote',
            layout: 'textCard',
            headingStyle: 'title',
            heading: 'Get a Free Quote',
            cardHeading: 'Ready for a Refresh? Let’s Talk.',
            cardTone: 'dark',
            cardBody: '<p>We’ve helped hundreds of homeowners restore their curb appeal with fast, affordable, and professional service. Whether your driveway needs a deep clean or your entire home needs a fresh look, we’re here to make it effortless.</p><p></p><p>You’re just one step away from a cleaner, brighter home—let’s get it scheduled.</p><p></p><p>Fill out the form and a member of our team will reach out ASAP to confirm your details and answer any questions. No spam. No pressure. Just clean results.</p>',
          },
        },
      ],
    },

    commercial: {
      path: '/commercial-services',
      title: 'Commercial Services',
      seo: seo('commercial'),
      chrome: { header: 'default', footer: 'default' },
      sections: [
        {
          id: 'commercial-hero',
          type: 'hero',
          hidden: false,
          data: {
            variant: 'page',
            background: img('/site-assets/heroes/commercial-ace-hardware-storefront.jpg', 'Tupelo Hardware Co. storefront'),
            heading: 'COMMERCIAL SERVICES',
            subheading: 'First impressions matter. Keep your property clean, professional, and customer-ready.',
            button: CONTACT,
            minHeight: 433,
            contentTop: 124,
            backgroundFit: 'cover',
          },
        },
        {
          id: 'commercial-why-clean',
          type: 'textMedia',
          hidden: false,
          data: {
            heading: 'WHY CLEAN BUSINESSES WIN',
            headingCase: 'upper',
            bodyFont: 'lato',
            bodySize: 'sm',
            textWidth: 723,
            mediaPosition: 'right',
            textCard: 'tint',
            tone: 'white',
            body: '<p>When a customer pulls into your parking lot or walks up to your storefront, the first thing they notice is the condition of your property. Clean sidewalks, stain-free walls, and grime-free entryways send a powerful message: <strong>this business is professional, trustworthy, and detail-oriented</strong>.</p><p></p><p>That’s why smart business owners invest in regular <strong>commercial pressure washing</strong>—because it pays off. Whether you operate a retail shop, office building, warehouse, or restaurant, maintaining a clean exterior improves your brand image and creates a better experience for everyone who steps on site.</p><p></p><p>✨ <strong>Boost Customer Confidence</strong></p><p>A clean building and parking lot signal to customers that you care. That’s not just good for reputation—it’s good for business.</p><p></p><p>👷‍♂️ <strong>Reduce Liability &amp; Hazards</strong></p><p>Slippery sidewalks, oil-stained driveways, and dirty loading docks can lead to injuries. Regular sidewalk pressure washing and surface cleaning lowers risk and keeps your property safe.</p><p></p><p>💼 <strong>Improve Employee Morale</strong></p><p>Nobody wants to work in a dirty environment. A clean, fresh workspace leads to higher satisfaction and better performance from your team.</p><p></p><p>Whether it’s exterior building cleaning, dumpster pad washing, or fleet cleaning, Garrett-Webb Solutions helps businesses in Tupelo, Oxford, and across Northeast Mississippi make the right impression—every single day.</p>',
            media: {
              kind: 'slider',
              images: slides(['67e324bc1870f4e5213cf744', '67e1d151fa7377202c5c92e8', '67e1d1517c10206966d477e4', '67e5d6b12790d668b87ec311', '67e1d15192717f7abcd41d8f', '67e03152fa73774cda59a739', '67e324bce143f1dc9d8d3478']),
              button: { label: 'SEE OUR WORK', href: '/gallery' },
            },
          },
        },
        {
          id: 'commercial-what-we-clean',
          type: 'featureColumns',
          hidden: false,
          data: {
            heading: 'WHAT WE CLEAN FOR BUSINESSES',
            subheading: 'From parking lots to equipment, we help local businesses stay sharp, safe, and professional.',
            tone: 'navy',
            size: 'lg',
            items: [
              { icon: img('/site-assets/icons/commercial-storefronts.png', ''), title: 'Storefronts & Entrances', text: 'Make a great first impression with a spotless storefront.' },
              { icon: img('/site-assets/icons/commercial-parking-lots.png', ''), title: 'Parking Lots & Sidewalks', text: 'Remove stains, gum, and buildup from high-traffic areas.' },
              { icon: img('/site-assets/icons/commercial-universities-schools.png', ''), title: 'Universities & School Districts', text: 'Keep a clean, welcoming, and safe campus for student and staff.' },
              { icon: img('/site-assets/icons/commercial-office-buildings.png', ''), title: 'Office Buildings', text: 'Refresh entryways, walkways, and exterior building surfaces.' },
              { icon: img('/site-assets/icons/commercial-dumpsters-grease.png', ''), title: 'Dumpsters & Grease', text: 'Eliminate odor, stains, and buildup in back-of-house areas.' },
              { icon: img('/site-assets/icons/commercial-fleets-equipment.png', ''), title: 'Fleets & Equipment', text: 'Keep your vehicles and equipment clean, safe, and ready.' },
            ],
          },
        },
        {
          id: 'commercial-why-us',
          type: 'textMedia',
          hidden: false,
          data: {
            heading: 'Why Businesses Choose Garrett-Webb Solutions',
            headingCase: 'normal',
            bodyFont: 'lato',
            bodySize: 'md',
            textWidth: 758,
            mediaPosition: 'right',
            textCard: 'tint',
            tone: 'white',
            body: '<p>When it comes to commercial pressure washing in <strong>Tupelo, Oxford, and Northeast Mississippi</strong>, business owners trust Garrett-Webb Solutions because we understand what matters most: <strong>dependability</strong>, <strong>professionalism</strong>, <strong>and results</strong>.</p><p></p><p>You’ve got a business to run—our job is to make your life easier. We deliver powerful, consistent cleaning services without getting in the way of your operations.</p><p></p><p>Here’s why companies choose to work with us:</p><p></p><p>📅 <strong>Flexible Scheduling</strong></p><p>We work around your business hours—evenings, weekends, or early mornings—to keep your schedule running smoothly.</p><p>🚫 <strong>No Disruption to Operations</strong></p><p>We’re in and out with minimal noise and zero mess left behind.</p><p>💪 <strong>Industrial-Grade Equipment</strong></p><p>Our commercial-grade tools and techniques remove even the toughest stains—fast, safely, and effectively.</p><p>✅ <strong>Insured &amp; Professionally Trained</strong></p><p>You get peace of mind knowing every job is covered and done right by trained professionals.</p><p>🔁 <strong>Recurring Service Options</strong></p><p>Want to “set it and forget it”? Ask about ongoing maintenance plans to keep your property spotless year-round.</p><p></p><p>From storefronts to warehouses, restaurants to office parks—Garrett-Webb Solutions delivers the clean your business deserves, with the professionalism you expect.</p>',
            media: { kind: 'testimonials', testimonialIds: ['david-bibeau', 'foster-golden'], image: img('/site-assets/commercial/church-campus.webp', 'Brick church campus cleaned by Garrett-Webb Solutions') },
          },
        },
        {
          id: 'commercial-clients',
          type: 'logoStrip',
          hidden: false,
          data: {
            heading: 'Trusted by Local Businesses In Oxford, Tupelo, and Surrounding Areas',
            logos: [
              img('/site-assets/clients/tupelo-public-school-district.png', 'Tupelo Public School District'),
              img('/site-assets/clients/ace-hardware.png', 'Ace Hardware'),
              img('/site-assets/clients/delta-gamma.png', 'Delta Gamma'),
            ],
          },
        },
        {
          id: 'commercial-process',
          type: 'imageCards',
          hidden: false,
          data: {
            heading: 'Our Simple 3-Step Process',
            subheading: 'We keep things easy, efficient, and stress-free—from the first click to the final rinse.',
            headingStyle: 'title',
            showDivider: false,
            tone: 'white',
            items: PROCESS_STEPS,
          },
        },
        {
          id: 'commercial-quote',
          type: 'quoteForm',
          hidden: false,
          data: {
            formKey: 'quick_quote',
            layout: 'textCard',
            headingStyle: 'title',
            cardHeading: 'Let’s Talk Business — Get a Free Quote',
            cardBody: '<p>Tell us what you need. We’ll handle the rest.</p><p></p><p>Whether it’s a one-time clean or a long-term commercial partnership, we’re here to make your business shine — literally. We serve Tupelo, Oxford, and surrounding areas with <strong>fast response times, flexible scheduling, and professional results</strong> that speak for themselves.</p><p></p><p>✅ Licensed &amp; insured</p><p>✅ Commercial-grade equipment</p><p>✅ Trusted by brands you know</p><p></p><p>Fill out the form and we’ll be in touch ASAP to get you a free, no-obligation quote.</p>',
          },
        },
      ],
    },

    gallery: {
      path: '/gallery',
      title: 'Our Work',
      seo: seo('gallery'),
      chrome: { header: 'default', footer: 'default' },
      sections: [
        { id: 'gallery-hero', type: 'hero', hidden: false, data: { variant: 'page', background: img('/site-assets/heroes/roof-washing-lift.jpg', 'Roof washing from a scissor lift'), heading: 'OUR WORK', minHeight: 306, contentTop: 124, backgroundFit: 'cover' } },
        {
          id: 'gallery-intro',
          type: 'richText',
          hidden: false,
          data: {
            heading: 'Pressure Washing Projects in Tupelo & Northeast Mississippi',
            align: 'center',
            style: 'intro',
            body: '<p>Explore recent jobs completed by Garrett-Webb Solutions, proudly serving Tupelo, Saltillo, Oxford, and the surrounding Northeast Mississippi area. Whether it\'s residential driveways or large-scale commercial lots, our work speaks for itself.</p>',
          },
        },
        { id: 'gallery-grid', type: 'galleryGrid', hidden: false, data: { itemIds: [], columns: 4 } },
      ],
    },

    contact: {
      path: '/contact-us',
      title: 'Contact Us',
      seo: seo('contact'),
      chrome: { header: 'overlay', footer: 'default' },
      sections: [
        {
          id: 'contact-quote',
          type: 'contactQuote',
          hidden: false,
          data: {
            background: img('/site-assets/heroes/contact-us-background.jpg', ''),
            heading: '📢 Get a Fast & Free Quote Today!',
            subheading: '<p>Top-Rated Pressure Washing in <strong>Northeast Mississippi</strong></p>',
            checklist: [
              '✔️ No Waiting, No Hassle – Get an Instant Quote Today',
              '✔️ Honest Pricing – No hidden fees, no surprises',
              '✔️ 5-Star Rated Service in Tupelo (Check Our Google Reviews!)',
              '✔️ Guaranteed Results – If you’re not satisfied, we’ll make it right.',
            ],
            formKey: 'free_quote',
          },
        },
        { id: 'contact-secondary-footer', type: 'secondaryFooter', hidden: false, data: {} },
      ],
    },

    serviceArea: {
      path: '/service-area',
      title: 'Our Service Area',
      seo: seo('serviceArea', { title: 'Our Service Area | Garrett-Webb Solutions' }),
      chrome: { header: 'default', footer: 'default' },
      sections: [
        { id: 'service-area-hero', type: 'hero', hidden: false, data: { variant: 'page', background: img('/site-assets/heroes/service-area-truck-trailer.jpg', 'Garrett-Webb Solutions truck and wash trailer'), heading: 'OUR SERVICE AREA', minHeight: 306, contentTop: 124, backgroundFit: 'cover' } },
        {
          id: 'service-area-intro',
          type: 'introAreaCard',
          hidden: false,
          data: {
            textSize: 'md',
            blocks: [
              {
                heading: 'Reliable Pressure Washing in Northeast Mississippi',
                body: '<p>When it comes to pressure washing, Garrett-Webb Solutions is the trusted name across Northeast Mississippi. Whether you’re a homeowner in Saltillo needing a driveway cleaned or a business owner in Oxford looking to maintain a professional storefront, we bring the same commitment to quality, punctuality, and results that speak for themselves.</p><p>We specialize in:</p><ul class="check-list"><li>Commercial and residential pressure washing</li><li>Concrete, roof, siding, and fence cleaning</li><li>Safe soft washing for delicate surfaces</li><li>Ongoing property maintenance plans</li></ul><p>From storefronts to sidewalks, we help properties look their best—and stay that way.</p>',
              },
              {
                heading: 'Why Property Owners Trust Us Across the Region',
                body: '<p>With over 8 years of experience serving cities like Tupelo, Oxford, Pontotoc, and New Albany, we understand the cleaning challenges Mississippi weather brings—humidity, algae growth, and dirt buildup. That’s why we use:</p><ul class="check-list"><li>Modern pressure washing equipment for deep, efficient cleaning</li><li>Eco-friendly, surface-safe solutions to protect your property</li><li>A punctual, no-nonsense approach that respects your time</li></ul><p>We’re proud to be the #1 rated pressure washing company in Tupelo, with 5-star reviews from both residential and commercial clients.</p>',
              },
            ],
            card: {
              mapEmbedUrl: MAP_EMBED,
              mapHeight: 410,
              heading: 'Proudly Serving Customers in Tupelo, Oxford & Surrounding Areas',
              text: 'Garrett Webb Solutions is proud to serve Tupelo, Mississippi and other surrounding areas.',
              areaIds: AREA_IDS,
            },
          },
        },
        { id: 'service-area-tiles', type: 'areaTiles', hidden: false, data: { areaIds: ['tupelo', 'oxford', 'saltillo', 'pontotoc', 'amory', 'fulton', 'new-albany', 'baldwyn'] } },
        {
          id: 'service-area-why-us',
          type: 'featureColumns',
          hidden: false,
          data: { heading: 'Why Garrett-Webb Solutions is Mississippi\'s #1 Choice for Pressure Washing', tone: 'white', size: 'sm', items: WHY_US_ITEMS },
        },
      ],
    },

    articles: {
      path: '/articles',
      title: 'Articles',
      seo: seo('articles'),
      chrome: { header: 'default', footer: 'default' },
      sections: [
        { id: 'articles-hero', type: 'hero', hidden: false, data: { variant: 'page', background: img('/site-assets/heroes/roof-washing-lift.jpg', 'Roof washing from a scissor lift'), heading: 'ARTICLES', minHeight: 306, contentTop: 124, backgroundFit: 'cover' } },
        { id: 'articles-list', type: 'postGrid', hidden: false, data: { limit: 6, moreLink: { label: 'More stories', href: '/blog' } } },
      ],
    },
  },
  collections: { services, serviceAreas, testimonials, gallery, posts, categories, authors },
  blog: {
    indexPath: '/blog',
    heading: 'GWS BLOG',
    pageSize: 4,
    seo: seo('blog'),
    tagSeo: { title: 'Pressure Washing Tips & Property Maintenance | Garrett-Webb Solutions', description: BLOG_SEO.description, keywords: BLOG_SEO.keywords, noindex: false },
    readMoreLabel: 'Read More',
    backLabel: 'Back to Blog',
  },
  forms: seedForms,
  seo: {
    siteName: 'Garrett-Webb Solutions',
    defaultOgImage: OG_DEFAULT,
    robots: { indexingEnabled: true, extraDisallow: [] },
    sitemapEnabled: true,
  },
};

/** The validated seed (throws at import time if the bundled seed is invalid). */
export const seedContent: SiteContent = parseContent(rawSeed);
