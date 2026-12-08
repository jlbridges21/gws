import type { PageKey, SectionType, SiteContent } from './schema';
import { pageEntries } from './schema';
import { normalizePath } from './paths';
import { MODERN_SECTION_SPECS } from './modern-registry';

/**
 * CMS editing spec. The CMS renders editors from these descriptors; it never needs to know
 * how a section looks. Paths are relative to the object being edited (section `data`,
 * collection item, etc.) and use dot notation; list items are edited with `itemFields`.
 */
/** 'group' = optional nested object edited inline via itemFields. List items whose itemFields use key '' ARE that value (string / ImageRef). */
export type FieldKind = 'text' | 'textarea' | 'richtext' | 'image' | 'link' | 'list' | 'group' | 'boolean' | 'select' | 'number' | 'reference';

export type FieldSpec = {
  key: string;
  label: string;
  kind: FieldKind;
  help?: string;
  maxLength?: number;
  required?: boolean;
  /** For 'select'. */
  options?: { value: string; label: string }[];
  /** For 'list' (items are objects) — or a single primitive field with key '' for string lists. */
  itemFields?: FieldSpec[];
  itemLabel?: string;
  /** For 'reference' / list of references: which collection the ids point into. */
  collection?: CollectionKey;
  multiple?: boolean;
};

const TONE_OPTIONS = [
  { value: 'white', label: 'White' },
  { value: 'tint', label: 'Light blue' },
  { value: 'navy', label: 'Navy' },
  { value: 'charcoal', label: 'Charcoal' },
];

const image = (key: string, label: string, help?: string): FieldSpec => ({ key, label, kind: 'image', help });
const link = (key: string, label: string, help?: string): FieldSpec => ({ key, label, kind: 'link', help });
const text = (key: string, label: string, maxLength = 200, help?: string): FieldSpec => ({ key, label, kind: 'text', maxLength, help });
const textarea = (key: string, label: string, maxLength = 1200, help?: string): FieldSpec => ({ key, label, kind: 'textarea', maxLength, help });
const richtext = (key: string, label: string, help = 'Bold, italic, links and lists. Leave an empty line between paragraphs.'): FieldSpec => ({ key, label, kind: 'richtext', help });

export type SectionSpec = { type: SectionType; name: string; description: string; fields: FieldSpec[] };

export const SECTION_REGISTRY: Record<SectionType, SectionSpec> = {
  ...MODERN_SECTION_SPECS,
  hero: {
    type: 'hero',
    name: 'Hero',
    description: 'Large banner with a background photo at the top of a page.',
    fields: [
      { key: 'variant', label: 'Style', kind: 'select', options: [{ value: 'home', label: 'Home page (headline + review badge)' }, { value: 'page', label: 'Page title' }] },
      image('background', 'Background photo', 'Shown behind a navy tint. Wide landscape photos work best.'),
      text('heading', 'Heading', 120),
      textarea('subheading', 'Subheading', 300),
      link('button', 'Button'),
      { key: 'badge', label: 'Review badge', kind: 'group', help: 'Home style only.', itemFields: [image('image', 'Badge image'), text('label', 'Label', 40), text('href', 'Link', 500)] },
      { key: 'minHeight', label: 'Height on desktop (px)', kind: 'number' },
      { key: 'contentTop', label: 'Text position from top on desktop (px)', kind: 'number' },
      { key: 'backgroundFit', label: 'Photo fit', kind: 'select', options: [{ value: 'cover', label: 'Fill the banner' }, { value: 'width', label: 'Full width (may leave navy below)' }] },
    ],
  },
  introAreaCard: {
    type: 'introAreaCard',
    name: 'About Us + Service Area card',
    description: 'Text on the left; navy card with a map and the list of service areas on the right.',
    fields: [
      { key: 'blocks', label: 'Text blocks', kind: 'list', itemLabel: 'Block', itemFields: [text('heading', 'Heading', 160), richtext('body', 'Text')] },
      { key: 'textSize', label: 'Text size', kind: 'select', options: [{ value: 'lg', label: 'Large' }, { value: 'md', label: 'Medium' }] },
      text('card.mapEmbedUrl', 'Google Maps embed URL', 2000, 'From Google Maps → Share → Embed a map → copy the src URL.'),
      { key: 'card.mapHeight', label: 'Map height (px)', kind: 'number' },
      text('card.heading', 'Card heading', 160),
      textarea('card.text', 'Card text', 400),
      { key: 'card.areaIds', label: 'Service areas listed', kind: 'reference', collection: 'serviceAreas', multiple: true },
      link('card.button', 'Card button'),
    ],
  },
  imageCards: {
    type: 'imageCards',
    name: 'Image cards',
    description: 'Heading with a grid of image cards (services, 3-step process).',
    fields: [
      text('heading', 'Heading', 160),
      textarea('subheading', 'Subheading', 300),
      { key: 'headingStyle', label: 'Heading size', kind: 'select', options: [{ value: 'display', label: 'Extra large' }, { value: 'title', label: 'Standard' }] },
      { key: 'showDivider', label: 'Show line above heading', kind: 'boolean' },
      { key: 'tone', label: 'Background', kind: 'select', options: TONE_OPTIONS },
      { key: 'items', label: 'Cards', kind: 'list', itemLabel: 'Card', itemFields: [image('', 'Image')] },
      link('button', 'Button'),
    ],
  },
  featureColumns: {
    type: 'featureColumns',
    name: 'Features',
    description: 'Three-column list of features with an icon, title and text.',
    fields: [
      text('heading', 'Heading', 160),
      textarea('subheading', 'Subheading', 300),
      { key: 'tone', label: 'Background', kind: 'select', options: TONE_OPTIONS },
      { key: 'size', label: 'Size', kind: 'select', options: [{ value: 'sm', label: 'Compact' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large with icon images' }] },
      {
        key: 'items',
        label: 'Features',
        kind: 'list',
        itemLabel: 'Feature',
        itemFields: [
          image('icon', 'Icon image (optional)'),
          { key: 'iconName', label: 'Built-in icon', kind: 'select', options: [{ value: 'hand-sparkles', label: 'Sparkling hand' }, { value: 'map-marker', label: 'Map pin' }, { value: 'globe', label: 'Globe' }, { value: 'truck-fast', label: 'Fast truck' }] },
          text('title', 'Title', 120),
          textarea('text', 'Text', 400),
        ],
      },
    ],
  },
  textMedia: {
    type: 'textMedia',
    name: 'Text with media',
    description: 'Heading and text beside a photo slider, photo grid or reviews.',
    fields: [
      text('heading', 'Heading', 160),
      richtext('body', 'Text'),
      { key: 'headingCase', label: 'Heading capitals', kind: 'select', options: [{ value: 'upper', label: 'ALL CAPS' }, { value: 'normal', label: 'As typed' }] },
      { key: 'bodyFont', label: 'Text font', kind: 'select', options: [{ value: 'lato', label: 'Lato' }, { value: 'montserrat', label: 'Montserrat' }] },
      { key: 'bodySize', label: 'Text size', kind: 'select', options: [{ value: 'sm', label: 'Small' }, { value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }] },
      { key: 'textWidth', label: 'Text column width on desktop (px of 1170)', kind: 'number' },
      { key: 'mediaPosition', label: 'Media side', kind: 'select', options: [{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }] },
      { key: 'textCard', label: 'Text background', kind: 'select', options: [{ value: 'none', label: 'None' }, { value: 'tint', label: 'Light blue card' }, { value: 'navy', label: 'Navy card' }] },
      { key: 'tone', label: 'Section background', kind: 'select', options: TONE_OPTIONS },
      { key: 'media.kind', label: 'Media type', kind: 'select', options: [{ value: 'slider', label: 'Photo slider' }, { value: 'mosaic', label: 'Photo grid' }, { value: 'testimonials', label: 'Reviews' }] },
      { key: 'media.images', label: 'Photos', kind: 'list', itemLabel: 'Photo', itemFields: [image('', 'Photo')] },
      { key: 'media.testimonialIds', label: 'Reviews', kind: 'reference', collection: 'testimonials', multiple: true },
      image('media.image', 'Photo between reviews'),
      link('media.button', 'Button under slider'),
    ],
  },
  richText: {
    type: 'richText',
    name: 'Text',
    description: 'A heading with paragraphs of text.',
    fields: [
      text('heading', 'Heading', 160),
      richtext('body', 'Text'),
      { key: 'align', label: 'Alignment', kind: 'select', options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centered' }] },
      { key: 'style', label: 'Style', kind: 'select', options: [{ value: 'article', label: 'Article' }, { value: 'intro', label: 'Page intro' }] },
    ],
  },
  team: {
    type: 'team',
    name: 'Team / Owners',
    description: 'Photos and short bios of the owners.',
    fields: [
      text('heading', 'Heading', 120),
      { key: 'members', label: 'People', kind: 'list', itemLabel: 'Person', itemFields: [text('name', 'Name', 80), image('photo', 'Photo'), richtext('bio', 'Bio')] },
      textarea('closing', 'Closing banner text', 400),
    ],
  },
  testimonials: {
    type: 'testimonials',
    name: 'Testimonials',
    description: 'Customer review cards.',
    fields: [
      text('heading', 'Heading', 160),
      textarea('subheading', 'Subheading', 300),
      textarea('ratingText', 'Rating text', 80, 'Shown beside the heading. Use a new line for a second line.'),
      { key: 'testimonialIds', label: 'Reviews shown', kind: 'reference', collection: 'testimonials', multiple: true },
      { key: 'layout', label: 'Layout', kind: 'select', options: [{ value: 'masonry', label: 'Staggered columns' }, { value: 'row', label: 'Single row' }] },
      { key: 'tone', label: 'Background', kind: 'select', options: TONE_OPTIONS },
      link('button', 'Button'),
    ],
  },
  projectsShowcase: {
    type: 'projectsShowcase',
    name: 'Recent projects',
    description: 'Before/after photo slider with a featured review.',
    fields: [
      text('heading', 'Heading', 120),
      text('subheading', 'Subheading', 200),
      { key: 'images', label: 'Slider photos', kind: 'list', itemLabel: 'Photo', itemFields: [image('', 'Photo')] },
      { key: 'testimonialId', label: 'Featured review', kind: 'reference', collection: 'testimonials' },
      link('button', 'Button'),
    ],
  },
  logoStrip: {
    type: 'logoStrip',
    name: 'Client logos',
    description: '"Trusted by" band with customer logos.',
    fields: [text('heading', 'Heading', 160), { key: 'logos', label: 'Logos', kind: 'list', itemLabel: 'Logo', itemFields: [image('', 'Logo')] }],
  },
  quoteForm: {
    type: 'quoteForm',
    name: 'Contact / Quote form',
    description: 'Quote request form with supporting text.',
    fields: [
      { key: 'formKey', label: 'Form', kind: 'select', options: [{ value: 'quick_quote', label: 'Quick Quote' }, { value: 'free_quote', label: 'Free Quote (full)' }] },
      { key: 'layout', label: 'Layout', kind: 'select', options: [{ value: 'formCard', label: 'Form in card, photo on the right' }, { value: 'textCard', label: 'Text card on the left, form on the right' }] },
      text('heading', 'Form heading', 160),
      textarea('subheading', 'Form subheading', 400),
      text('cardHeading', 'Card heading', 160),
      richtext('cardBody', 'Card text'),
      image('image', 'Photo'),
      { key: 'headingStyle', label: 'Heading size', kind: 'select', options: [{ value: 'display', label: 'Extra large' }, { value: 'title', label: 'Standard' }] },
      { key: 'cardTone', label: 'Card text colour', kind: 'select', options: [{ value: 'navy', label: 'Navy' }, { value: 'dark', label: 'Black' }] },
    ],
  },
  contactQuote: {
    type: 'contactQuote',
    name: 'Contact page quote form',
    description: 'Headline, checklist and the full quote form over a background photo.',
    fields: [
      image('background', 'Background photo'),
      text('heading', 'Heading', 160),
      richtext('subheading', 'Subheading'),
      { key: 'checklist', label: 'Checklist', kind: 'list', itemLabel: 'Line', itemFields: [text('', 'Line', 160)] },
      { key: 'formKey', label: 'Form', kind: 'select', options: [{ value: 'free_quote', label: 'Free Quote (full)' }, { value: 'quick_quote', label: 'Quick Quote' }] },
    ],
  },
  galleryGrid: {
    type: 'galleryGrid',
    name: 'Gallery',
    description: 'Grid of before & after project photos from the Gallery collection.',
    fields: [
      { key: 'itemIds', label: 'Photos shown (empty = all)', kind: 'reference', collection: 'gallery', multiple: true },
      { key: 'columns', label: 'Columns on desktop', kind: 'number' },
    ],
  },
  areaTiles: {
    type: 'areaTiles',
    name: 'Service areas',
    description: 'Photo tiles linking to each city page.',
    fields: [{ key: 'areaIds', label: 'Cities shown', kind: 'reference', collection: 'serviceAreas', multiple: true }],
  },
  postGrid: {
    type: 'postGrid',
    name: 'Latest articles',
    description: 'Cards for the newest blog posts.',
    fields: [{ key: 'limit', label: 'Number of posts', kind: 'number' }, link('moreLink', '"More" button')],
  },
  secondaryFooter: {
    type: 'secondaryFooter',
    name: 'Footer (compact)',
    description: 'A second, compact footer that appeared on the original contact page. Hide it to remove.',
    fields: [],
  },
};

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
export type PageSpec = { key: string; label: string; path: string; templateDriven: boolean; description?: string };

export const PAGE_REGISTRY: Record<PageKey, PageSpec> = {
  home: { key: 'home', label: 'Home', path: '/', templateDriven: false },
  about: { key: 'about', label: 'About Us', path: '/about-us', templateDriven: false },
  residential: { key: 'residential', label: 'Residential Services', path: '/residential', templateDriven: false },
  commercial: { key: 'commercial', label: 'Commercial Services', path: '/commercial-services', templateDriven: false },
  gallery: { key: 'gallery', label: 'Our Work (Gallery)', path: '/gallery', templateDriven: false },
  contact: { key: 'contact', label: 'Contact Us', path: '/contact-us', templateDriven: false },
  serviceArea: { key: 'serviceArea', label: 'Our Service Area', path: '/service-area', templateDriven: false },
  articles: { key: 'articles', label: 'Articles', path: '/articles', templateDriven: false },
  houseWashing: { key: 'houseWashing', label: 'Service: House Washing', path: '/house-washing', templateDriven: false },
  roofCleaning: { key: 'roofCleaning', label: 'Service: Roof Cleaning', path: '/roof-cleaning', templateDriven: false },
  concreteCleaning: { key: 'concreteCleaning', label: 'Service: Driveway & Concrete Cleaning', path: '/driveway-concrete-cleaning', templateDriven: false },
  deckFenceCleaning: { key: 'deckFenceCleaning', label: 'Service: Deck & Fence Cleaning', path: '/deck-fence-cleaning', templateDriven: false },
  gutterCleaning: { key: 'gutterCleaning', label: 'Service: Gutter Cleaning', path: '/gutter-cleaning', templateDriven: false },
  fleetWashing: { key: 'fleetWashing', label: 'Service: Fleet Washing', path: '/fleet-washing', templateDriven: false },
  parkingLotCleaning: { key: 'parkingLotCleaning', label: 'Service: Parking Lot & Sidewalk Cleaning', path: '/parking-lot-sidewalk-cleaning', templateDriven: false },
};

/** Pages generated from collections (edited through the collection, not as sections). */
export const TEMPLATE_PAGES: PageSpec[] = [
  { key: 'serviceAreaPage', label: 'City page', path: '/pressure-washing-<slug>-ms', templateDriven: true, description: 'One page per Service Area item.' },
  { key: 'post', label: 'Blog post', path: '/post/<slug>', templateDriven: true, description: 'One page per post.' },
  { key: 'blogIndex', label: 'Blog listing', path: '/blog', templateDriven: true, description: 'Paginated list of posts (Blog settings).' },
  { key: 'category', label: 'Blog category', path: '/blog/category/<slug>', templateDriven: true },
  { key: 'tag', label: 'Blog tag', path: '/blog/tag/<tag>', templateDriven: true, description: 'Generated from post tags.' },
  { key: 'author', label: 'Blog author', path: '/blog/author/<id>', templateDriven: true },
];

export const PAGE_FIELDS: FieldSpec[] = [
  text('title', 'Page name (admin only)', 80),
  text('seo.title', 'Search title', 70, 'Shown in Google results and the browser tab. Aim for 50–60 characters.'),
  textarea('seo.description', 'Search description', 300, 'Aim for 140–160 characters.'),
  image('seo.ogImage', 'Social share image'),
  text('seo.canonical', 'Canonical URL (advanced)', 300),
  { key: 'seo.noindex', label: 'Hide from search engines', kind: 'boolean' },
  { key: 'chrome.mobilePhoneBar', label: 'Show the phone button under the header on phones', kind: 'boolean' },
];

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------
export type CollectionKey = 'services' | 'serviceAreas' | 'localServices' | 'testimonials' | 'gallery' | 'posts' | 'categories' | 'authors';
export type CollectionSpec = { key: CollectionKey; label: string; itemLabel: string; titleField: string; fields: FieldSpec[] };

const seoFields = (prefix = 'seo'): FieldSpec[] => [
  text(`${prefix}.title`, 'Search title', 70),
  textarea(`${prefix}.description`, 'Search description', 300),
  image(`${prefix}.ogImage`, 'Social share image'),
  { key: `${prefix}.noindex`, label: 'Hide from search engines', kind: 'boolean' },
];

export const COLLECTION_REGISTRY: Record<CollectionKey, CollectionSpec> = {
  services: {
    key: 'services', label: 'Services', itemLabel: 'Service', titleField: 'name',
    fields: [text('name', 'Name', 80), textarea('summary', 'Summary', 300), text('href', 'Link (optional)', 300)],
  },
  serviceAreas: {
    key: 'serviceAreas', label: 'Service Areas', itemLabel: 'City', titleField: 'name',
    fields: [
      text('name', 'City', 60),
      text('slug', 'URL slug', 60, 'The page lives at /pressure-washing-<slug>-ms. Changing it changes the URL — add a redirect.'),
      { key: 'published', label: 'Published', kind: 'boolean' },
      image('hero.background', 'Banner photo'),
      text('hero.heading', 'Banner heading', 120),
      { key: 'hero.minHeight', label: 'Banner height (px)', kind: 'number' },
      { key: 'hero.contentTop', label: 'Banner text position (px)', kind: 'number' },
      richtext('intro.html', 'Introduction'),
      image('intro.image', 'Introduction photo'),
      { key: 'intro.imageStyle', label: 'Photo style', kind: 'select', options: [{ value: 'plain', label: 'Plain' }, { value: 'rounded', label: 'Rounded with shadow' }] },
      { key: 'layout', label: 'Panel spacing', kind: 'select', options: [{ value: 'stack', label: 'Stacked' }, { value: 'grid', label: 'Compact grid' }] },
      { key: 'blocks', label: 'Content panels', kind: 'list', itemLabel: 'Panel', itemFields: [
        { key: 'variant', label: 'Style', kind: 'select', options: [{ value: 'tint', label: 'Light blue' }, { value: 'outlined', label: 'Outlined' }, { value: 'plain', label: 'Plain' }] },
        richtext('html', 'Text'), link('cta', 'Button'), richtext('noteHtml', 'Note under button'),
      ] },
      image('tileImage', 'Tile photo (Service Area page)'),
      ...seoFields(),
    ],
  },
  localServices: {
    key: 'localServices', label: 'Services by City', itemLabel: 'Service in a city', titleField: 'heading',
    fields: [
      text('heading', 'Page heading', 120, 'e.g. Gutter cleaning in Tupelo, MS'),
      text('slug', 'Web address', 80, 'The page lives at /<address>, e.g. gutter-cleaning-tupelo-ms. Changing it changes the URL — add a redirect.'),
      { key: 'published', label: 'Published', kind: 'boolean' },
      textarea('subheading', 'Banner text', 300),
      richtext('introHtml', 'Introduction'),
      text('localHeading', 'Local section heading', 120),
      richtext('localHtml', 'Local section text'),
      { key: 'faq', label: 'Local questions', kind: 'list', itemLabel: 'Question', itemFields: [text('q', 'Question', 200), textarea('a', 'Answer', 1000)] },
      ...seoFields(),
    ],
  },
  testimonials: {
    key: 'testimonials', label: 'Testimonials', itemLabel: 'Review', titleField: 'author',
    fields: [text('author', 'Customer name', 80), textarea('quote', 'Review', 2000), { key: 'rating', label: 'Stars (1–5)', kind: 'number' }, { key: 'large', label: 'Large text', kind: 'boolean' }],
  },
  gallery: {
    key: 'gallery', label: 'Gallery', itemLabel: 'Photo', titleField: 'image.alt',
    fields: [image('image', 'Photo', 'Describe the photo in the image description for accessibility and SEO.'), text('caption', 'Caption', 80)],
  },
  posts: {
    key: 'posts', label: 'Blog posts', itemLabel: 'Post', titleField: 'title',
    fields: [
      text('title', 'Title', 160), text('slug', 'URL slug', 100), { key: 'published', label: 'Published', kind: 'boolean' },
      text('date', 'Publish date (YYYY-MM-DD)', 10), text('readTime', 'Read time', 20),
      textarea('excerpt', 'Excerpt', 400), image('coverImage', 'Cover image'),
      { key: 'categoryId', label: 'Category', kind: 'reference', collection: 'categories' },
      { key: 'authorId', label: 'Author', kind: 'reference', collection: 'authors' },
      { key: 'tags', label: 'Tags', kind: 'list', itemLabel: 'Tag', itemFields: [text('', 'Tag', 60)] },
      richtext('body', 'Article'),
      ...seoFields(),
    ],
  },
  categories: { key: 'categories', label: 'Blog categories', itemLabel: 'Category', titleField: 'name', fields: [text('name', 'Name', 80), text('slug', 'URL slug', 60), ...seoFields()] },
  authors: { key: 'authors', label: 'Blog authors', itemLabel: 'Author', titleField: 'name', fields: [text('name', 'Name', 80), image('avatar', 'Photo'), ...seoFields()] },
};

// ---------------------------------------------------------------------------
// Publish validation
// ---------------------------------------------------------------------------
export type PublishIssue = { path: string; message: string; severity: 'error' | 'warning' };

/** Content problems that should block publishing (beyond schema validity). */
export function validateForPublish(content: SiteContent): PublishIssue[] {
  const issues: PublishIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message, severity: 'error' });
  const warn = (path: string, message: string) => issues.push({ path, message, severity: 'warning' });
  const blank = (s: string | undefined | null) => !s || !s.trim();

  if (blank(content.business.name)) add('business.name', 'Business name is required.');
  if (blank(content.business.phone)) add('business.phone', 'Phone number is required.');
  if (blank(content.business.logo?.src)) add('business.logo', 'A logo is required.');

  const testimonialIds = new Set(content.collections.testimonials.map((t) => t.id));
  const areaIds = new Set(content.collections.serviceAreas.map((a) => a.id));
  const galleryIds = new Set(content.collections.gallery.map((g) => g.id));
  const formKeys = new Set(Object.keys(content.forms));

  for (const [key, page] of pageEntries(content)) {
    const base = `pages.${key}`;
    if (blank(page.seo.title)) add(`${base}.seo.title`, `${PAGE_REGISTRY[key].label}: a search title is required.`);
    if (blank(page.seo.description)) warn(`${base}.seo.description`, `${PAGE_REGISTRY[key].label}: a search description is recommended.`);
    const ids = new Set<string>();
    page.sections.forEach((section, i) => {
      const p = `${base}.sections.${i}`;
      if (ids.has(section.id)) add(`${p}.id`, `Duplicate section id "${section.id}".`);
      ids.add(section.id);
      if (section.hidden) return;
      const label = `${PAGE_REGISTRY[key].label} › ${SECTION_REGISTRY[section.type].name}`;
      const d = section.data as Record<string, unknown>;
      if ('heading' in d && typeof d.heading === 'string' && blank(d.heading) && section.type !== 'quoteForm') warn(`${p}.data.heading`, `${label}: heading is empty.`);
      switch (section.type) {
        case 'hero':
          if (blank(section.data.background.src)) add(`${p}.data.background`, `${label}: background photo is required.`);
          break;
        case 'testimonials':
          section.data.testimonialIds.forEach((id, j) => { if (!testimonialIds.has(id)) add(`${p}.data.testimonialIds.${j}`, `${label}: review "${id}" no longer exists.`); });
          break;
        case 'projectsShowcase':
          if (section.data.testimonialId && !testimonialIds.has(section.data.testimonialId)) add(`${p}.data.testimonialId`, `${label}: featured review no longer exists.`);
          break;
        case 'textMedia':
          if (section.data.media.kind === 'testimonials') section.data.media.testimonialIds.forEach((id, j) => { if (!testimonialIds.has(id)) add(`${p}.data.media.testimonialIds.${j}`, `${label}: review "${id}" no longer exists.`); });
          break;
        case 'introAreaCard':
          section.data.card.areaIds.forEach((id, j) => { if (!areaIds.has(id)) add(`${p}.data.card.areaIds.${j}`, `${label}: service area "${id}" no longer exists.`); });
          break;
        case 'areaTiles':
          section.data.areaIds.forEach((id, j) => { if (!areaIds.has(id)) add(`${p}.data.areaIds.${j}`, `${label}: service area "${id}" no longer exists.`); });
          break;
        case 'galleryGrid':
          section.data.itemIds.forEach((id, j) => { if (!galleryIds.has(id)) add(`${p}.data.itemIds.${j}`, `${label}: gallery photo "${id}" no longer exists.`); });
          break;
        case 'quoteForm':
        case 'contactQuote':
          if (!formKeys.has(section.data.formKey)) add(`${p}.data.formKey`, `${label}: form "${section.data.formKey}" does not exist.`);
          break;
        default:
          break;
      }
    });
  }

  const slugs = new Set<string>();
  content.collections.serviceAreas.forEach((a, i) => {
    const p = `collections.serviceAreas.${i}`;
    if (slugs.has(a.slug)) add(`${p}.slug`, `Two service areas use the slug "${a.slug}".`);
    slugs.add(a.slug);
    if (a.published && blank(a.seo.title)) add(`${p}.seo.title`, `${a.name}: a search title is required.`);
  });

  const postSlugs = new Set<string>();
  const categoryIds = new Set(content.collections.categories.map((c) => c.id));
  const authorIds = new Set(content.collections.authors.map((a) => a.id));
  content.collections.posts.forEach((post, i) => {
    const p = `collections.posts.${i}`;
    if (postSlugs.has(post.slug)) add(`${p}.slug`, `Two posts use the slug "${post.slug}".`);
    postSlugs.add(post.slug);
    if (!post.published) return;
    if (blank(post.title)) add(`${p}.title`, 'Post title is required.');
    if (blank(post.body)) add(`${p}.body`, `${post.title}: the article is empty.`);
    if (blank(post.coverImage.src)) add(`${p}.coverImage`, `${post.title}: a cover image is required.`);
    if (!categoryIds.has(post.categoryId)) add(`${p}.categoryId`, `${post.title}: category no longer exists.`);
    if (!authorIds.has(post.authorId)) add(`${p}.authorId`, `${post.title}: author no longer exists.`);
  });

  for (const [key, form] of Object.entries(content.forms)) {
    const enabled = form.fields.filter((f) => f.enabled);
    if (enabled.length === 0) add(`forms.${key}.fields`, `Form "${form.formName}" has no enabled fields.`);
    if (!enabled.some((f) => f.type === 'email' || f.type === 'tel')) add(`forms.${key}.fields`, `Form "${form.formName}" needs an email or phone field so you can reply.`);
    const fieldIds = new Set<string>();
    form.fields.forEach((f, j) => {
      if (fieldIds.has(f.id)) add(`forms.${key}.fields.${j}.id`, `Form "${form.formName}": duplicate field id "${f.id}".`);
      fieldIds.add(f.id);
      if ((f.type === 'select' || f.type === 'multiselect' || f.type === 'checkboxes' || f.type === 'radio') && (!f.options || f.options.length === 0)) {
        add(`forms.${key}.fields.${j}.options`, `Form "${form.formName}": "${f.label}" needs at least one option.`);
      }
    });
  }

  // Static pages must not collide with each other.
  const seen = new Map<string, string>();
  for (const [key, page] of pageEntries(content)) {
    const path = normalizePath(page.path);
    if (seen.has(path)) add(`pages.${key}.path`, `${PAGE_REGISTRY[key].label} uses the same address as ${seen.get(path)}.`);
    seen.set(path, PAGE_REGISTRY[key].label);
  }
  // Service-in-city pages need a real city and service page, and their own address.
  const areaIdSet = new Set(content.collections.serviceAreas.map((a) => a.id));
  content.collections.localServices.forEach((l, i) => {
    const base = `collections.localServices.${i}`;
    if (!areaIdSet.has(l.areaId)) add(`${base}.areaId`, `“${l.heading}” points to a city that no longer exists.`);
    if (!content.pages[l.serviceKey]) add(`${base}.serviceKey`, `“${l.heading}” needs its service page.`);
    if (blank(l.seo.title)) add(`${base}.seo.title`, `“${l.heading}”: a search title is required.`);
    const path = normalizePath(`/${l.slug}`);
    if (seen.has(path)) add(`${base}.slug`, `“${l.heading}” uses the same address as ${seen.get(path)}.`);
    seen.set(path, l.heading);
  });
  return issues;
}
