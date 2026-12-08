import type { FieldSpec } from '@/content/registry';

/** Editable site-wide content that isn't a page section (lives in the same versioned document). */
export const BUSINESS_FIELDS: FieldSpec[] = [
  { key: 'name', label: 'Business name', kind: 'text', maxLength: 80, required: true },
  { key: 'legalName', label: 'Legal name', kind: 'text', maxLength: 120, help: 'Used in the copyright line and structured data for Google.' },
  { key: 'phone', label: 'Phone', kind: 'text', maxLength: 30, required: true, help: 'Shown in the header button and used in emails ({{business.phone}}).' },
  { key: 'email', label: 'Public email (optional)', kind: 'text', maxLength: 120 },
  { key: 'publicAddress', label: 'Public address (optional)', kind: 'textarea', maxLength: 300, help: 'Only fill this in if you want the address shown publicly. Your private mailing address lives in Settings → Email.' },
  { key: 'hours', label: 'Hours (optional)', kind: 'textarea', maxLength: 300 },
  { key: 'serviceAreaSummary', label: 'Service area summary', kind: 'textarea', maxLength: 300 },
  { key: 'socials.facebook', label: 'Facebook page', kind: 'text', maxLength: 300 },
  { key: 'socials.instagram', label: 'Instagram', kind: 'text', maxLength: 300 },
  { key: 'socials.google', label: 'Google Business Profile', kind: 'text', maxLength: 300 },
  { key: 'socials.youtube', label: 'YouTube', kind: 'text', maxLength: 300 },
  { key: 'socials.tiktok', label: 'TikTok', kind: 'text', maxLength: 300 },
  { key: 'logo', label: 'Logo', kind: 'image' },
];

const linkList = (key: string, label: string, itemLabel = 'Link'): FieldSpec => ({
  key, label, kind: 'list', itemLabel, itemFields: [{ key: 'label', label: 'Text', kind: 'text', maxLength: 60 }, { key: 'href', label: 'Goes to', kind: 'text', maxLength: 300 }],
});

export const HEADER_FIELDS: FieldSpec[] = [
  {
    key: 'header.items', label: 'Menu', kind: 'list', itemLabel: 'Menu item',
    itemFields: [
      { key: 'label', label: 'Text', kind: 'text', maxLength: 40 },
      { key: 'href', label: 'Goes to', kind: 'text', maxLength: 300 },
      linkList('children', 'Dropdown items', 'Dropdown item'),
    ],
  },
  { key: 'header.phoneButton', label: 'Phone button', kind: 'link' },
  { key: 'header.quoteButton', label: 'Quote button', kind: 'link' },
];

export const FOOTER_FIELDS: FieldSpec[] = [
  { key: 'footer.servicesHeading', label: 'Services heading', kind: 'text', maxLength: 60 },
  { key: 'footer.serviceIds', label: 'Services listed', kind: 'reference', collection: 'services', multiple: true },
  linkList('footer.extraLinks', 'Extra links'),
  { key: 'footer.areaHeading', label: 'Area heading', kind: 'link' },
  linkList('footer.areaLinks', 'Area links', 'City link'),
  { key: 'footer.bookButton', label: 'Book button', kind: 'link' },
  { key: 'footer.followHeading', label: 'Social heading', kind: 'text', maxLength: 60 },
  { key: 'footer.copyright', label: 'Copyright line', kind: 'text', maxLength: 160 },
];

export const BLOG_HEADER_FIELDS: FieldSpec[] = [
  linkList('blogHeader.items', 'Blog page menu'),
  { key: 'blogHeader.phoneButton', label: 'Phone button', kind: 'link' },
  { key: 'blogHeader.ctaButton', label: 'Button', kind: 'link' },
];

export const BLOG_FIELDS: FieldSpec[] = [
  { key: 'heading', label: 'Blog heading', kind: 'text', maxLength: 120 },
  { key: 'pageSize', label: 'Posts per page', kind: 'number' },
  { key: 'readMoreLabel', label: '“Read more” text', kind: 'text', maxLength: 40 },
  { key: 'backLabel', label: '“Back to blog” text', kind: 'text', maxLength: 40 },
];
