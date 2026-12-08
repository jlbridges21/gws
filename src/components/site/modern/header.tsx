import Link from 'next/link';
import type { RenderCtx } from '../types';
import { hrefFor } from '../types';
import { SiteImage } from '../site-image';
import { Icon } from './icons';
import { ModernNav, MobileActionBar } from './header-client';

const telHref = (phone: string) => `tel:+1${phone.replace(/\D/g, '').slice(-10)}`;

export function ModernHeader({ ctx }: { ctx: RenderCtx }) {
  const nav = ctx.content.navigation.header;
  const b = ctx.content.business;
  const items = nav.items.map((i) => ({ label: titleCase(i.label), href: hrefFor(ctx, i.href), children: i.children.map((c) => ({ label: c.label, href: hrefFor(ctx, c.href) })) }));
  const quote = { label: 'Get a free quote', href: hrefFor(ctx, nav.quoteButton.href) };
  return (
    <>
      <header className="gm-header" data-gm-header>
        <div className="gm-wrap gm-header-row">
          <Link href={hrefFor(ctx, '/')} className="gm-brand" aria-label={`${b.name} home`}>
            <span className="gm-brand-logo"><SiteImage image={b.logo} sizes="56px" priority alt="" /></span>
            <span className="gm-brand-name">Garrett-Webb<span>Solutions</span></span>
          </Link>
          <ModernNav items={items} phone={{ label: b.phone, href: telHref(b.phone) }} quote={quote} />
          <div className="gm-header-actions">
            <a href={telHref(b.phone)} className="gm-header-phone"><Icon name="phone" size={18} /><span>{b.phone}</span></a>
            <Link href={quote.href} className="gm-btn gm-btn-primary gm-btn-sm">{quote.label}</Link>
          </div>
        </div>
      </header>
      <MobileActionBar phone={{ label: 'Call', href: telHref(b.phone) }} quote={{ label: 'Free quote', href: quote.href }} />
    </>
  );
}

function titleCase(s: string) {
  const t = s.trim();
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
}
