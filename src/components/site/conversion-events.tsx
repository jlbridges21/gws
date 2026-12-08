'use client';

import { useEffect } from 'react';

type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };

/** Sends "lead" (quote form saved) and "phone call" (tel: link tapped) conversions. No personal data. */
export function ConversionEvents({ ga, adsLead, adsCall, pixel }: { ga: boolean; adsLead: string | null; adsCall: string | null; pixel: boolean }) {
  useEffect(() => {
    const w = window as W;
    const onLead = (e: Event) => {
      const form = (e as CustomEvent<{ formKey?: string }>).detail?.formKey ?? 'quote';
      if (ga) w.gtag?.('event', 'generate_lead', { form_id: form });
      if (adsLead) w.gtag?.('event', 'conversion', { send_to: adsLead });
      if (pixel) w.fbq?.('track', 'Lead');
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="tel:"]');
      if (!a) return;
      if (ga) w.gtag?.('event', 'phone_call_click', { link_location: a.closest('header') ? 'header' : a.closest('footer') ? 'footer' : 'page' });
      if (adsCall) w.gtag?.('event', 'conversion', { send_to: adsCall });
      if (pixel) w.fbq?.('track', 'Contact');
    };
    window.addEventListener('gws:lead', onLead);
    document.addEventListener('click', onClick, true);
    return () => { window.removeEventListener('gws:lead', onLead); document.removeEventListener('click', onClick, true); };
  }, [ga, adsLead, adsCall, pixel]);
  return null;
}
