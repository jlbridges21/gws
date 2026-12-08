import type { FieldSpec, SectionSpec } from './registry';
import type { ModernSectionType } from './modern';

const TONES = [{ value: 'white', label: 'White' }, { value: 'mist', label: 'Light blue' }, { value: 'navy', label: 'Navy' }];
const t = (key: string, label: string, maxLength = 200, help?: string): FieldSpec => ({ key, label, kind: 'text', maxLength, help });
const ta = (key: string, label: string, maxLength = 600, help?: string): FieldSpec => ({ key, label, kind: 'textarea', maxLength, help });
const rt = (key: string, label: string): FieldSpec => ({ key, label, kind: 'richtext', help: 'Bold, italic, links and lists.' });
const img = (key: string, label: string, help?: string): FieldSpec => ({ key, label, kind: 'image', help });
const link = (key: string, label: string): FieldSpec => ({ key, label, kind: 'link' });
const tone: FieldSpec = { key: 'tone', label: 'Background', kind: 'select', options: TONES };
const lines = (key: string, label: string, itemLabel: string): FieldSpec => ({ key, label, kind: 'list', itemLabel, itemFields: [t('', itemLabel, 160)] });
const compareFields: FieldSpec[] = [
  img('', 'Before & after photo', 'A photo with the “before” and “after” shots side by side (or stacked).'),
  { key: 'split', label: 'Photo layout', kind: 'select', options: [{ value: 'h', label: 'Side by side' }, { value: 'v', label: 'Top and bottom' }] },
  { key: 'beforeFirst', label: '“Before” is on the left/top', kind: 'boolean' },
  t('caption', 'Caption', 80),
];

export const MODERN_SECTION_SPECS: Record<ModernSectionType, SectionSpec> = {
  mHero: { type: 'mHero', name: 'Hero', description: 'Big opening banner with headline, buttons and a before/after slider.', fields: [
    { key: 'variant', label: 'Style', kind: 'select', options: [{ value: 'home', label: 'Home page (with slider)' }, { value: 'page', label: 'Inner page' }] },
    { key: 'compact', label: 'Short banner (inner pages)', kind: 'boolean' },
    t('heading', 'Headline', 120), ta('subheading', 'Subheading', 300), img('background', 'Background photo'),
    link('primary', 'Main button'), link('secondary', 'Second button'),
    { key: 'compare', label: 'Before & after slider', kind: 'group', itemFields: compareFields.map((f) => (f.key === '' ? { ...f, key: '' } : f)) },
    lines('trust', 'Trust points', 'Point'),
  ] },
  mServices: { type: 'mServices', name: 'Services', description: 'Photo cards for each service.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400), tone,
    { key: 'items', label: 'Services', kind: 'list', itemLabel: 'Service', itemFields: [t('title', 'Name', 80), ta('text', 'Description', 300), img('image', 'Photo'), { key: 'afterOnly', label: 'Photo is a before/after pair — show only the “after” side', kind: 'boolean' }, t('href', 'Link (optional)', 300)] },
    link('button', 'Button'),
  ] },
  mSplit: { type: 'mSplit', name: 'Text & photo', description: 'Heading, text and checklist beside a photo or before/after slider.', fields: [
    t('heading', 'Heading', 140), rt('body', 'Text'), lines('bullets', 'Checklist', 'Item'), img('image', 'Photo'),
    { key: 'compare', label: 'Before & after slider (instead of photo)', kind: 'group', itemFields: compareFields },
    { key: 'imageSide', label: 'Photo side', kind: 'select', options: [{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }] },
    link('button', 'Button'), tone,
  ] },
  mProcess: { type: 'mProcess', name: 'How it works', description: 'Numbered steps.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400),
    { key: 'steps', label: 'Steps', kind: 'list', itemLabel: 'Step', itemFields: [t('title', 'Title', 80), ta('text', 'Text', 300)] },
    link('button', 'Button'), tone,
  ] },
  mBeforeAfter: { type: 'mBeforeAfter', name: 'Before & after', description: 'Draggable before/after sliders.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400),
    { key: 'items', label: 'Photos', kind: 'list', itemLabel: 'Photo', itemFields: compareFields }, link('button', 'Button'), tone,
  ] },
  mReviews: { type: 'mReviews', name: 'Reviews', description: 'Customer reviews.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 300), { key: 'testimonialIds', label: 'Reviews shown', kind: 'reference', collection: 'testimonials', multiple: true }, link('button', 'Button'), tone,
  ] },
  mAreas: { type: 'mAreas', name: 'Service areas', description: 'Cities served, linking to each city page.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400), { key: 'areaIds', label: 'Cities', kind: 'reference', collection: 'serviceAreas', multiple: true },
    t('mapEmbedUrl', 'Google Maps embed URL', 2000), link('button', 'Button'), tone,
  ] },
  mFaq: { type: 'mFaq', name: 'FAQ', description: 'Questions and answers (also shown to Google as FAQ data).', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 300),
    { key: 'items', label: 'Questions', kind: 'list', itemLabel: 'Question', itemFields: [t('q', 'Question', 200), ta('a', 'Answer', 1200)] }, tone,
  ] },
  mCta: { type: 'mCta', name: 'Quote form', description: 'Closing call to action with the quote form.', fields: [
    t('heading', 'Heading', 120), ta('text', 'Text', 400), lines('points', 'Reassurances', 'Point'),
    { key: 'formKey', label: 'Form', kind: 'select', options: [{ value: 'quick_quote', label: 'Quick Quote' }, { value: 'free_quote', label: 'Free Quote (full)' }] }, img('image', 'Photo'),
  ] },
  mFeatures: { type: 'mFeatures', name: 'Why choose us', description: 'Reasons to choose Garrett-Webb, with icons.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400), tone,
    { key: 'items', label: 'Reasons', kind: 'list', itemLabel: 'Reason', itemFields: [t('title', 'Title', 80), ta('text', 'Text', 300),
      { key: 'icon', label: 'Icon', kind: 'select', options: ['shield', 'home', 'leaf', 'clock', 'star', 'sparkle', 'truck', 'calendar', 'badge', 'droplet', 'pin'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) }] },
  ] },
  mTeam: { type: 'mTeam', name: 'Owners', description: 'Photos and bios.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400), tone,
    { key: 'members', label: 'People', kind: 'list', itemLabel: 'Person', itemFields: [t('name', 'Name', 80), t('role', 'Role', 80), img('photo', 'Photo'), ta('bio', 'Bio', 800)] },
  ] },
  mLogos: { type: 'mLogos', name: 'Client logos', description: '“Trusted by” logos.', fields: [t('heading', 'Heading', 120), { key: 'logos', label: 'Logos', kind: 'list', itemLabel: 'Logo', itemFields: [img('', 'Logo')] }] },
  mGallery: { type: 'mGallery', name: 'Project gallery', description: 'Featured before/after sliders plus the photo gallery.', fields: [
    t('heading', 'Heading', 120), ta('intro', 'Intro', 400),
    { key: 'compares', label: 'Featured before & afters', kind: 'list', itemLabel: 'Photo', itemFields: compareFields },
    { key: 'itemIds', label: 'Gallery photos (empty = all)', kind: 'reference', collection: 'gallery', multiple: true },
  ] },
  mContact: { type: 'mContact', name: 'Contact & quote form', description: 'Page heading, quote form, call/text buttons and what happens next.', fields: [
    t('heading', 'Page heading', 120), ta('intro', 'Intro', 400), t('formHeading', 'Form heading', 80),
    { key: 'formKey', label: 'Form', kind: 'select', options: [{ value: 'free_quote', label: 'Free quote (full)' }, { value: 'quick_quote', label: 'Quick quote (short)' }] },
    { key: 'steps', label: 'What happens next', kind: 'list', itemLabel: 'Step', itemFields: [t('title', 'Title', 80), ta('text', 'Text', 300)] },
    lines('points', 'Reassurance points', 'Point'), img('background', 'Background photo (optional)'),
  ] },
  mPosts: { type: 'mPosts', name: 'Articles', description: 'Newest blog posts, or the articles you pick.', fields: [t('heading', 'Heading', 120), ta('intro', 'Intro', 300), { key: 'limit', label: 'Number of posts', kind: 'number' }, lines('postSlugs', 'Show these articles instead of the newest (article web addresses, e.g. roof-cleaning-oxford-ms-black-streaks)', 'Article address'), link('button', 'Button'), tone] },
  mText: { type: 'mText', name: 'Text', description: 'Heading and text.', fields: [t('heading', 'Heading', 140), rt('body', 'Text'), tone] },
};
