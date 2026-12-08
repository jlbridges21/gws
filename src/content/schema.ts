import { z } from 'zod';
import { MODERN_SECTION_SCHEMAS } from './modern';

/**
 * Website content contract (schema version 1).
 *
 * The whole public website is rendered from one `SiteContent` JSON document stored in
 * `website_versions.content`. Components never contain editable copy; they receive slices
 * of this document as props. The CMS edits this document guided by `registry.ts`.
 *
 * Conventions
 *  - Every section has a stable `id` (e.g. 'home-hero'), a `type` (discriminant) and `hidden`.
 *  - Rich text (`RichText`) is a LIMITED HTML subset (p, br, strong, b, em, i, u, a, ul, ol, li,
 *    h2–h4, hr, blockquote, img in posts) and is always sanitized at render time.
 *  - Images are `{ src, alt, width?, height?, mediaId? }`; links are `{ label, href }`.
 *  - Collections are referenced by stable item ids.
 */

export const CONTENT_SCHEMA_VERSION = 1;

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------
export const ImageSchema = z.object({
  src: z.string().min(1),
  alt: z.string().default(''),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  mediaId: z.string().optional(),
});
export type ImageRef = z.infer<typeof ImageSchema>;

export const LinkSchema = z.object({
  label: z.string(),
  href: z.string(),
});
export type LinkRef = z.infer<typeof LinkSchema>;

export const RichTextSchema = z.string();
export type RichText = z.infer<typeof RichTextSchema>;

const sectionBase = {
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, numbers and dashes'),
  hidden: z.boolean().default(false),
};

export const ToneSchema = z.enum(['white', 'tint', 'navy', 'charcoal']);
export type Tone = z.infer<typeof ToneSchema>;

// ---------------------------------------------------------------------------
// Sections (discriminated union on `type`)
// ---------------------------------------------------------------------------
export const HeroSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('hero'),
  data: z.object({
    /** 'home' = large headline + subheading + button + review badge; 'page' = uppercase page title. */
    variant: z.enum(['home', 'page']).default('page'),
    background: ImageSchema,
    heading: z.string(),
    subheading: z.string().optional(),
    button: LinkSchema.optional(),
    badge: z.object({ image: ImageSchema, label: z.string(), href: z.string() }).optional(),
    /** Desktop height in px (the original pages use different hero heights). */
    minHeight: z.number().int().min(150).max(1200).optional(),
    /** Desktop distance (px) from the top of the banner to the accent line above the heading. */
    contentTop: z.number().int().min(0).max(600).optional(),
    /** 'cover' fills the box; 'width' scales the photo to the full width (home page). */
    backgroundFit: z.enum(['cover', 'width']).default('cover'),
  }),
});

export const IntroAreaCardSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('introAreaCard'),
  data: z.object({
    blocks: z.array(z.object({ heading: z.string(), body: RichTextSchema })).min(1),
    textSize: z.enum(['lg', 'md']).default('lg'),
    card: z.object({
      mapEmbedUrl: z.string().optional(),
      mapHeight: z.number().int().min(150).max(800).optional(),
      heading: z.string(),
      text: z.string(),
      /** Service area ids listed as "- City" links. */
      areaIds: z.array(z.string()),
      button: LinkSchema.optional(),
    }),
  }),
});

export const ImageCardsSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('imageCards'),
  data: z.object({
    heading: z.string(),
    subheading: z.string().optional(),
    headingStyle: z.enum(['display', 'title']).default('title'),
    showDivider: z.boolean().default(false),
    tone: ToneSchema.default('white'),
    items: z.array(ImageSchema.extend({ href: z.string().optional() })),
    button: LinkSchema.optional(),
  }),
});

export const FeatureIconNameSchema = z.enum(['hand-sparkles', 'map-marker', 'globe', 'truck-fast']);
export const FeatureColumnsSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('featureColumns'),
  data: z.object({
    heading: z.string(),
    subheading: z.string().optional(),
    tone: ToneSchema.default('white'),
    /** 'sm' = compact (icon glyph, 20px titles); 'md' = 24px titles; 'lg' = 100px image icons, 30px titles. */
    size: z.enum(['sm', 'md', 'lg']).default('sm'),
    items: z.array(
      z.object({
        icon: ImageSchema.optional(),
        iconName: FeatureIconNameSchema.optional(),
        title: z.string(),
        text: z.string(),
      }),
    ),
  }),
});

export const TextMediaSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('slider'), images: z.array(ImageSchema).min(1), button: LinkSchema.optional() }),
  z.object({ kind: z.literal('testimonials'), testimonialIds: z.array(z.string()), image: ImageSchema.optional() }),
  z.object({ kind: z.literal('mosaic'), images: z.array(ImageSchema.extend({ caption: z.string().optional() })).min(1) }),
]);
export const TextMediaSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('textMedia'),
  data: z.object({
    heading: z.string(),
    body: RichTextSchema,
    headingCase: z.enum(['upper', 'normal']).default('normal'),
    bodyFont: z.enum(['lato', 'montserrat']).default('lato'),
    /** sm = 18px, md = 20px, lg = 22px body copy. */
    bodySize: z.enum(['sm', 'md', 'lg']).default('md'),
    mediaPosition: z.enum(['left', 'right']).default('right'),
    /** Desktop width of the text column in px (of 1170). */
    textWidth: z.number().int().min(300).max(900).optional(),
    textCard: z.enum(['none', 'tint', 'navy']).default('none'),
    tone: ToneSchema.default('white'),
    media: TextMediaSchema,
  }),
});

export const RichTextSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('richText'),
  data: z.object({
    heading: z.string(),
    body: RichTextSchema,
    align: z.enum(['left', 'center']).default('left'),
    style: z.enum(['article', 'intro']).default('article'),
  }),
});

export const TeamSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('team'),
  data: z.object({
    heading: z.string(),
    members: z.array(z.object({ id: z.string(), name: z.string(), photo: ImageSchema, bio: RichTextSchema })),
    closing: z.string().optional(),
  }),
});

export const TestimonialsSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('testimonials'),
  data: z.object({
    heading: z.string(),
    subheading: z.string().optional(),
    /** e.g. "5.0 Star\nReview Average!" shown to the right of the heading. */
    ratingText: z.string().optional(),
    testimonialIds: z.array(z.string()),
    layout: z.enum(['masonry', 'row']).default('row'),
    tone: ToneSchema.default('white'),
    button: LinkSchema.optional(),
  }),
});

export const ProjectsShowcaseSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('projectsShowcase'),
  data: z.object({
    heading: z.string(),
    subheading: z.string().optional(),
    images: z.array(ImageSchema).min(1),
    testimonialId: z.string().optional(),
    button: LinkSchema.optional(),
  }),
});

export const LogoStripSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('logoStrip'),
  data: z.object({ heading: z.string(), logos: z.array(ImageSchema) }),
});

export const QuoteFormSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('quoteForm'),
  data: z.object({
    formKey: z.string(),
    /** 'formCard' = heading + form inside a tinted card, image on the right (home).
     *  'textCard' = tinted text card on the left, form (with optional heading) on the right. */
    layout: z.enum(['formCard', 'textCard']).default('textCard'),
    heading: z.string().optional(),
    subheading: z.string().optional(),
    cardHeading: z.string().optional(),
    cardBody: RichTextSchema.optional(),
    image: ImageSchema.optional(),
    headingStyle: z.enum(['display', 'title']).default('title'),
    /** Body copy colour inside the text card: navy (default) or near-black. */
    cardTone: z.enum(['navy', 'dark']).default('navy'),
  }),
});

export const ContactQuoteSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('contactQuote'),
  data: z.object({
    background: ImageSchema,
    heading: z.string(),
    subheading: RichTextSchema,
    checklist: z.array(z.string()),
    formKey: z.string(),
  }),
});

export const GalleryGridSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('galleryGrid'),
  data: z.object({
    /** Gallery item ids in display order; empty = every gallery item. */
    itemIds: z.array(z.string()).default([]),
    columns: z.number().int().min(1).max(6).default(4),
  }),
});

export const AreaTilesSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('areaTiles'),
  data: z.object({ areaIds: z.array(z.string()) }),
});

export const PostGridSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('postGrid'),
  data: z.object({ limit: z.number().int().min(1).max(24).default(6), moreLink: LinkSchema.optional() }),
});

export const SecondaryFooterSectionSchema = z.object({
  ...sectionBase,
  type: z.literal('secondaryFooter'),
  data: z.object({}).default({}),
});

export const SectionSchema = z.discriminatedUnion('type', [
  HeroSectionSchema,
  IntroAreaCardSectionSchema,
  ImageCardsSectionSchema,
  FeatureColumnsSectionSchema,
  TextMediaSectionSchema,
  RichTextSectionSchema,
  TeamSectionSchema,
  TestimonialsSectionSchema,
  ProjectsShowcaseSectionSchema,
  LogoStripSectionSchema,
  QuoteFormSectionSchema,
  ContactQuoteSectionSchema,
  GalleryGridSectionSchema,
  AreaTilesSectionSchema,
  PostGridSectionSchema,
  SecondaryFooterSectionSchema,
  ...MODERN_SECTION_SCHEMAS,
]);
export type Section = z.infer<typeof SectionSchema>;
export type SectionType = Section['type'];
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
export const SeoSchema = z.object({
  title: z.string(),
  description: z.string().default(''),
  ogImage: ImageSchema.optional(),
  canonical: z.string().optional(),
  noindex: z.boolean().default(false),
  keywords: z.string().optional(),
});
export type Seo = z.infer<typeof SeoSchema>;

export const ChromeSchema = z.object({
  /** default = standard header; overlay = header floats over the first section; blog = legacy blog header. */
  header: z.enum(['default', 'overlay', 'blog', 'none']).default('default'),
  footer: z.enum(['default', 'none']).default('default'),
  /** Show the full-width phone button under the header on phones (the original home page only). */
  mobilePhoneBar: z.boolean().default(false),
});
export type Chrome = z.infer<typeof ChromeSchema>;

/** Pages every version has. */
export const CORE_PAGE_KEYS = ['home', 'about', 'residential', 'commercial', 'gallery', 'contact', 'serviceArea', 'articles'] as const;
/** Optional dedicated service pages (website 2.0). A version only has the ones it defines. */
export const SERVICE_PAGE_KEYS = ['houseWashing', 'roofCleaning', 'concreteCleaning', 'deckFenceCleaning', 'gutterCleaning', 'fleetWashing', 'parkingLotCleaning'] as const;
export const PAGE_KEYS = [...CORE_PAGE_KEYS, ...SERVICE_PAGE_KEYS] as const;
export const PageKeySchema = z.enum(PAGE_KEYS);
export type PageKey = z.infer<typeof PageKeySchema>;

export const PageSchema = z.object({
  path: z.string().regex(/^\/[a-z0-9\-/]*$/),
  title: z.string(),
  seo: SeoSchema,
  chrome: ChromeSchema.default({ header: 'default', footer: 'default', mobilePhoneBar: false }),
  sections: z.array(SectionSchema),
});
export type Page = z.infer<typeof PageSchema>;

// ---------------------------------------------------------------------------
// Business, navigation
// ---------------------------------------------------------------------------
export const BusinessSchema = z.object({
  name: z.string().min(1),
  legalName: z.string().min(1),
  phone: z.string().min(7),
  email: z.string().optional(),
  publicAddress: z.string().optional(),
  hours: z.string().optional(),
  serviceAreaSummary: z.string().optional(),
  socials: z.object({
    facebook: z.string().optional(),
    instagram: z.string().optional(),
    google: z.string().optional(),
    youtube: z.string().optional(),
    tiktok: z.string().optional(),
  }),
  logo: ImageSchema,
});
export type Business = z.infer<typeof BusinessSchema>;

export const NavItemSchema = z.object({
  label: z.string(),
  href: z.string(),
  children: z.array(LinkSchema).default([]),
});
export type NavItem = z.infer<typeof NavItemSchema>;

export const NavigationSchema = z.object({
  header: z.object({
    items: z.array(NavItemSchema),
    phoneButton: LinkSchema,
    quoteButton: LinkSchema,
  }),
  /** The legacy header still used by the GoHighLevel blog listing pages (/blog, tags, categories). */
  blogHeader: z.object({
    items: z.array(LinkSchema),
    phoneButton: LinkSchema,
    ctaButton: LinkSchema,
  }),
  footer: z.object({
    servicesHeading: z.string(),
    /** Service ids shown (as plain text) in two columns. */
    serviceIds: z.array(z.string()),
    extraLinks: z.array(LinkSchema),
    areaHeading: LinkSchema,
    areaLinks: z.array(LinkSchema),
    bookButton: LinkSchema,
    followHeading: z.string(),
    copyright: z.string(),
  }),
});
export type Navigation = z.infer<typeof NavigationSchema>;

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------
export const ServiceSchema = z.object({
  id: z.string(),
  name: z.string(),
  summary: z.string().optional(),
  href: z.string().optional(),
});
export type Service = z.infer<typeof ServiceSchema>;

export const ServiceAreaBlockSchema = z.object({
  id: z.string(),
  variant: z.enum(['plain', 'tint', 'outlined']).default('plain'),
  html: RichTextSchema,
  cta: LinkSchema.optional(),
  noteHtml: RichTextSchema.optional(),
});
export const ServiceAreaSchema = z.object({
  id: z.string(),
  /** URL slug: page lives at /pressure-washing-<slug>-ms */
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  state: z.string().default('MS'),
  seo: SeoSchema,
  hero: z.object({ background: ImageSchema, heading: z.string(), minHeight: z.number().int().optional(), contentTop: z.number().int().optional() }),
  intro: z.object({ html: RichTextSchema, image: ImageSchema.optional(), imageStyle: z.enum(['plain', 'rounded']).default('plain') }),
  blocks: z.array(ServiceAreaBlockSchema),
  /** 'stack' = panels separated by 30px; 'grid' = 20px gaps with slightly rounder panels. */
  layout: z.enum(['stack', 'grid']).default('stack'),
  tileImage: ImageSchema.optional(),
  published: z.boolean().default(true),
});
export type ServiceArea = z.infer<typeof ServiceAreaSchema>;

export const TestimonialSchema = z.object({
  id: z.string(),
  author: z.string(),
  quote: z.string(),
  rating: z.number().int().min(1).max(5).default(5),
  /** Larger type (used for long featured reviews). */
  large: z.boolean().default(false),
});
export type Testimonial = z.infer<typeof TestimonialSchema>;

export const GalleryItemSchema = z.object({
  id: z.string(),
  image: ImageSchema,
  caption: z.string().optional(),
});
export type GalleryItem = z.infer<typeof GalleryItemSchema>;

export const PostSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  excerpt: z.string(),
  coverImage: ImageSchema,
  /** ISO date (yyyy-mm-dd) */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  readTime: z.string().optional(),
  authorId: z.string(),
  categoryId: z.string(),
  tags: z.array(z.string()),
  body: RichTextSchema,
  seo: SeoSchema,
  published: z.boolean().default(true),
});
export type Post = z.infer<typeof PostSchema>;

export const CategorySchema = z.object({ id: z.string(), slug: z.string(), name: z.string(), seo: SeoSchema });
export type Category = z.infer<typeof CategorySchema>;
export const AuthorSchema = z.object({ id: z.string(), name: z.string(), avatar: ImageSchema.optional(), seo: SeoSchema });
export type Author = z.infer<typeof AuthorSchema>;

/**
 * A service in one city (e.g. "Gutter cleaning in Tupelo, MS" at /gutter-cleaning-tupelo-ms). The template
 * combines the service page (photos, process, included work) with this item's local copy and FAQ.
 */
export const LocalServiceSchema = z.object({
  id: z.string(),
  /** Page lives at /<slug> (e.g. house-washing-tupelo-ms). */
  slug: z.string().regex(/^[a-z0-9-]+$/),
  serviceKey: z.enum(SERVICE_PAGE_KEYS),
  areaId: z.string(),
  published: z.boolean().default(true),
  heading: z.string(),
  subheading: z.string().default(''),
  introHtml: z.string().default(''),
  localHeading: z.string().default(''),
  localHtml: z.string().default(''),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  seo: SeoSchema,
});
export type LocalService = z.infer<typeof LocalServiceSchema>;

export const CollectionsSchema = z.object({
  services: z.array(ServiceSchema),
  serviceAreas: z.array(ServiceAreaSchema),
  testimonials: z.array(TestimonialSchema),
  gallery: z.array(GalleryItemSchema),
  posts: z.array(PostSchema),
  categories: z.array(CategorySchema),
  authors: z.array(AuthorSchema),
  localServices: z.array(LocalServiceSchema).default([]),
});
export type Collections = z.infer<typeof CollectionsSchema>;

// ---------------------------------------------------------------------------
// Blog templates (listing pages generated from the posts collection)
// ---------------------------------------------------------------------------
export const BlogSettingsSchema = z.object({
  indexPath: z.string().default('/blog'),
  heading: z.string(),
  pageSize: z.number().int().min(1).max(24).default(4),
  seo: SeoSchema,
  /** SEO used for every /blog/tag/<tag> page. */
  tagSeo: SeoSchema,
  readMoreLabel: z.string().default('Read More'),
  backLabel: z.string().default('Back to Blog'),
});
export type BlogSettings = z.infer<typeof BlogSettingsSchema>;

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------
export const FORM_FIELD_TYPES = ['text', 'email', 'tel', 'textarea', 'select', 'multiselect', 'checkboxes', 'radio', 'file'] as const;
export const FormFieldSchema = z.object({
  /** Stable id — the submission key. Never derived from the label. */
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  type: z.enum(FORM_FIELD_TYPES),
  label: z.string(),
  placeholder: z.string().optional(),
  help: z.string().optional(),
  required: z.boolean().default(false),
  enabled: z.boolean().default(true),
  options: z.array(z.string()).optional(),
  /** Layout hint: 'half' fields sit side by side on desktop. */
  width: z.enum(['full', 'half']).default('full'),
  maxFiles: z.number().int().min(1).max(10).optional(),
  accept: z.string().optional(),
});
export type FormField = z.infer<typeof FormFieldSchema>;

export const FormDefinitionSchema = z.object({
  formName: z.string(),
  submitLabel: z.string(),
  successMessage: z.string(),
  fields: z.array(FormFieldSchema),
});
export type FormDefinition = z.infer<typeof FormDefinitionSchema>;
export type FormKey = 'quick_quote' | 'free_quote';

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------
export const SiteSeoSchema = z.object({
  siteName: z.string(),
  defaultOgImage: ImageSchema.optional(),
  robots: z.object({ indexingEnabled: z.boolean().default(true), extraDisallow: z.array(z.string()).default([]) }),
  sitemapEnabled: z.boolean().default(true),
});

export const SiteContentSchema = z.object({
  schemaVersion: z.literal(CONTENT_SCHEMA_VERSION),
  /** Visual theme. 'classic' = the original design; 'modern' = website 2.0 (src/components/site/modern). */
  theme: z.enum(['classic', 'modern']).default('classic'),
  business: BusinessSchema,
  navigation: NavigationSchema,
  pages: z.object({
    home: PageSchema,
    about: PageSchema,
    residential: PageSchema,
    commercial: PageSchema,
    gallery: PageSchema,
    contact: PageSchema,
    serviceArea: PageSchema,
    articles: PageSchema,
    houseWashing: PageSchema.optional(),
    roofCleaning: PageSchema.optional(),
    concreteCleaning: PageSchema.optional(),
    deckFenceCleaning: PageSchema.optional(),
    gutterCleaning: PageSchema.optional(),
    fleetWashing: PageSchema.optional(),
    parkingLotCleaning: PageSchema.optional(),
  }),
  collections: CollectionsSchema,
  blog: BlogSettingsSchema,
  forms: z.record(z.string(), FormDefinitionSchema),
  seo: SiteSeoSchema,
});
export type SiteContent = z.infer<typeof SiteContentSchema>;
/** Input shape (fields with defaults may be omitted). */
export type SiteContentInput = z.input<typeof SiteContentSchema>;

// ---------------------------------------------------------------------------
// Migrations & parsing
// ---------------------------------------------------------------------------
type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;
/** MIGRATIONS[n] upgrades a version-n document to version n+1. Add entries when bumping the version. */
const MIGRATIONS: Record<number, Migration> = {};

export class ContentVersionError extends Error {}

/** Upgrade an older document to CONTENT_SCHEMA_VERSION. Unknown future versions are rejected. */
export function migrateContent(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ContentVersionError('Website content must be an object.');
  let doc = { ...(raw as Record<string, unknown>) };
  let version = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 1;
  if (version > CONTENT_SCHEMA_VERSION) {
    throw new ContentVersionError(`Content schema version ${version} is newer than this app supports (${CONTENT_SCHEMA_VERSION}).`);
  }
  while (version < CONTENT_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new ContentVersionError(`No migration from content schema version ${version}.`);
    doc = step(doc);
    version += 1;
    doc.schemaVersion = version;
  }
  if (doc.schemaVersion === undefined) doc.schemaVersion = CONTENT_SCHEMA_VERSION;
  return doc;
}

/** Validate (after migrating) raw JSON into SiteContent. Throws a ZodError on invalid content. */
export function parseContent(raw: unknown): SiteContent {
  return SiteContentSchema.parse(migrateContent(raw));
}

export function safeParseContent(raw: unknown) {
  try {
    return SiteContentSchema.safeParse(migrateContent(raw));
  } catch (e) {
    return { success: false as const, error: e as Error };
  }
}

/** The pages this version actually has, in display order. */
export function pageEntries(content: Pick<SiteContent, 'pages'>): [PageKey, Page][] {
  const out: [PageKey, Page][] = [];
  for (const key of PAGE_KEYS) {
    const page = content.pages[key];
    if (page) out.push([key, page]);
  }
  return out;
}
