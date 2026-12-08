import { describe, expect, it } from 'vitest';
import { seedContent } from '@/content/seed';
import { parseContent, CONTENT_SCHEMA_VERSION } from '@/content/schema';
import { validateForPublish } from '@/content/registry';
import { listSitePaths } from '@/content/paths';

describe('website seed content', () => {
  it('parses with the current schema version', () => {
    const parsed = parseContent(JSON.parse(JSON.stringify(seedContent)));
    expect(parsed.schemaVersion).toBe(CONTENT_SCHEMA_VERSION);
  });

  it('has no publish-blocking errors', () => {
    const errors = validateForPublish(seedContent).filter((i) => i.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('produces every page of the original site', () => {
    const paths = listSitePaths(seedContent);
    for (const p of ['/', '/about-us', '/residential', '/commercial-services', '/gallery', '/contact-us', '/service-area', '/articles', '/blog',
      '/pressure-washing-tupelo-ms', '/pressure-washing-new-albany-ms', '/post/commercial-pressure-washing-schedule', '/blog/category/commercial',
      '/blog/author/67ed3e687cf6cc5057ac01f2', '/blog/tag/roof%20cleaning']) {
      expect(paths).toContain(p);
    }
    expect(paths.filter((p) => p.startsWith('/blog/tag/')).length).toBe(36);
  });
});
