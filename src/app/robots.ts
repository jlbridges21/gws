import type { MetadataRoute } from 'next';
import { getLiveContent } from '@/lib/site/content';
import { siteBaseUrl } from '@/lib/site/metadata';

export const revalidate = 3600;

/** Non-production environments and disabled indexing block all crawlers. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const content = await getLiveContent();
  const base = siteBaseUrl();
  if (process.env.APP_ENV !== 'production' || !content.seo.robots.indexingEnabled) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api', ...content.seo.robots.extraDisallow] },
    ...(content.seo.sitemapEnabled ? { sitemap: `${base}/sitemap.xml` } : {}),
    host: base,
  };
}
