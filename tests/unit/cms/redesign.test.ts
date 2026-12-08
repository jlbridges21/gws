import { describe, expect, it } from 'vitest';
import { seedContent } from '@/content/seed';
import { parseContent } from '@/content/schema';
import { SECTION_REGISTRY, validateForPublish } from '@/content/registry';
import { listSitePaths } from '@/content/paths';
import { buildRedesign, redesignPosts } from '@/content/redesign/build';
import { getAt } from '@/components/cms/path';
import { resolvePath } from '@/lib/site/resolve';
import { SERVICE_PAGE_KEYS } from '@/content/schema';

const redesign = parseContent(JSON.parse(JSON.stringify(buildRedesign(seedContent))));

describe('website 2.0 redesign draft', () => {
  it('is valid content using the modern theme, and the classic content is untouched', () => {
    expect(redesign.theme).toBe('modern');
    expect(seedContent.theme).toBe('classic');
    expect(seedContent.collections.posts).toHaveLength(6);
  });

  it('has no publish-blocking errors', () => {
    expect(validateForPublish(redesign).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('adds 25 unique, complete local SEO articles and keeps the originals', () => {
    const posts = redesignPosts();
    expect(posts).toHaveLength(25);
    expect(redesign.collections.posts).toHaveLength(31);
    const slugs = redesign.collections.posts.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const p of posts) {
      const words = p.body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
      expect(words, p.slug).toBeGreaterThanOrEqual(1000);
      expect(p.seo.title.length, p.slug).toBeLessThanOrEqual(70);
      expect(p.seo.description.length, p.slug).toBeLessThanOrEqual(170);
      expect(p.body, p.slug).not.toMatch(/<script|style=|\$\d/);
      expect(redesign.collections.categories.some((c) => c.id === p.categoryId), p.slug).toBe(true);
    }
    const covers = posts.map((p) => p.coverImage.src);
    expect(new Set(covers).size).toBe(covers.length);
  });

  it('keeps every original URL', () => {
    const before = new Set(listSitePaths(seedContent));
    const after = new Set(listSitePaths(redesign));
    for (const p of before) expect(after.has(p), p).toBe(true);
  });

  it('every modern section field is editable in the CMS (registry matches data)', () => {
    for (const page of Object.values(redesign.pages)) {
      for (const s of page.sections) {
        const spec = SECTION_REGISTRY[s.type];
        expect(spec, s.type).toBeTruthy();
        for (const f of spec.fields) {
          const v = getAt(s.data, f.key);
          if (v == null) continue;
          if (f.kind === 'list') expect(Array.isArray(v), `${s.id}.${f.key}`).toBe(true);
          if (f.kind === 'group' || f.kind === 'image' || f.kind === 'link') expect(typeof v, `${s.id}.${f.key}`).toBe('object');
          if (f.kind === 'text' || f.kind === 'textarea' || f.kind === 'richtext') expect(typeof v, `${s.id}.${f.key}`).toBe('string');
        }
      }
    }
  });

  it('adds a dedicated, routable page for each main service, linked from menus and city-free of duplicate H1s', () => {
    const paths = listSitePaths(redesign);
    for (const key of SERVICE_PAGE_KEYS) {
      const page = redesign.pages[key];
      expect(page, key).toBeDefined();
      expect(paths).toContain(page!.path);
      const r = resolvePath(redesign, page!.path);
      expect(r?.kind).toBe('page');
      expect(page!.seo.title.length, key).toBeLessThanOrEqual(70);
      expect(page!.seo.description!.length, key).toBeLessThanOrEqual(160);
      expect(page!.sections.filter((s) => s.type === 'mHero')).toHaveLength(1);
      expect(page!.sections.some((s) => s.type === 'mFaq'), key).toBe(true);
    }
    const menu = redesign.navigation.header.items.find((i) => i.label === 'Services')!;
    for (const key of SERVICE_PAGE_KEYS) expect(menu.children.map((c) => c.href)).toContain(redesign.pages[key]!.path);
    expect(redesign.collections.services.every((s) => s.href && s.href !== '')).toBe(true);
    for (const a of redesign.collections.serviceAreas) expect(a.intro.html, a.slug).not.toMatch(/<h1/i);
  });

  it('classic content has no service pages (they are optional)', () => {
    for (const key of SERVICE_PAGE_KEYS) expect(seedContent.pages[key]).toBeUndefined();
  });
});
