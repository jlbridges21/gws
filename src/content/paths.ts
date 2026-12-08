import type { Post, SiteContent } from './schema';
import { pageEntries } from './schema';

/** URL helpers shared by routes, sitemap, navigation and the CMS. All paths have no trailing slash. */
export const serviceAreaPath = (slug: string) => `/pressure-washing-${slug}-ms`;
export const SERVICE_AREA_PATH_RE = /^pressure-washing-([a-z0-9-]+)-ms$/;
export const postPath = (slug: string) => `/post/${slug}`;
export const localServicePath = (slug: string) => `/${slug}`;
export const categoryPath = (slug: string) => `/blog/category/${slug}`;
export const authorPath = (id: string) => `/blog/author/${id}`;
/** Tags keep their original spelling/case; spaces are percent-encoded as on the original site. */
export const tagPath = (tag: string) => `/blog/tag/${encodeURIComponent(tag)}`;

export function normalizePath(p: string): string {
  if (!p) return '/';
  const clean = p.split(/[?#]/)[0].replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

export function publishedPosts(content: SiteContent): Post[] {
  return content.collections.posts.filter((p) => p.published).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** Unique tags in first-seen order across published posts (newest first). */
export function allTags(content: SiteContent): string[] {
  const seen = new Map<string, string>();
  for (const p of publishedPosts(content)) for (const t of p.tags) if (!seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
  return [...seen.values()];
}

export type SitePathEntry = { path: string; noindex: boolean; kind: 'page' | 'serviceArea' | 'localService' | 'post' | 'blogIndex' | 'category' | 'tag' | 'author' };

export function listSitePathEntries(content: SiteContent): SitePathEntry[] {
  const out: SitePathEntry[] = [];
  for (const [, page] of pageEntries(content)) {
    out.push({ path: normalizePath(page.path), noindex: page.seo.noindex, kind: 'page' });
  }
  for (const a of content.collections.serviceAreas) if (a.published) out.push({ path: serviceAreaPath(a.slug), noindex: a.seo.noindex, kind: 'serviceArea' });
  for (const l of content.collections.localServices) if (l.published) out.push({ path: localServicePath(l.slug), noindex: l.seo.noindex, kind: 'localService' });
  const posts = publishedPosts(content);
  for (const p of posts) out.push({ path: postPath(p.slug), noindex: p.seo.noindex, kind: 'post' });
  out.push({ path: normalizePath(content.blog.indexPath), noindex: content.blog.seo.noindex, kind: 'blogIndex' });
  for (const c of content.collections.categories) {
    if (posts.some((p) => p.categoryId === c.id)) out.push({ path: categoryPath(c.slug), noindex: c.seo.noindex, kind: 'category' });
  }
  for (const a of content.collections.authors) {
    if (posts.some((p) => p.authorId === a.id)) out.push({ path: authorPath(a.id), noindex: a.seo.noindex, kind: 'author' });
  }
  for (const t of allTags(content)) out.push({ path: tagPath(t), noindex: content.blog.tagSeo.noindex, kind: 'tag' });
  const seen = new Set<string>();
  return out.filter((e) => (seen.has(e.path) ? false : (seen.add(e.path), true)));
}

/** Every public path the content produces (normalized, no trailing slash). */
export function listSitePaths(content: SiteContent): string[] {
  return listSitePathEntries(content).map((e) => e.path);
}
