import type { Metadata } from 'next';
import type { ImageRef, Seo, SiteContent } from '@/content/schema';
import type { Resolved } from './resolve';

export function siteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

export function seoFor(content: SiteContent, r: Resolved): Seo | null {
  switch (r.kind) {
    case 'page':
      return r.page.seo;
    case 'serviceArea':
      return r.area.seo;
    case 'localService':
      return r.local.seo;
    case 'post':
      return { ...r.post.seo, ogImage: r.post.seo.ogImage ?? r.post.coverImage };
    case 'blogIndex':
      return content.blog.seo;
    case 'category':
      return r.category.seo;
    case 'author':
      return r.author.seo;
    case 'tag':
      return content.blog.tagSeo;
    default:
      return null;
  }
}

const abs = (base: string, src: string) => (src.startsWith('http') ? src : `${base}${src.startsWith('/') ? '' : '/'}${src}`);

/** Metadata for a resolved public page. `preview` pages are always noindex. */
export function buildMetadata(content: SiteContent, r: Resolved, opts: { preview?: boolean } = {}): Metadata {
  const seo = seoFor(content, r);
  if (!seo || r.kind === 'redirect') return {};
  const base = siteBaseUrl();
  const path = r.path;
  const canonical = seo.canonical ? abs(base, seo.canonical) : `${base}${path === '/' ? '/' : path}`;
  const og: ImageRef | undefined = seo.ogImage ?? content.seo.defaultOgImage;
  const noindex = opts.preview || seo.noindex || !content.seo.robots.indexingEnabled;
  const title = seo.title || content.seo.siteName;
  return {
    title: { absolute: title },
    description: seo.description || undefined,
    keywords: seo.keywords || undefined,
    alternates: { canonical },
    openGraph: {
      type: r.kind === 'post' ? 'article' : 'website',
      title,
      description: seo.description || undefined,
      url: canonical,
      siteName: content.seo.siteName,
      ...(og ? { images: [{ url: abs(base, og.src), width: og.width, height: og.height, alt: og.alt || title }] } : {}),
      ...(r.kind === 'post' ? { publishedTime: r.post.date } : {}),
    },
    twitter: {
      card: og ? 'summary_large_image' : 'summary',
      title,
      description: seo.description || undefined,
      ...(og ? { images: [abs(base, og.src)] } : {}),
    },
    robots: noindex ? { index: false, follow: !opts.preview, googleBot: { index: false, follow: !opts.preview } } : { index: true, follow: true },
  };
}
