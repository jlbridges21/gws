import type { SectionOf, Testimonial } from '@/content/schema';
import { serviceAreaPath } from '@/content/paths';
import { hrefFor, type RenderCtx } from '../types';
import { RichText } from '../rich-text';
import { ImageSlider } from '../slider';
import { SiteImage } from '../site-image';
import { TestimonialCard } from '../testimonial-card';

export function RichTextSection({ section }: { section: SectionOf<'richText'> }) {
  const d = section.data;
  const intro = d.style === 'intro';
  return (
    <section className="gws-section" data-section-id={section.id}>
      <div className="gws-inner">
        <div className={`gws-col ${intro ? 'gws-intro' : ''}`} style={{ textAlign: d.align, paddingBottom: intro ? 10 : 10 }}>
          <h2 className={intro ? undefined : 'gws-h-title gws-upper'}>{d.heading}</h2>
          <RichText html={d.body} className={intro ? 'gws-intro-text' : 'gws-article-text'} />
        </div>
      </div>
    </section>
  );
}

export function TeamSection({ section }: { section: SectionOf<'team'> }) {
  const d = section.data;
  return (
    <section className="gws-section gws-tone-tint" data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-col" style={{ padding: '25px 5px 25px' }}>
          <h2 className="gws-h-title gws-center gws-upper">{d.heading}</h2>
        </div>
        <div className="gws-team-grid" style={{ paddingTop: 15 }}>
          {d.members.map((m) => (
            <div key={m.id}>
              <div className="gws-team-photo">
                <SiteImage image={m.photo} fill sizes="(max-width: 767px) 100vw, 555px" />
              </div>
              <RichText html={m.bio} className="gws-team-bio" />
            </div>
          ))}
        </div>
        {d.closing && <p className="gws-team-closing">{d.closing}</p>}
      </div>
    </section>
  );
}

function pick(ctx: RenderCtx, ids: string[]): Testimonial[] {
  return ids.map((id) => ctx.content.collections.testimonials.find((t) => t.id === id)).filter((t): t is Testimonial => !!t);
}

/** Splits reviews into columns in order, balancing by text length (keeps the original's column layout). */
function masonryColumns(items: Testimonial[], n: number): Testimonial[][] {
  const weight = (t: Testimonial) => t.quote.length + 150;
  const target = items.reduce((s, t) => s + weight(t), 0) / n;
  const cols: Testimonial[][] = [[]];
  let acc = 0;
  for (const t of items) {
    const remainingCols = n - cols.length;
    const cur = cols[cols.length - 1];
    if (cur.length && remainingCols > 0 && acc + weight(t) > target * 1.1) {
      cols.push([t]);
      acc = weight(t);
    } else {
      cur.push(t);
      acc += weight(t);
    }
  }
  return cols;
}

export function TestimonialsSection({ section, ctx }: { section: SectionOf<'testimonials'>; ctx: RenderCtx }) {
  const d = section.data;
  const items = pick(ctx, d.testimonialIds);
  return (
    <section className={`gws-section gws-tone-${d.tone}`} data-section-id={section.id}>
      <div className="gws-inner">
        {d.ratingText ? (
          <div className="gws-reviews-head gws-row">
            <div className="gws-col" style={{ flex: '1 1 auto' }}>
              <h2>{d.heading}</h2>
            </div>
            <p className="gws-col gws-reviews-rating">{d.ratingText}</p>
          </div>
        ) : (
          <div className="gws-col" style={{ paddingTop: 25, paddingBottom: 25 }}>
            <h2 className="gws-h-title gws-center">{d.heading}</h2>
            {d.subheading && <p className="gws-sub gws-center">{d.subheading}</p>}
          </div>
        )}
        {d.layout === 'masonry' ? (
          <div className="gws-masonry" style={{ padding: '15px 0' }}>
            {masonryColumns(items, 3).map((col, i) => (
              <div key={i}>
                {col.map((t) => (
                  <TestimonialCard key={t.id} t={t} />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="gws-reviews-row" style={{ padding: '15px 0' }}>
            {items.map((t) => (
              <div key={t.id}>
                <TestimonialCard t={t} />
              </div>
            ))}
          </div>
        )}
        {d.button && (
          <div className="gws-reviews-btn">
            <a className="gws-btn gws-btn-navy" href={hrefFor(ctx, d.button.href)} {...(/^https?:/.test(d.button.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              {d.button.label}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

export function ProjectsShowcaseSection({ section, ctx }: { section: SectionOf<'projectsShowcase'>; ctx: RenderCtx }) {
  const d = section.data;
  const t = d.testimonialId ? ctx.content.collections.testimonials.find((x) => x.id === d.testimonialId) : undefined;
  return (
    <section className="gws-section gws-tone-tint" data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-col gws-projects-head" style={{ paddingBottom: 40 }}>
          <h2>{d.heading}</h2>
          {d.subheading && <p>{d.subheading}</p>}
        </div>
        <div className="gws-row">
          <div className="gws-col gws-projects-slider">
            <div style={{ padding: 10 }}>
              <ImageSlider slides={d.images.map((i) => ({ src: i.src, alt: i.alt }))} height={750} sizes="(max-width: 767px) 100vw, 720px" label="Recent projects" />
            </div>
          </div>
          <div className="gws-col gws-projects-side">
            {t && <TestimonialCard t={t} />}
            {d.button && (
              <a className="gws-btn gws-btn-sky" href={hrefFor(ctx, d.button.href)}>
                {d.button.label}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function LogoStripSection({ section }: { section: SectionOf<'logoStrip'> }) {
  const d = section.data;
  return (
    <section className="gws-section gws-logos" data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-col" style={{ padding: '25px 5px 25px' }}>
          <h2>{d.heading}</h2>
        </div>
        <div className="gws-logos-grid" style={{ padding: '15px 0' }}>
          {d.logos.map((l, i) => (
            <div key={l.src + i}>
              <SiteImage image={l} sizes="360px" style={{ maxHeight: 175, width: 'auto', height: 'auto' }} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function GalleryGridSection({ section, ctx }: { section: SectionOf<'galleryGrid'>; ctx: RenderCtx }) {
  const all = ctx.content.collections.gallery;
  const items = section.data.itemIds.length ? section.data.itemIds.map((id) => all.find((g) => g.id === id)).filter((g) => !!g) : all;
  return (
    <section className="gws-section" data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-col" style={{ padding: '25px 5px 10px' }}>
          <div className="gws-gallery" style={{ ['--gws-gallery-cols' as string]: section.data.columns }}>
            {items.map((g) => (
              <figure key={g!.id}>
                <SiteImage image={g!.image} sizes="(max-width: 767px) 100vw, (max-width: 1023px) 33vw, 290px" />
                {g!.caption && <figcaption className="gws-caption">{g!.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function AreaTilesSection({ section, ctx }: { section: SectionOf<'areaTiles'>; ctx: RenderCtx }) {
  const areas = section.data.areaIds.map((id) => ctx.content.collections.serviceAreas.find((a) => a.id === id)).filter((a) => !!a && a.published);
  return (
    <section className="gws-section gws-tone-tint" data-section-id={section.id}>
      <div className="gws-inner">
        <div className="gws-col" style={{ padding: '10px 5px 45px' }}>
          <div className="gws-tiles">
            {areas.map((a) => (
              <a key={a!.id} className="gws-tile" href={hrefFor(ctx, serviceAreaPath(a!.slug))} aria-label={`Pressure Washing in ${a!.name} Mississippi`}>
                {a!.tileImage && <SiteImage image={a!.tileImage} fill sizes="300px" alt="" />}
                <span className="gws-tile-overlay">
                  <span className="gws-tile-name">{a!.name}</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
