import { describe, expect, it } from 'vitest';
import { seedContent } from '@/content/seed';
import { parseContent } from '@/content/schema';
import { SECTION_REGISTRY, validateForPublish } from '@/content/registry';
import { listSitePaths } from '@/content/paths';
import { buildRedesign, redesignPosts } from '@/content/redesign/build';
import { getAt } from '@/components/cms/path';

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
});
