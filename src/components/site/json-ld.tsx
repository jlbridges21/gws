import type { SiteContent } from '@/content/schema';
import { serviceAreaPath } from '@/content/paths';

/** LocalBusiness structured data built ONLY from real business info in the content (no ratings/addresses invented). */
export function LocalBusinessJsonLd({ content, siteUrl }: { content: SiteContent; siteUrl: string }) {
  const b = content.business;
  const digits = b.phone.replace(/\D/g, '');
  const sameAs = [b.socials.facebook, b.socials.instagram, b.socials.youtube, b.socials.tiktok].filter((s): s is string => !!s);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    '@id': `${siteUrl}/#business`,
    name: b.name,
    legalName: b.legalName,
    url: `${siteUrl}/`,
    telephone: digits.length === 10 ? `+1-${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}` : b.phone,
    logo: new URL(b.logo.src, siteUrl).toString(),
    image: new URL((content.seo.defaultOgImage ?? b.logo).src, siteUrl).toString(),
    areaServed: content.collections.serviceAreas
      .filter((a) => a.published)
      .map((a) => ({ '@type': 'City', name: `${a.name}, ${a.state}`, url: `${siteUrl}${serviceAreaPath(a.slug)}` })),
  };
  if (sameAs.length) data.sameAs = sameAs;
  if (b.email) data.email = b.email;
  if (b.publicAddress) data.address = b.publicAddress;
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
