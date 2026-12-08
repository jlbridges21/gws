import { z } from 'zod';

/**
 * Section types used by the "modern" theme (website 2.0). They live in the same versioned
 * content document as the classic sections, so drafts, publishing, rollback and the CMS work
 * identically. A version renders with the modern components when `content.theme === 'modern'`.
 */

// Local copies of the primitives (schema.ts imports this file, so we can't import from it).
const Image = z.object({
  src: z.string().min(1),
  alt: z.string().default(''),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  mediaId: z.string().optional(),
});
const Link = z.object({ label: z.string(), href: z.string() });
const base = {
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  hidden: z.boolean().default(false),
};
export const ModernToneSchema = z.enum(['white', 'mist', 'navy']);

/** A before/after photo. Most project photos are two shots side by side ('h') or stacked ('v'). */
export const CompareImageSchema = Image.extend({
  split: z.enum(['h', 'v']).default('h'),
  /** true when the "before" shot is on the left/top. */
  beforeFirst: z.boolean().default(true),
  caption: z.string().optional(),
});
export type CompareImage = z.infer<typeof CompareImageSchema>;

export const MHeroSchema = z.object({
  ...base,
  type: z.literal('mHero'),
  data: z.object({
    variant: z.enum(['home', 'page']).default('page'),
    /** Shorter banner so the next section (e.g. the quote form) starts higher on the page. */
    compact: z.boolean().default(false),
    heading: z.string(),
    subheading: z.string().optional(),
    background: Image,
    primary: Link.optional(),
    secondary: Link.optional(),
    compare: CompareImageSchema.optional(),
    trust: z.array(z.string()).default([]),
  }),
});

export const MServicesSchema = z.object({
  ...base,
  type: z.literal('mServices'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    tone: ModernToneSchema.default('white'),
    items: z.array(z.object({ id: z.string(), title: z.string(), text: z.string(), image: Image, href: z.string().optional(), afterOnly: z.boolean().default(false) })),
    button: Link.optional(),
  }),
});

export const MSplitSchema = z.object({
  ...base,
  type: z.literal('mSplit'),
  data: z.object({
    heading: z.string(),
    body: z.string(),
    image: Image.optional(),
    compare: CompareImageSchema.optional(),
    imageSide: z.enum(['left', 'right']).default('right'),
    bullets: z.array(z.string()).default([]),
    button: Link.optional(),
    tone: ModernToneSchema.default('white'),
  }),
});

export const MProcessSchema = z.object({
  ...base,
  type: z.literal('mProcess'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    steps: z.array(z.object({ title: z.string(), text: z.string() })),
    button: Link.optional(),
    tone: ModernToneSchema.default('navy'),
  }),
});

export const MBeforeAfterSchema = z.object({
  ...base,
  type: z.literal('mBeforeAfter'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    items: z.array(CompareImageSchema),
    button: Link.optional(),
    tone: ModernToneSchema.default('mist'),
  }),
});

export const MReviewsSchema = z.object({
  ...base,
  type: z.literal('mReviews'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    testimonialIds: z.array(z.string()),
    button: Link.optional(),
    tone: ModernToneSchema.default('white'),
  }),
});

export const MAreasSchema = z.object({
  ...base,
  type: z.literal('mAreas'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    areaIds: z.array(z.string()),
    mapEmbedUrl: z.string().optional(),
    /** On a service page: link each city to that service's city page when one exists. */
    serviceKey: z.string().optional(),
    button: Link.optional(),
    tone: ModernToneSchema.default('mist'),
  }),
});

export const MFaqSchema = z.object({
  ...base,
  type: z.literal('mFaq'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    items: z.array(z.object({ q: z.string(), a: z.string() })),
    tone: ModernToneSchema.default('white'),
  }),
});

export const MCtaSchema = z.object({
  ...base,
  type: z.literal('mCta'),
  data: z.object({
    heading: z.string(),
    text: z.string().optional(),
    formKey: z.string().optional(),
    image: Image.optional(),
    points: z.array(z.string()).default([]),
  }),
});

export const MFeaturesSchema = z.object({
  ...base,
  type: z.literal('mFeatures'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    items: z.array(z.object({ title: z.string(), text: z.string(), icon: z.enum(['shield', 'home', 'leaf', 'clock', 'star', 'sparkle', 'truck', 'calendar', 'badge', 'droplet', 'pin']).default('sparkle') })),
    tone: ModernToneSchema.default('white'),
  }),
});

export const MTeamSchema = z.object({
  ...base,
  type: z.literal('mTeam'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    members: z.array(z.object({ name: z.string(), role: z.string(), photo: Image, bio: z.string() })),
    tone: ModernToneSchema.default('white'),
  }),
});

export const MLogosSchema = z.object({
  ...base,
  type: z.literal('mLogos'),
  data: z.object({ heading: z.string(), logos: z.array(Image) }),
});

export const MGallerySchema = z.object({
  ...base,
  type: z.literal('mGallery'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    compares: z.array(CompareImageSchema).default([]),
    /** Gallery collection items shown below the featured comparisons (empty = all). */
    itemIds: z.array(z.string()).default([]),
  }),
});

export const MPostsSchema = z.object({
  ...base,
  type: z.literal('mPosts'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    limit: z.number().int().min(1).max(12).default(3),
    /** Show these articles (by slug) instead of the newest ones. */
    postSlugs: z.array(z.string()).default([]),
    button: Link.optional(),
    tone: ModernToneSchema.default('white'),
  }),
});

export const MTextSchema = z.object({
  ...base,
  type: z.literal('mText'),
  data: z.object({ heading: z.string(), body: z.string(), tone: ModernToneSchema.default('white') }),
});

/** Contact page: the page's H1, the quote form up top, call/text options and what happens next. */
export const MContactSchema = z.object({
  ...base,
  type: z.literal('mContact'),
  data: z.object({
    heading: z.string(),
    intro: z.string().optional(),
    formKey: z.string().default('free_quote'),
    formHeading: z.string().default('Request your free quote'),
    steps: z.array(z.object({ title: z.string(), text: z.string() })).default([]),
    points: z.array(z.string()).default([]),
    background: Image.optional(),
  }),
});

export const MODERN_SECTION_SCHEMAS = [
  MHeroSchema, MServicesSchema, MSplitSchema, MProcessSchema, MBeforeAfterSchema, MReviewsSchema, MAreasSchema,
  MFaqSchema, MCtaSchema, MFeaturesSchema, MTeamSchema, MLogosSchema, MGallerySchema, MPostsSchema, MTextSchema, MContactSchema,
] as const;

export type ModernSection =
  | z.infer<typeof MHeroSchema> | z.infer<typeof MServicesSchema> | z.infer<typeof MSplitSchema> | z.infer<typeof MProcessSchema>
  | z.infer<typeof MBeforeAfterSchema> | z.infer<typeof MReviewsSchema> | z.infer<typeof MAreasSchema> | z.infer<typeof MFaqSchema>
  | z.infer<typeof MCtaSchema> | z.infer<typeof MFeaturesSchema> | z.infer<typeof MTeamSchema> | z.infer<typeof MLogosSchema>
  | z.infer<typeof MGallerySchema> | z.infer<typeof MPostsSchema> | z.infer<typeof MTextSchema> | z.infer<typeof MContactSchema>;
export type ModernSectionType = ModernSection['type'];
export const MODERN_SECTION_TYPES: ModernSectionType[] = ['mHero', 'mServices', 'mSplit', 'mProcess', 'mBeforeAfter', 'mReviews', 'mAreas', 'mFaq', 'mCta', 'mFeatures', 'mTeam', 'mLogos', 'mGallery', 'mPosts', 'mText', 'mContact'];
export const isModernSection = (s: { type: string }): s is ModernSection => (MODERN_SECTION_TYPES as string[]).includes(s.type);
