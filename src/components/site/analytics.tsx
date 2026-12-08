import Script from 'next/script';
import type { GoogleAdsSettings } from '@/lib/site/content';
import { ConversionEvents } from './conversion-events';

/**
 * Marketing tags — rendered ONLY on the live production website (never on the platform,
 * draft previews or staging). Reports two conversions: quote request submitted and phone tap.
 * No form contents or personal data are ever sent.
 */
export function Analytics({ measurementId, googleAds, metaPixelId }: { measurementId: string | null; googleAds?: GoogleAdsSettings | null; metaPixelId?: string | null }) {
  const ga = measurementId && /^G-[A-Z0-9]{4,16}$/.test(measurementId) ? measurementId : null;
  const ads = googleAds && /^AW-\d{6,12}$/.test(googleAds.conversionId) ? googleAds : null;
  const pixel = metaPixelId && /^\d{8,20}$/.test(metaPixelId) ? metaPixelId : null;
  if (!ga && !ads && !pixel) return null;
  const tagId = ga ?? ads!.conversionId;
  const safe = (v: string | null | undefined) => (v ?? '').replace(/[^A-Za-z0-9_-]/g, '');
  return (
    <>
      {(ga || ads) && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${tagId}`} strategy="afterInteractive" />
          <Script id="gws-gtag" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${ga ? `gtag('config','${ga}');` : ''}${ads ? `gtag('config','${ads.conversionId}');` : ''}`}
          </Script>
        </>
      )}
      {pixel && (
        <Script id="gws-meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
        </Script>
      )}
      <ConversionEvents
        ga={!!ga}
        adsLead={ads?.leadLabel ? `${ads.conversionId}/${safe(ads.leadLabel)}` : null}
        adsCall={ads?.callLabel ? `${ads.conversionId}/${safe(ads.callLabel)}` : null}
        pixel={!!pixel}
      />
    </>
  );
}
