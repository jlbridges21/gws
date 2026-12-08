import type { RenderCtx } from './types';
import { hrefFor } from './types';
import { FacebookIcon, InstagramIcon } from './icons';
import { SiteImage } from './site-image';

function Socials({ ctx }: { ctx: RenderCtx }) {
  const s = ctx.content.business.socials;
  return (
    <div className="gws-socials">
      {s.facebook && (
        <a href={s.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
          <FacebookIcon />
        </a>
      )}
      {s.instagram && (
        <a href={s.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
          <InstagramIcon />
        </a>
      )}
    </div>
  );
}

export function SiteFooter({ ctx, compact = false }: { ctx: RenderCtx; compact?: boolean }) {
  const { navigation, business, collections } = ctx.content;
  const f = navigation.footer;
  const services = f.serviceIds.map((id) => collections.services.find((s) => s.id === id)).filter((s) => !!s);
  const half = Math.ceil(services.length / 2);
  const first = services.slice(0, half);
  const second = services.slice(half);
  return (
    <footer className={compact ? 'gws-footer gws-footer-compact' : 'gws-footer'} data-section-id={compact ? 'secondary-footer' : 'site-footer'}>
      <div className="gws-inner">
        <div className="gws-row">
          <div className="gws-col gws-footer-logo">
            <SiteImage image={business.logo} sizes="125px" />
          </div>
          <div className="gws-col gws-footer-services">
            <h2>{f.servicesHeading}</h2>
            <p className="gws-footer-list">
              {first.map((s, i) => (
                <span key={s.id}>
                  {s.name}
                  {i < first.length - 1 && <br />}
                </span>
              ))}
            </p>
          </div>
          <div className="gws-col gws-footer-services2">
            {!compact && <h2 aria-hidden="true" style={{ height: 30 }} />}
            <p className="gws-footer-list">
              {second.map((s, i) => (
                <span key={s.id}>
                  {s.name}
                  {i < second.length - 1 && <br />}
                </span>
              ))}
            </p>
            {!compact && (
              <p className="gws-footer-list">
                {f.extraLinks.map((l) => (
                  <a key={l.href} href={hrefFor(ctx, l.href)}>
                    {l.label}
                  </a>
                ))}
              </p>
            )}
          </div>
          {!compact && (
            <div className="gws-col gws-footer-area">
              <h2>
                <a href={hrefFor(ctx, f.areaHeading.href)}>{f.areaHeading.label}</a>
              </h2>
              <p className="gws-footer-list">
                {f.areaLinks.map((l, i) => (
                  <span key={l.href}>
                    <a href={hrefFor(ctx, l.href)}>{l.label}</a>
                    {i < f.areaLinks.length - 1 && <br />}
                  </span>
                ))}
              </p>
            </div>
          )}
          <div className="gws-col gws-footer-book">
            <a className="gws-btn gws-btn-navy" href={hrefFor(ctx, f.bookButton.href)}>
              {f.bookButton.label}
            </a>
          </div>
          <div className="gws-col gws-footer-follow">
            <h2>{f.followHeading}</h2>
            <Socials ctx={ctx} />
          </div>
        </div>
        <p className="gws-copyright">{f.copyright}</p>
      </div>
    </footer>
  );
}
