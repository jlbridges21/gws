import Link from 'next/link';
import type { ModernSection } from '@/content/modern';
import { serviceAreaPath, postPath, publishedPosts } from '@/content/paths';
import type { RenderCtx } from '../types';
import { hrefFor } from '../types';
import { SiteImage } from '../site-image';
import { RichText } from '../rich-text';
import { LeadForm } from '../lead-form';
import { formatPostDate } from '@/lib/site/dates';
import { CompareSlider } from './compare-slider';
import { GalleryWall } from './gallery-wall';
import { Icon, Stars } from './icons';
import { optimizedImg } from './optimized';
import { Rail } from './rail';

type S<T extends ModernSection['type']> = Extract<ModernSection, { type: T }>;
const telHref = (phone: string) => `tel:+1${phone.replace(/\D/g, '').slice(-10)}`;
const toneClass = (t?: string) => (t === 'navy' ? 'gm-tone-navy' : t === 'mist' ? 'gm-tone-mist' : 'gm-tone-white');

function Btn({ ctx, link, variant = 'primary', size }: { ctx: RenderCtx; link?: { label: string; href: string }; variant?: 'primary' | 'secondary' | 'ghost-light' | 'ghost-dark'; size?: 'lg' }) {
  if (!link?.label || !link.href) return null;
  const cls = `gm-btn gm-btn-${variant} ${size === 'lg' ? 'gm-btn-lg' : ''}`;
  if (/^(tel:|mailto:|https?:)/.test(link.href)) {
    return <a href={link.href} className={cls}>{link.href.startsWith('tel:') && <Icon name="phone" size={18} />}{link.label}</a>;
  }
  return <Link href={hrefFor(ctx, link.href)} className={cls}>{link.label}<Icon name="arrow" size={18} className="gm-btn-arrow" /></Link>;
}

function Head({ heading, intro, center, level = 2 }: { heading: string; intro?: string; center?: boolean; level?: 1 | 2 }) {
  const H = level === 1 ? 'h1' : 'h2';
  return (
    <div className={`gm-head ${center ? 'gm-head-center' : ''}`}>
      <H className="gm-h2">{heading}</H>
      {intro && <p className="gm-lede">{intro}</p>}
    </div>
  );
}

export function MHero({ s, ctx, first }: { s: S<'mHero'>; ctx: RenderCtx; first: boolean }) {
  const d = s.data;
  const H = first ? 'h1' : 'h2';
  if (d.variant === 'page') {
    return (
      <section className={`gm-hero gm-hero-page ${d.compact ? 'gm-hero-compact' : ''}`} data-section-id={s.id}>
        <SiteImage image={d.background} fill priority={first} sizes="100vw" className="gm-hero-bg" />
        <div className="gm-hero-shade" />
        <div className="gm-wrap gm-hero-page-inner gm-load">
          <H className="gm-h1">{d.heading}</H>
          {d.subheading && <p className="gm-hero-sub">{d.subheading}</p>}
          {(d.primary || d.secondary) && (
            <div className="gm-hero-actions">
              <Btn ctx={ctx} link={d.primary} size="lg" />
              <Btn ctx={ctx} link={d.secondary} variant="ghost-light" size="lg" />
            </div>
          )}
        </div>
      </section>
    );
  }
  return (
    <section className="gm-hero gm-hero-home" data-section-id={s.id}>
      <SiteImage image={d.background} fill priority={first} sizes="100vw" className="gm-hero-bg" />
      <div className="gm-hero-shade" />
      <div className="gm-wrap gm-hero-grid">
        <div className="gm-hero-copy gm-load">
          <p className="gm-hero-rating"><Stars size={15} /> <span>5-star rated on Google</span></p>
          <H className="gm-h1 gm-h1-xl">{d.heading}</H>
          {d.subheading && <p className="gm-hero-sub">{d.subheading}</p>}
          <div className="gm-hero-actions">
            <Btn ctx={ctx} link={d.primary} size="lg" />
            <Btn ctx={ctx} link={d.secondary} variant="ghost-light" size="lg" />
          </div>
          {d.trust.length > 0 && (
            <ul className="gm-trust">{d.trust.map((t) => <li key={t}><Icon name="check" size={16} />{t}</li>)}</ul>
          )}
        </div>
        {d.compare && (
          <figure className="gm-hero-compare gm-load-late">
            <CompareSlider image={d.compare} sweep priority />
            <figcaption><Icon name="arrow" size={14} /> Drag the handle to see the difference</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}

export function MServices({ s, ctx }: { s: S<'mServices'>; ctx: RenderCtx }) {
  const d = s.data;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <div className="gm-head-row">
          <Head heading={d.heading} intro={d.intro} />
          <Btn ctx={ctx} link={d.button} variant="secondary" />
        </div>
        <ul className={`gm-services ${d.items.length === 5 ? 'gm-services-bento' : ''}`}>
          {d.items.map((it, i) => {
            const feature = d.items.length === 5 && i === 0;
            const inner = (
              <>
                <span className="gm-service-media">
                  {it.afterOnly
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <span className="gm-after"><img {...optimizedImg(it.image.src, { width: it.image.width, height: it.image.height, sizes: feature ? '(max-width: 900px) 200vw, 100vw' : '(max-width: 900px) 200vw, 66vw' })} alt={it.image.alt} loading="lazy" decoding="async" /></span>
                    : <SiteImage image={it.image} fill sizes={feature ? '(max-width: 900px) 100vw, 50vw' : '(max-width: 900px) 100vw, 33vw'} />}
                </span>
                <span className="gm-service-body">
                  <span className="gm-service-title">{it.title}</span>
                  <span className="gm-service-text">{it.text}</span>
                  {it.href && <span className="gm-service-more">Learn more <Icon name="arrow" size={16} /></span>}
                </span>
              </>
            );
            return (
              <li key={it.id} className={feature ? 'gm-service gm-service-feature' : 'gm-service'}>
                {it.href ? <Link href={hrefFor(ctx, it.href)}>{inner}</Link> : <div>{inner}</div>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function MSplit({ s, ctx }: { s: S<'mSplit'>; ctx: RenderCtx }) {
  const d = s.data;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className={`gm-wrap gm-split ${d.imageSide === 'left' ? 'gm-split-left' : ''}`}>
        <div className="gm-split-copy">
          <h2 className="gm-h2">{d.heading}</h2>
          <RichText html={d.body} className="gm-prose" />
          {d.bullets.length > 0 && <ul className="gm-checks">{d.bullets.map((b) => <li key={b}><Icon name="check" size={18} />{b}</li>)}</ul>}
          <Btn ctx={ctx} link={d.button} />
        </div>
        <div className="gm-split-media">
          {d.compare ? <CompareSlider image={d.compare} /> : d.image ? <span className="gm-split-photo"><SiteImage image={d.image} sizes="(max-width: 900px) 100vw, 560px" /></span> : null}
        </div>
      </div>
    </section>
  );
}

export function MProcess({ s, ctx }: { s: S<'mProcess'>; ctx: RenderCtx }) {
  const d = s.data;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <Head heading={d.heading} intro={d.intro} center />
        <ol className="gm-steps">
          {d.steps.map((st, i) => (
            <li key={st.title} className="gm-step">
              <span className="gm-step-num" aria-hidden>{i + 1}</span>
              <h3>{st.title}</h3>
              <p>{st.text}</p>
            </li>
          ))}
        </ol>
        {d.button && <div className="gm-center gm-mt"><Btn ctx={ctx} link={d.button} size="lg" /></div>}
      </div>
    </section>
  );
}

export function MBeforeAfter({ s, ctx }: { s: S<'mBeforeAfter'>; ctx: RenderCtx }) {
  const d = s.data;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <div className="gm-head-row">
          <Head heading={d.heading} intro={d.intro} />
          <Btn ctx={ctx} link={d.button} variant="secondary" />
        </div>
      </div>
      <Rail label={`${d.heading} — scroll for more`}>
        {d.items.map((it) => (
          <figure key={it.src} className="gm-rail-item">
            <CompareSlider image={it} showCaption={false} />
            {it.caption && <figcaption>{it.caption}</figcaption>}
          </figure>
        ))}
      </Rail>
    </section>
  );
}

export function MReviews({ s, ctx }: { s: S<'mReviews'>; ctx: RenderCtx }) {
  const d = s.data;
  const all = ctx.content.collections.testimonials;
  const list = d.testimonialIds.map((id) => all.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t);
  if (!list.length) return null;
  const [lead, ...rest] = list;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <div className="gm-head-row">
          <Head heading={d.heading} intro={d.intro} />
          <div className="gm-head-actions">
            <GoogleBadge ctx={ctx} />
            <Btn ctx={ctx} link={d.button} variant="secondary" />
          </div>
        </div>
        <div className="gm-reviews">
          <blockquote className={`gm-review gm-review-lead ${lead.quote.length > 420 ? 'gm-review-lead-long' : ''}`}>
            <Stars n={lead.rating} size={20} />
            <p>“{lead.quote}”</p>
            <footer>{lead.author}</footer>
          </blockquote>
          <div className="gm-review-stack">
            {rest.map((t) => (
              <blockquote key={t.id} className="gm-review">
                <Stars n={t.rating} />
                <p>“{t.quote}”</p>
                <footer>{t.author}</footer>
              </blockquote>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Rating badge linking to the Google reviews (numbers match the public Google profile). */
export function GoogleBadge({ ctx }: { ctx: RenderCtx }) {
  const href = ctx.content.business.socials.google;
  const inner = (<><Stars size={16} /><span><strong>5.0 on Google</strong><small>100+ reviews</small></span></>);
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" className="gm-gbadge">{inner}</a> : <span className="gm-gbadge">{inner}</span>;
}

export function MAreas({ s, ctx }: { s: S<'mAreas'>; ctx: RenderCtx }) {
  const d = s.data;
  const all = ctx.content.collections.serviceAreas;
  const areas = d.areaIds.map((id) => all.find((a) => a.id === id)).filter((a): a is NonNullable<typeof a> => !!a && a.published);
  const locals = ctx.content.collections.localServices.filter((l) => l.published && l.serviceKey === d.serviceKey);
  const areaHref = (a: (typeof areas)[number]) => {
    const l = d.serviceKey ? locals.find((x) => x.areaId === a.id) : undefined;
    return l ? `/${l.slug}` : serviceAreaPath(a.slug);
  };
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className={`gm-wrap ${d.mapEmbedUrl ? 'gm-areas-grid' : ''}`}>
        <div>
          <Head heading={d.heading} intro={d.intro} />
          <ul className="gm-areas">
            {areas.map((a) => (
              <li key={a.id}>
                <Link href={hrefFor(ctx, areaHref(a))}>
                  <span className="gm-area-photo">{(a.tileImage ?? a.hero.background) && <SiteImage image={a.tileImage ?? a.hero.background} fill sizes="200px" />}</span>
                  <span className="gm-area-name"><Icon name="pin" size={16} />{a.name}, {a.state}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Btn ctx={ctx} link={d.button} variant="secondary" />
        </div>
        {d.mapEmbedUrl && (
          <div className="gm-map">
            <iframe src={d.mapEmbedUrl} title="Map of the Garrett-Webb Solutions service area" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        )}
      </div>
    </section>
  );
}

export function MFaq({ s }: { s: S<'mFaq'> }) {
  const d = s.data;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: d.items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
  }).replace(/</g, '\\u003c');
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap gm-faq-grid">
        <Head heading={d.heading} intro={d.intro} />
        <div className="gm-faq">
          {d.items.map((i) => (
            <details key={i.q}>
              <summary><span>{i.q}</span><span className="gm-faq-icon" aria-hidden /></summary>
              <p>{i.a}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
    </section>
  );
}

export function MCta({ s, ctx }: { s: S<'mCta'>; ctx: RenderCtx }) {
  const d = s.data;
  const key = d.formKey ?? 'quick_quote';
  const form = ctx.content.forms[key];
  const b = ctx.content.business;
  return (
    <section className="gm-section gm-cta" data-section-id={s.id} id="quote">
      <div className="gm-wrap gm-cta-grid">
        <div className="gm-cta-copy">
          {d.image && <span className="gm-cta-photo"><SiteImage image={d.image} fill sizes="(max-width: 900px) 100vw, 45vw" /></span>}
          <div className="gm-cta-text">
            <h2 className="gm-h2">{d.heading}</h2>
            {d.text && <p className="gm-lede">{d.text}</p>}
            {d.points.length > 0 && <ul className="gm-checks gm-checks-light">{d.points.map((p) => <li key={p}><Icon name="check" size={18} />{p}</li>)}</ul>}
            <a href={telHref(b.phone)} className="gm-cta-phone"><Icon name="phone" size={22} /><span><small>Prefer to talk?</small>{b.phone}</span></a>
          </div>
        </div>
        <div className="gm-form-card">
          {form ? <div className="gm-form"><LeadForm formKey={key} form={form} mode={ctx.mode} variant="wide" /></div> : <p>This form is not available.</p>}
        </div>
      </div>
    </section>
  );
}

export function MFeatures({ s }: { s: S<'mFeatures'> }) {
  const d = s.data;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <Head heading={d.heading} intro={d.intro} />
        <ul className="gm-features">
          {d.items.map((f) => (
            <li key={f.title}>
              <span className="gm-feature-icon"><Icon name={f.icon} size={24} /></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function MTeam({ s }: { s: S<'mTeam'> }) {
  const d = s.data;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <Head heading={d.heading} intro={d.intro} />
        <ul className="gm-team">
          {d.members.map((m) => (
            <li key={m.name}>
              <span className="gm-team-photo"><SiteImage image={m.photo} fill sizes="(max-width: 700px) 100vw, 360px" /></span>
              <div>
                <h3>{m.name}</h3>
                <p className="gm-team-role">{m.role}</p>
                <p>{m.bio}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function MLogos({ s }: { s: S<'mLogos'> }) {
  return (
    <section className="gm-section gm-logos-band" data-section-id={s.id}>
      <div className="gm-wrap gm-logos">
        <p>{s.data.heading}</p>
        <ul>{s.data.logos.map((l) => <li key={l.src}><SiteImage image={l} sizes="200px" /></li>)}</ul>
      </div>
    </section>
  );
}

export function MGallery({ s, ctx }: { s: S<'mGallery'>; ctx: RenderCtx }) {
  const d = s.data;
  const all = ctx.content.collections.gallery;
  const items = d.itemIds.length ? d.itemIds.map((id) => all.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g) : all;
  return (
    <section className="gm-section gm-tone-white" data-section-id={s.id}>
      <div className="gm-wrap">
        <Head heading={d.heading} intro={d.intro} />
        {d.compares.length > 0 && (
          <div className="gm-compare-grid">
            {d.compares.map((c) => <figure key={c.src}><CompareSlider image={c} showCaption={false} />{c.caption && <figcaption>{c.caption}</figcaption>}</figure>)}
          </div>
        )}
        {items.length > 0 && <GalleryWall items={items.map((g) => ({ id: g.id, src: g.image.src, alt: g.image.alt || g.caption || 'Project photo', width: g.image.width, height: g.image.height, caption: g.caption }))} />}
      </div>
    </section>
  );
}

export function MPosts({ s, ctx }: { s: S<'mPosts'>; ctx: RenderCtx }) {
  const d = s.data;
  const all = publishedPosts(ctx.content);
  const picked = d.postSlugs.map((slug) => all.find((p) => p.slug === slug)).filter((p): p is NonNullable<typeof p> => !!p);
  const posts = (picked.length ? picked : all).slice(0, d.limit);
  if (!posts.length) return null;
  return (
    <section className={`gm-section ${toneClass(d.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap">
        <div className="gm-head-row">
          <Head heading={d.heading} intro={d.intro} />
          <Btn ctx={ctx} link={d.button} variant="secondary" />
        </div>
        <PostCards ctx={ctx} posts={posts} />
      </div>
    </section>
  );
}

export function PostCards({ ctx, posts }: { ctx: RenderCtx; posts: ReturnType<typeof publishedPosts> }) {
  const cats = ctx.content.collections.categories;
  return (
    <ul className="gm-posts">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={hrefFor(ctx, postPath(p.slug))}>
            <span className="gm-post-media"><SiteImage image={p.coverImage} fill sizes="(max-width: 700px) 100vw, 380px" /></span>
            <span className="gm-post-meta">{cats.find((c) => c.id === p.categoryId)?.name ?? 'Article'} <span aria-hidden>/</span> {formatPostDate(p.date)}</span>
            <span className="gm-post-title">{p.title}</span>
            <span className="gm-post-excerpt">{p.excerpt}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function MText({ s }: { s: S<'mText'> }) {
  return (
    <section className={`gm-section ${toneClass(s.data.tone)}`} data-section-id={s.id}>
      <div className="gm-wrap gm-narrow">
        <h2 className="gm-h2">{s.data.heading}</h2>
        <RichText html={s.data.body} className="gm-prose" />
      </div>
    </section>
  );
}

export function MContact({ s, ctx, first }: { s: S<'mContact'>; ctx: RenderCtx; first: boolean }) {
  const d = s.data;
  const b = ctx.content.business;
  const form = ctx.content.forms[d.formKey] ?? ctx.content.forms.quick_quote;
  const H = first ? 'h1' : 'h2';
  const digits = b.phone.replace(/\D/g, '').slice(-10);
  return (
    <section className="gm-contact" data-section-id={s.id} id="quote">
      {d.background && <SiteImage image={d.background} fill priority={first} sizes="100vw" className="gm-contact-bg" />}
      <div className="gm-wrap gm-contact-grid">
        <div className="gm-contact-info gm-load">
          <p className="gm-hero-rating"><Stars size={15} /> <span>5.0 on Google · 100+ reviews</span></p>
          <H className="gm-h1">{d.heading}</H>
          {d.intro && <p className="gm-hero-sub">{d.intro}</p>}
          <div className="gm-contact-ways">
            <a href={telHref(b.phone)} className="gm-contact-way"><span className="gm-contact-way-icon"><Icon name="phone" size={22} /></span><span><small>Call us</small><strong>{b.phone}</strong></span></a>
            <a href={`sms:+1${digits}`} className="gm-contact-way"><span className="gm-contact-way-icon"><Icon name="chat" size={22} /></span><span><small>Text photos for a fast ballpark</small><strong>{b.phone}</strong></span></a>
          </div>
          {d.steps.length > 0 && (
            <div className="gm-contact-next">
              <h2>What happens next</h2>
              <ol>{d.steps.map((st, i) => <li key={st.title}><span className="gm-step-num" aria-hidden>{i + 1}</span><div><strong>{st.title}</strong><p>{st.text}</p></div></li>)}</ol>
            </div>
          )}
          {d.points.length > 0 && <ul className="gm-checks gm-checks-light">{d.points.map((p) => <li key={p}><Icon name="check" size={18} />{p}</li>)}</ul>}
        </div>
        <div className="gm-contact-form gm-load-late">
          <div className="gm-form-card">
            <h2 className="gm-contact-form-title">{d.formHeading}</h2>
            <p className="gm-contact-form-sub">Takes about a minute. Only name, phone and email are required.</p>
            {form ? <div className="gm-form"><LeadForm formKey={ctx.content.forms[d.formKey] ? d.formKey : 'quick_quote'} form={form} mode={ctx.mode} variant="wide" /></div> : <p>This form is not available.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function renderModernSection(s: ModernSection, ctx: RenderCtx, first: boolean) {
  switch (s.type) {
    case 'mHero': return <MHero s={s} ctx={ctx} first={first} />;
    case 'mServices': return <MServices s={s} ctx={ctx} />;
    case 'mSplit': return <MSplit s={s} ctx={ctx} />;
    case 'mProcess': return <MProcess s={s} ctx={ctx} />;
    case 'mBeforeAfter': return <MBeforeAfter s={s} ctx={ctx} />;
    case 'mReviews': return <MReviews s={s} ctx={ctx} />;
    case 'mAreas': return <MAreas s={s} ctx={ctx} />;
    case 'mFaq': return <MFaq s={s} />;
    case 'mCta': return <MCta s={s} ctx={ctx} />;
    case 'mFeatures': return <MFeatures s={s} />;
    case 'mTeam': return <MTeam s={s} />;
    case 'mLogos': return <MLogos s={s} />;
    case 'mGallery': return <MGallery s={s} ctx={ctx} />;
    case 'mPosts': return <MPosts s={s} ctx={ctx} />;
    case 'mText': return <MText s={s} />;
    case 'mContact': return <MContact s={s} ctx={ctx} first={first} />;
  }
}
