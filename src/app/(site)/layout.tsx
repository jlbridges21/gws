import type { Metadata } from 'next';
import '@/components/site/site.css';
import '@/components/site/modern/modern.css';
import { bricolage } from '@/components/site/modern/fonts';
import { lato } from '@/components/site/fonts';
import { Analytics } from '@/components/site/analytics';
import { LocalBusinessJsonLd } from '@/components/site/json-ld';
import { getLiveContent, getPublicSettings } from '@/lib/site/content';
import { siteBaseUrl } from '@/lib/site/metadata';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const [settings, content] = await Promise.all([getPublicSettings(), getLiveContent()]);
  return {
    applicationName: content.seo.siteName,
    icons: { icon: '/site-assets/brand/favicon.png', apple: '/site-assets/brand/favicon.png' },
    ...(settings.gscVerification ? { verification: { google: settings.gscVerification } } : {}),
  };
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, content] = await Promise.all([getPublicSettings(), getLiveContent()]);
  // Analytics only on the real production site, never on staging/preview/admin.
  const live = process.env.APP_ENV === 'production';
  return (
    <div className={`${lato.variable} ${bricolage.variable}`}>
      {children}
      <LocalBusinessJsonLd content={content} siteUrl={siteBaseUrl()} />
      {live && <Analytics measurementId={settings.gaMeasurementId} googleAds={settings.googleAds} metaPixelId={settings.metaPixelId} />}
    </div>
  );
}
