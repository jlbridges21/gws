import type { SectionOf, Testimonial } from '@/content/schema';
import { hrefFor, type RenderCtx } from '../types';
import { RichText } from '../rich-text';
import { ImageSlider } from '../slider';
import { SiteImage } from '../site-image';
import { TestimonialCard } from '../testimonial-card';

export function TextMediaSection({ section, ctx }: { section: SectionOf<'textMedia'>; ctx: RenderCtx }) {
  const d = section.data;
  const m = d.media;
  const cardClass = d.textCard === 'tint' ? 'gws-tm-card-tint' : d.textCard === 'navy' ? 'gws-tm-card-navy' : '';
  const textWidth = `${(((d.textWidth ?? 640) / 1170) * 100).toFixed(2)}%`;
  const testimonials = m.kind === 'testimonials' ? m.testimonialIds.map((id) => ctx.content.collections.testimonials.find((t) => t.id === id)).filter((t): t is Testimonial => !!t) : [];

  const text = (
    <div className={`gws-col gws-tm-text ${cardClass}`} style={{ flex: `0 0 ${textWidth}`, maxWidth: textWidth, justifyContent: d.textCard === 'none' ? 'center' : 'flex-start' }}>
      <h2 className={d.headingCase === 'upper' ? 'gws-upper' : undefined}>{d.heading}</h2>
      <RichText html={d.body} className={`gws-tm-body gws-tm-body-${d.bodySize} ${d.bodyFont === 'montserrat' ? 'gws-font-montserrat' : ''}`} />
    </div>
  );

  let media: React.ReactNode = null;
  if (m.kind === 'slider') {
    media = (
      <div className="gws-col gws-tm-media" style={{ flex: '1 1 0' }}>
        <div style={{ padding: 10 }}>
          <ImageSlider slides={m.images.map((i) => ({ src: i.src, alt: i.alt }))} height={500} sizes="(max-width: 767px) 100vw, 560px" label={`${d.heading} photos`} />
        </div>
        {m.button && (
          <a className="gws-btn gws-btn-sky" style={{ alignSelf: 'center' }} href={hrefFor(ctx, m.button.href)}>
            {m.button.label}
          </a>
        )}
      </div>
    );
  } else if (m.kind === 'testimonials') {
    media = (
      <div className="gws-col gws-tm-media gws-tm-media-testimonials" style={{ flex: '1 1 0', padding: '10px 5px' }}>
        {testimonials.slice(0, 1).map((t) => <TestimonialCard key={t.id} t={t} />)}
        {m.image && (
          <div style={{ padding: '0 10px' }}>
            <SiteImage image={m.image} sizes="(max-width: 767px) 100vw, 382px" />
          </div>
        )}
        {testimonials.slice(1).map((t) => <TestimonialCard key={t.id} t={t} />)}
      </div>
    );
  } else {
    media = (
      <div className="gws-col gws-tm-media" style={{ flex: '1 1 0', padding: '25px 5px' }}>
        <div className="gws-mosaic">
          {m.images.map((img, i) => (
            <figure key={img.src + i}>
              <SiteImage image={img} fill sizes="(max-width: 767px) 100vw, 270px" />
              {img.caption && <figcaption className="gws-caption">{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className={`gws-section gws-tone-${d.tone}`} data-section-id={section.id}>
      <div className="gws-inner">
        <div className={d.mediaPosition === 'left' ? 'gws-row gws-tm-row-left' : 'gws-row'} style={{ alignItems: 'stretch' }}>
          {d.mediaPosition === 'left' ? (
            <>
              {media}
              {text}
            </>
          ) : (
            <>
              {text}
              {media}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
