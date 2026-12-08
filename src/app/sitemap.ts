import type { MetadataRoute } from 'next';
import { listSitePathEntries } from '@/content/paths';
import { getLiveSite } from '@/lib/site/content';
import { siteBaseUrl } from '@/lib/site/metadata';

export const revalidate = 3600;

/** Live, indexable public pages only. Empty when indexing or the sitemap is turned off. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { content, publishedAt } = await getLiveSite();
  if (!content.seo.sitemapEnabled || !content.seo.robots.indexingEnabled) return [];
  const base = siteBaseUrl();
  const lastModified = publishedAt ? new Date(publishedAt) : undefined;
  const postDates = new Map(content.collections.posts.map((p) => [`/post/${p.slug}`, p.date]));
  return listSitePathEntries(content)
    .filter((e) => !e.noindex)
    .map((e) => ({
      url: `${base}${e.path === '/' ? '/' : e.path}`,
      lastModified: postDates.has(e.path) ? new Date(`${postDates.get(e.path)}T12:00:00Z`) : lastModified,
      changeFrequency: e.kind === 'page' || e.kind === 'serviceArea' || e.kind === 'localService' ? ('monthly' as const) : ('weekly' as const),
      priority: e.path === '/' ? 1 : e.kind === 'page' || e.kind === 'serviceArea' || e.kind === 'localService' ? 0.8 : e.kind === 'post' ? 0.6 : 0.3,
    }));
}
