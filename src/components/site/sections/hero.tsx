import type { SectionOf } from '@/content/schema';
import { hrefFor, type RenderCtx } from '../types';
import { SiteImage } from '../site-image';

export function HeroSection({ section, ctx, first }: { section: SectionOf<'hero'>; ctx: RenderCtx; first: boolean }) {
  const d = section.data;
  const home = d.variant === 'home';
  const HeadingTag = first ? 'h1' : 'h2';
  return (
    <section
      className={home ? 'gws-hero gws-hero-home' : 'gws-hero'}
      data-section-id={section.id}
      style={{ minHeight: d.minHeight ? `${d.minHeight}px` : undefined, ['--gws-hero-top' as string]: `${d.contentTop ?? 98}px` }}
    >
      <div className={d.backgroundFit === 'width' ? 'gws-hero-bg gws-hero-bg-width' : 'gws-hero-bg'}>
        <SiteImage image={d.background} fill sizes="100vw" priority={first} alt="" />
      </div>
      <div className="gws-inner">
        <div className="gws-hero-row">
          <div className="gws-hero-text">
            <div className="gws-divider">
              <span />
            </div>
            <HeadingTag className="gws-hero-title">{d.heading}</HeadingTag>
            {d.subheading && <p className="gws-hero-sub">{d.subheading}</p>}
            {d.button && (
              <a className="gws-btn gws-btn-sky" href={hrefFor(ctx, d.button.href)}>
                {d.button.label}
              </a>
            )}
          </div>
          {home && d.badge && (
            <div className="gws-hero-badge-col">
              <a className="gws-badge" href={d.badge.href} target="_blank" rel="noopener noreferrer">
                <SiteImage image={d.badge.image} sizes="107px" />
                <strong>{d.badge.label}</strong>
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
