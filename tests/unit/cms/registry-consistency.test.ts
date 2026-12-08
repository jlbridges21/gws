/**
 * Guards the contract between the CMS field registry and the content schema:
 * every field the editor exposes must match the shape of the data it edits,
 * and the original website content must be valid and publishable.
 */
import { describe, expect, it } from 'vitest';
import { seedContent } from '@/content/seed';
import { parseContent, SiteContentSchema } from '@/content/schema';
import { COLLECTION_REGISTRY, PAGE_FIELDS, SECTION_REGISTRY, validateForPublish, type FieldSpec } from '@/content/registry';
import { BLOG_FIELDS, BLOG_HEADER_FIELDS, BUSINESS_FIELDS, FOOTER_FIELDS, HEADER_FIELDS } from '@/components/cms/global-specs';
import { getAt } from '@/components/cms/path';

type Problem = string;

function check(fields: FieldSpec[], obj: unknown, where: string, out: Problem[]) {
  for (const f of fields) {
    const v = getAt(obj, f.key);
    const at = `${where}${f.key ? '.' + f.key : ''} (${f.label})`;
    if (v === undefined || v === null) continue; // optional and absent is fine
    switch (f.kind as string) {
      case 'text': case 'textarea': case 'richtext': case 'select':
        if (typeof v !== 'string') out.push(`${at}: expected string, got ${typeof v}`);
        break;
      case 'number':
        if (typeof v !== 'number') out.push(`${at}: expected number`);
        break;
      case 'boolean':
        if (typeof v !== 'boolean') out.push(`${at}: expected boolean`);
        break;
      case 'image':
        if (typeof v !== 'object' || typeof (v as { src?: unknown }).src !== 'string') out.push(`${at}: expected image {src, alt}`);
        break;
      case 'link':
        if (typeof v !== 'object' || typeof (v as { href?: unknown }).href !== 'string' || typeof (v as { label?: unknown }).label !== 'string') out.push(`${at}: expected link {label, href}`);
        break;
      case 'reference':
        if (f.multiple ? !Array.isArray(v) || v.some((x) => typeof x !== 'string') : typeof v !== 'string') out.push(`${at}: expected ${f.multiple ? 'string[]' : 'string'}`);
        break;
      case 'group':
        if (typeof v !== 'object' || Array.isArray(v)) out.push(`${at}: expected object`);
        else check(f.itemFields ?? [], v, at, out);
        break;
      case 'list':
        if (!Array.isArray(v)) { out.push(`${at}: expected array, got ${typeof v}`); break; }
        v.forEach((item, i) => check(f.itemFields ?? [], item, `${at}[${i}]`, out));
        break;
      default:
        out.push(`${at}: unknown field kind ${f.kind}`);
    }
    if (f.kind === 'select' && typeof v === 'string' && f.options && !f.options.some((o) => o.value === v)) out.push(`${at}: value "${v}" is not one of the options`);
  }
}

describe('CMS registry ↔ content schema', () => {
  it('the original website content is valid', () => {
    expect(SiteContentSchema.safeParse(seedContent).success).toBe(true);
    expect(() => parseContent(JSON.parse(JSON.stringify(seedContent)))).not.toThrow();
  });

  it('the original website content has no blocking publish errors', () => {
    const errors = validateForPublish(seedContent).filter((i) => (i as { severity?: string }).severity !== 'warning');
    expect(errors).toEqual([]);
  });

  it('every section field matches the data shape', () => {
    const problems: Problem[] = [];
    for (const [key, page] of Object.entries(seedContent.pages)) {
      check(PAGE_FIELDS, page, `pages.${key}`, problems);
      page.sections.forEach((s) => check(SECTION_REGISTRY[s.type].fields, s.data, `pages.${key}.${s.id}`, problems));
    }
    expect(problems).toEqual([]);
  });

  it('every collection field matches the data shape', () => {
    const problems: Problem[] = [];
    for (const spec of Object.values(COLLECTION_REGISTRY)) {
      (seedContent.collections[spec.key] as unknown[]).forEach((item, i) => check(spec.fields, item, `collections.${spec.key}[${i}]`, problems));
    }
    expect(problems).toEqual([]);
  });

  it('site-wide editors match the data shape', () => {
    const problems: Problem[] = [];
    check(BUSINESS_FIELDS, seedContent.business, 'business', problems);
    check([...HEADER_FIELDS, ...BLOG_HEADER_FIELDS, ...FOOTER_FIELDS], seedContent.navigation, 'navigation', problems);
    check(BLOG_FIELDS, seedContent.blog, 'blog', problems);
    expect(problems).toEqual([]);
  });

  it('every section type in use has an editor spec', () => {
    for (const page of Object.values(seedContent.pages)) for (const s of page.sections) expect(SECTION_REGISTRY[s.type], s.type).toBeTruthy();
  });
});
