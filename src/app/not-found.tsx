import type { Metadata } from 'next';
import Link from 'next/link';
import '@/components/site/site.css';
import { lato } from '@/components/site/fonts';
import { SiteShell } from '@/components/site/site-shell';
import { getLiveContent } from '@/lib/site/content';

export const metadata: Metadata = { title: 'Page Not Found', robots: { index: false, follow: true } };

export default async function NotFound() {
  const content = await getLiveContent();
  const ctx = { content, mode: 'live' as const, pageKey: '404' };
  return (
    <div className={lato.variable}>
      <SiteShell ctx={ctx} chrome={{ header: 'default', footer: 'default', mobilePhoneBar: false }}>
        <section className="gws-404">
          <h1>Page not found</h1>
          <p>Sorry, we couldn’t find that page. It may have moved.</p>
          <Link className="gws-btn gws-btn-navy" href="/">
            Back to the home page
          </Link>
        </section>
      </SiteShell>
    </div>
  );
}
