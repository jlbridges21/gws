import type { SectionOf } from '@/content/schema';
import { serviceAreaPath } from '@/content/paths';
import { hrefFor, type RenderCtx } from '../types';
import { RichText } from '../rich-text';

export function IntroAreaCardSection({ section, ctx }: { section: SectionOf<'introAreaCard'>; ctx: RenderCtx }) {
  const d = section.data;
  const areas = d.card.areaIds.map((id) => ctx.content.collections.serviceAreas.find((a) => a.id === id)).filter((a) => !!a && a.published);
  return (
    <section className="gws-section" data-section-id={section.id}>
      <div className="gws-intro-wrap">
        <div className="gws-row">
          <div className={d.textSize === 'md' ? 'gws-col gws-intro-left gws-intro-md' : 'gws-col gws-intro-left'}>
            {d.blocks.map((b, i) => (
              <div key={i}>
                {i > 0 && <div className="gws-intro-divider" />}
                <h2>{b.heading}</h2>
                <RichText html={b.body} className="gws-intro-body" />
              </div>
            ))}
          </div>
          <div className="gws-col gws-area-card">
            {d.card.mapEmbedUrl && (
              <iframe
                src={d.card.mapEmbedUrl}
                title="Map of the Garrett-Webb Solutions service area"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                style={{ height: d.card.mapHeight ?? 300 }}
              />
            )}
            <h2>{d.card.heading}</h2>
            <p className="gws-area-card-text">{d.card.text}</p>
            <ul className="gws-area-list">
              {areas.map((a) => (
                <li key={a!.id}>
                  - <a href={hrefFor(ctx, serviceAreaPath(a!.slug))}>{a!.name}</a>
                </li>
              ))}
            </ul>
            {d.card.button && (
              <a className="gws-btn gws-btn-sky" href={hrefFor(ctx, d.card.button.href)}>
                {d.card.button.label}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
