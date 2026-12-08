import type { RenderCtx } from './types';
import { hrefFor } from './types';
import { HeaderMenu } from './header-menu';
import { PhoneIcon } from './icons';
import { SiteImage } from './site-image';

export function SiteHeader({ ctx, overlay = false, mobilePhoneBar = false }: { ctx: RenderCtx; overlay?: boolean; mobilePhoneBar?: boolean }) {
  const { navigation, business } = ctx.content;
  const nav = navigation.header;
  const items = nav.items.map((i) => ({ ...i, href: hrefFor(ctx, i.href), children: i.children.map((c) => ({ ...c, href: hrefFor(ctx, c.href) })) }));
  return (
    <>
      <header className={overlay ? 'gws-header gws-header-overlay' : 'gws-header'} data-section-id="site-header">
        <div className="gws-inner">
          <div className="gws-row">
            <div className="gws-col gws-header-nav-col">
              <div className="gws-header-bar">
                <a className="gws-logo" href={hrefFor(ctx, '/')} aria-label={`${business.name} home`}>
                  <SiteImage image={business.logo} sizes="101px" priority />
                </a>
                <HeaderMenu items={items} />
              </div>
            </div>
            <div className="gws-col gws-header-cta-col">
              <a className="gws-header-btn gws-header-btn-phone" href={nav.phoneButton.href}>
                <PhoneIcon />
                {nav.phoneButton.label}
              </a>
              <a className="gws-header-btn gws-header-btn-quote" href={hrefFor(ctx, nav.quoteButton.href)}>
                {nav.quoteButton.label}
              </a>
            </div>
          </div>
        </div>
      </header>
      {!overlay && mobilePhoneBar && (
        <div className="gws-mobile-phone">
          <a className="gws-header-btn gws-header-btn-phone" href={nav.phoneButton.href}>
            <PhoneIcon />
            {nav.phoneButton.label}
          </a>
        </div>
      )}
    </>
  );
}

/** The older header still used by the original blog listing pages. */
export function BlogHeader({ ctx }: { ctx: RenderCtx }) {
  const { navigation, business } = ctx.content;
  const nav = navigation.blogHeader;
  return (
    <header className="gws-blog-header" data-section-id="blog-header">
      <div className="gws-inner">
        <a className="gws-logo" href={hrefFor(ctx, '/')} aria-label={`${business.name} home`}>
          <SiteImage image={business.logo} sizes="111px" priority />
        </a>
        <HeaderMenu items={nav.items.map((l) => ({ label: l.label, href: hrefFor(ctx, l.href), children: [] }))} />
        <div className="gws-blog-ctas">
          <a href={nav.phoneButton.href}>
            <PhoneIcon /> {nav.phoneButton.label}
          </a>
          <a href={hrefFor(ctx, nav.ctaButton.href)}>{nav.ctaButton.label}</a>
        </div>
      </div>
    </header>
  );
}
