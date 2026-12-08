import type { SectionOf } from '@/content/schema';
import { hrefFor, type RenderCtx } from '../types';
import { SiteImage } from '../site-image';

export function ImageCardsSection({ section, ctx }: { section: SectionOf<'imageCards'>; ctx: RenderCtx }) {
  const d = section.data;
  const display = d.headingStyle === 'display';
  return (
    <section className={`gws-section gws-tone-${d.tone} ${d.tone === 'charcoal' ? 'gws-cards-charcoal' : ''}`} data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-cards-head gws-col">
          {d.showDivider && (
            <div className="gws-divider">
              <span />
            </div>
          )}
          <h2 className={display ? 'gws-h-display' : 'gws-h-title gws-center'} style={d.tone === 'charcoal' ? { color: '#fff' } : undefined}>
            {d.heading}
          </h2>
          {d.subheading && <p className="gws-sub gws-center">{d.subheading}</p>}
        </div>
        <div className="gws-cards-grid">
          {d.items.map((img, i) => (
            <div key={img.src + i}>
              {img.href ? (
                <a href={hrefFor(ctx, img.href)}>
                  <SiteImage image={img} sizes="(max-width: 767px) 100vw, 360px" />
                </a>
              ) : (
                <SiteImage image={img} sizes="(max-width: 767px) 100vw, 360px" />
              )}
            </div>
          ))}
        </div>
        {d.button && (
          <div className="gws-cards-btn">
            <a className="gws-btn gws-btn-ink" href={hrefFor(ctx, d.button.href)}>
              {d.button.label}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
