import Link from 'next/link';
import type { ImageRef, LocalService, Page, Post, ServiceArea } from '@/content/schema';
import { categoryPath, publishedPosts, serviceAreaPath, tagPath } from '@/content/paths';
import { pageEntries, SERVICE_PAGE_KEYS } from '@/content/schema';
import { siteBaseUrl } from '@/lib/site/metadata';
import { formatPostDate } from '@/lib/site/dates';
import type { RenderCtx } from '../types';
import { hrefFor } from '../types';
import { SiteImage } from '../site-image';
import { RichText } from '../rich-text';
import { LeadForm } from '../lead-form';
import { Icon, Stars } from './icons';
import { GoogleBadge, PostCards } from './sections';
import { CompareSlider } from './compare-slider';
import { Rail } from './rail';
import { optimizedImg } from './optimized';

const ld = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

const telHref = (phone: string) => `tel:+1${phone.replace(/\D/g, '').slice(-10)}`;

export function Crumbs({ ctx, items }: { ctx: RenderCtx; items: { label: string; href?: string }[] }) {
  const base = siteBaseUrl();
  const schema = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.label, ...(i.href ? { item: `${base}${i.href === '/' ? '/' : i.href}` } : {}) })),
  };
  return (
    <nav aria-label="Breadcrumb" className="gm-crumbs">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(schema) }} />
      <ol>
        {items.map((i, n) => (
          <li key={i.label}>{i.href && n < items.length - 1 ? <Link href={hrefFor(ctx, i.href)}>{i.label}</Link> : <span aria-current="page">{i.label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}

function QuoteAside({ ctx, heading }: { ctx: RenderCtx; heading: string }) {
  const b = ctx.content.business;
  return (
    <aside className="gm-aside">
      <div className="gm-aside-card">
        <Stars size={16} />
        <h2>{heading}</h2>
        <p>Free quotes, honest pricing and results we stand behind.</p>
        <Link href={hrefFor(ctx, ctx.content.pages.contact.path)} className="gm-btn gm-btn-primary">Get a free quote</Link>
        <a href={telHref(b.phone)} className="gm-btn gm-btn-ghost-dark"><Icon name="phone" size={18} /> {b.phone}</a>
      </div>
    </aside>
  );
}

type ServiceLink = { key: string; label: string; href: string; text: string; icon: string; image?: ImageRef; afterOnly?: boolean };

/** Links to the dedicated service pages this version has (website 2.0). With `areaId`, links go to that city's version of a service when one exists. */
export function servicePageLinks(ctx: RenderCtx, areaId?: string): ServiceLink[] {
  const c = ctx.content;
  // Card photos are single shots (not before/after pairs) so every card reads cleanly.
  const photo = (src: string, alt: string, width = 1400, height = 1050): ImageRef => ({ src, alt, width, height });
  const pair = (id: string, alt: string): ImageRef => ({ src: `/site-assets/gallery/project-${id}.jpg`, alt, width: 1400, height: 1200 });
  const meta: Record<string, { text: string; icon: string; image?: ImageRef; afterOnly?: boolean }> = {
    houseWashing: { text: 'Soft washing for vinyl, brick and painted siding.', icon: 'home', image: photo('/site-assets/heroes/residential-house-washing.jpg', 'House washing in progress', 1050, 1400) },
    roofCleaning: { text: 'Black streaks, algae and moss removed safely.', icon: 'shield', image: pair('954008', 'Roof after soft washing'), afterOnly: true },
    concreteCleaning: { text: 'Driveways, sidewalks, patios and pool decks.', icon: 'sparkle', image: pair('17fd87', 'Driveway after cleaning'), afterOnly: true },
    deckFenceCleaning: { text: 'Wood and vinyl decks, docks and fences.', icon: 'leaf', image: pair('abab2a', 'Dock deck after cleaning'), afterOnly: true },
    gutterCleaning: { text: 'Clogged gutters cleared, outsides brightened.', icon: 'droplet', image: photo('/site-assets/heroes/roof-washing-lift.jpg', 'Crew working along a roofline from a lift') },
    fleetWashing: { text: 'Trucks, trailers and equipment washed on site.', icon: 'truck', image: photo('/site-assets/heroes/service-area-truck-trailer.jpg', 'Wash truck and trailer', 1050, 1400) },
    parkingLotCleaning: { text: 'Sidewalks, lots, drive-thrus and gum removal.', icon: 'badge', image: pair('60bade', 'Commercial entrance after cleaning'), afterOnly: true },
  };
  const heroImage = (p: Page): ImageRef | undefined => {
    const h = p.sections.find((x) => x.type === 'mHero');
    return h && h.type === 'mHero' ? h.data.background : undefined;
  };
  const out: ServiceLink[] = pageEntries(c)
    .filter(([k]) => (SERVICE_PAGE_KEYS as readonly string[]).includes(k))
    .map(([k, p]) => {
      const local = areaId ? c.collections.localServices.find((l) => l.published && l.serviceKey === k && l.areaId === areaId) : undefined;
      return { key: k, label: p.title, href: local ? `/${local.slug}` : p.path, text: meta[k]?.text ?? '', icon: meta[k]?.icon ?? 'sparkle', image: meta[k]?.image ?? heroImage(p), afterOnly: meta[k]?.afterOnly };
    });
  if (out.length) {
    const com = c.pages.commercial;
    out.push({ key: 'commercial', label: 'Commercial pressure washing', href: com.path, text: 'Storefronts, churches, schools and offices.', icon: 'home', image: photo('/site-assets/commercial/church-campus.webp', 'Church campus after pressure washing', 1512, 666) });
  }
  return out;
}

/** Before/after photos already curated on the home page (reused on city pages). */
function featuredCompares(ctx: RenderCtx) {
  for (const s of ctx.content.pages.home.sections) if (s.type === 'mBeforeAfter' && !s.hidden) return s.data.items;
  return [];
}

const STEPS = [
  { title: 'Request your free quote', text: 'Use the form, call, or text a few photos. We can often give you a ballpark the same day.' },
  { title: 'We confirm and schedule', text: 'We confirm the details, come take a look if needed, and book a time that suits you.' },
  { title: 'We clean. You enjoy.', text: 'We show up on time, protect your landscaping and leave the property looking new.' },
];

function splitBlock(html: string): { heading: string; body: string } {
  const m = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/i.exec(html);
  if (!m) return { heading: '', body: html };
  return { heading: m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim(), body: html.replace(m[0], '') };
}

function FaqBlock({ heading, items, tone = 'white' }: { heading: string; items: { q: string; a: string }[]; tone?: 'white' | 'mist' }) {
  if (!items.length) return null;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })) };
  return (
    <section className={`gm-section gm-tone-${tone}`}>
      <div className="gm-wrap gm-faq-grid">
        <div className="gm-head"><h2 className="gm-h2">{heading}</h2><p className="gm-lede">Straight answers to what people ask us most.</p></div>
        <div className="gm-faq">{items.map((i) => <details key={i.q}><summary><span>{i.q}</span><span className="gm-faq-icon" aria-hidden /></summary><p>{i.a}</p></details>)}</div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(faqLd) }} />
    </section>
  );
}

function QuoteBand({ ctx, heading }: { ctx: RenderCtx; heading: string }) {
  const c = ctx.content;
  const form = c.forms.quick_quote;
  return (
    <section className="gm-section gm-cta" id="quote">
      <div className="gm-wrap gm-cta-grid">
        <div className="gm-cta-copy">
          <div className="gm-cta-text">
            <h2 className="gm-h2">{heading}</h2>
            <p className="gm-lede">Send a few details and we’ll get back to you quickly — no sales pressure, just answers.</p>
            <ul className="gm-checks gm-checks-light">{['Free, no-obligation quotes', 'Fully insured, locally owned', 'Results we stand behind'].map((p) => <li key={p}><Icon name="check" size={18} />{p}</li>)}</ul>
            <a href={telHref(c.business.phone)} className="gm-cta-phone"><Icon name="phone" size={22} /><span><small>Prefer to talk?</small>{c.business.phone}</span></a>
          </div>
        </div>
        <div className="gm-form-card">{form && <div className="gm-form"><LeadForm formKey="quick_quote" form={form} mode={ctx.mode} variant="wide" /></div>}</div>
      </div>
    </section>
  );
}

function ResultsRail({ ctx, heading, items }: { ctx: RenderCtx; heading: string; items: ReturnType<typeof featuredCompares> }) {
  if (!items.length) return null;
  return (
    <section className="gm-section gm-tone-white">
      <div className="gm-wrap"><div className="gm-head-row"><div className="gm-head"><h2 className="gm-h2">{heading}</h2><p className="gm-lede">Drag any photo to compare before and after.</p></div><Link href={hrefFor(ctx, ctx.content.pages.gallery.path)} className="gm-btn gm-btn-secondary">See our work<Icon name="arrow" size={18} className="gm-btn-arrow" /></Link></div></div>
      <Rail label="Before and after photos — scroll for more">
        {items.map((it) => <figure key={it.src} className="gm-rail-item"><CompareSlider image={it} showCaption={false} />{it.caption && <figcaption>{it.caption}</figcaption>}</figure>)}
      </Rail>
    </section>
  );
}

function ReviewsBand({ ctx, heading, exclude, tone = 'mist' }: { ctx: RenderCtx; heading: string; exclude: string[]; tone?: 'white' | 'mist' }) {
  const names = exclude.map((n) => n.toLowerCase());
  const reviews = ctx.content.collections.testimonials.filter((t) => !names.some((n) => t.quote.toLowerCase().includes(n))).slice(0, 3);
  if (!reviews.length) return null;
  return (
    <section className={`gm-section gm-tone-${tone}`}>
      <div className="gm-wrap">
        <div className="gm-head-row"><div className="gm-head"><h2 className="gm-h2">{heading}</h2></div><GoogleBadge ctx={ctx} /></div>
        <div className="gm-review-row">{reviews.map((t) => <blockquote key={t.id} className="gm-review"><Stars n={t.rating} /><p>“{t.quote}”</p><footer>{t.author}</footer></blockquote>)}</div>
      </div>
    </section>
  );
}

function ServiceCards({ ctx, services, city }: { ctx: RenderCtx; services: ServiceLink[]; city?: string }) {
  return (
    <ul className="gm-svc-cards">
      {services.map((sv) => (
        <li key={sv.key}>
          <Link href={hrefFor(ctx, sv.href)}>
            <span className="gm-svc-card-media">{sv.image && (sv.afterOnly
              // eslint-disable-next-line @next/next/no-img-element
              ? <span className="gm-after"><img {...optimizedImg(sv.image.src, { width: sv.image.width, height: sv.image.height, sizes: '(max-width: 700px) 200vw, 760px' })} alt={sv.image.alt} loading="lazy" decoding="async" /></span>
              : <SiteImage image={sv.image} fill sizes="(max-width: 700px) 100vw, 380px" />)}<span className="gm-svc-card-icon"><Icon name={sv.icon} size={20} /></span></span>
            <span className="gm-svc-card-body"><strong>{sv.label}{city ? ` in ${city}` : ''}</strong><small>{sv.text}</small><span className="gm-service-more">Learn more <Icon name="arrow" size={16} /></span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ModernServiceArea({ area, ctx }: { area: ServiceArea; ctx: RenderCtx }) {
  const c = ctx.content;
  const others = c.collections.serviceAreas.filter((a) => a.published && a.id !== area.id);
  const services = servicePageLinks(ctx, area.id);
  const compares = featuredCompares(ctx).slice(0, 6);
  const photo = area.tileImage ?? area.intro.image ?? area.hero.background;
  // The old pages repeat the services list and reviews inside their text — those have their own sections now.
  const blocks = area.blocks
    .map((b) => ({ id: b.id, ...splitBlock(b.html), noteHtml: b.noteHtml }))
    .filter((b) => !/services|saying|reviews|quote/i.test(b.heading));
  const base = siteBaseUrl();
  const serviceLd = {
    '@context': 'https://schema.org', '@type': 'Service', serviceType: 'Pressure washing',
    name: `Pressure washing in ${area.name}, ${area.state}`, provider: { '@id': `${base}/#business` },
    areaServed: { '@type': 'City', name: `${area.name}, ${area.state}` }, url: `${base}${serviceAreaPath(area.slug)}`,
  };
  const serviceNames = services.map((sv) => sv.label.toLowerCase());
  const faq = [
    { q: `What exterior cleaning services do you offer in ${area.name}?`, a: `In ${area.name} we offer ${serviceNames.slice(0, -1).join(', ')} and ${serviceNames.at(-1) ?? 'commercial pressure washing'} — for homes, rentals, churches and businesses.` },
    { q: `How do I get a quote in ${area.name}?`, a: `Fill out the quote form, call ${c.business.phone}, or text a few photos to the same number. Quotes are always free, and with photos we can often give you a ballpark the same day.` },
    { q: 'Are you insured?', a: 'Yes. Garrett-Webb Solutions is fully insured, and every job is done by our own trained crew.' },
    { q: `Is pressure washing safe for my ${area.name} home?`, a: 'Yes, when it’s done right. We soft wash siding and roofs with low pressure and save higher pressure for concrete and other hard surfaces, and we rinse your plants before and after.' },
  ];
  return (
    <>
      <section className="gm-hero gm-hero-page gm-hero-area" data-section-id="area-hero">
        <SiteImage image={area.hero.background} fill priority sizes="100vw" className="gm-hero-bg" />
        <div className="gm-hero-shade" />
        <div className="gm-wrap gm-hero-page-inner gm-load">
          <Crumbs ctx={ctx} items={[{ label: 'Home', href: '/' }, { label: 'Service area', href: c.pages.serviceArea.path }, { label: `${area.name}, ${area.state}` }]} />
          <h1 className="gm-h1">{area.hero.heading}</h1>
          <p className="gm-hero-sub">House washing, roof cleaning, driveway and concrete cleaning and commercial pressure washing for {area.name} homes and businesses — by a locally owned Tupelo crew.</p>
          <div className="gm-hero-actions">
            <Link href="#quote" className="gm-btn gm-btn-primary gm-btn-lg">Get a free quote</Link>
            <a href={telHref(c.business.phone)} className="gm-btn gm-btn-ghost-light gm-btn-lg"><Icon name="phone" size={18} /> {c.business.phone}</a>
          </div>
          <ul className="gm-trust">{['5.0 on Google', 'Fully insured', 'Free quotes', `Serving ${area.name} & nearby`].map((t) => <li key={t}><Icon name="check" size={16} />{t}</li>)}</ul>
        </div>
      </section>

      <section className="gm-section gm-tone-white">
        <div className="gm-wrap gm-area-lead">
          <div>
            <h2 className="gm-h2">Your local exterior cleaning team in {area.name}</h2>
            <RichText html={area.intro.html} profile="area" className="gm-prose gm-area-lead-text" />
            <div className="gm-hero-actions"><Link href="#quote" className="gm-btn gm-btn-primary">Get a free quote<Icon name="arrow" size={18} className="gm-btn-arrow" /></Link><GoogleBadge ctx={ctx} /></div>
          </div>
          <figure className="gm-area-photo-card">
            <span><SiteImage image={photo} fill sizes="(max-width: 900px) 100vw, 520px" /></span>
            <figcaption><Icon name="pin" size={16} /> {area.name}, {area.state}</figcaption>
          </figure>
        </div>
      </section>

      {services.length > 0 && (
        <section className="gm-section gm-tone-mist">
          <div className="gm-wrap">
            <div className="gm-head"><h2 className="gm-h2">Services in {area.name}</h2><p className="gm-lede">Everything outside, cleaned the right way. Choose a service to learn more.</p></div>
            <ServiceCards ctx={ctx} services={services} city={area.name} />
          </div>
        </section>
      )}

      {blocks.length > 0 && (
        <section className="gm-section gm-tone-white">
          <div className="gm-wrap">
            <div className="gm-head"><h2 className="gm-h2">Why {area.name} properties need regular cleaning</h2></div>
            <div className="gm-local-cards">
              {blocks.map((b) => (
                <article key={b.id} className="gm-local-card">
                  {b.heading && <h3>{b.heading}</h3>}
                  <RichText html={b.body} profile="area" className="gm-prose" />
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <ResultsRail ctx={ctx} heading={`Recent results near ${area.name}`} items={compares} />
      <ReviewsBand ctx={ctx} heading="What our neighbors say" exclude={others.map((a) => a.name)} />
      <FaqBlock heading={`Pressure washing in ${area.name}: questions`} items={faq} />
      <QuoteBand ctx={ctx} heading={`Get a free quote in ${area.name}`} />
      {others.length > 0 && (
        <section className="gm-section gm-tone-white gm-section-tight">
          <div className="gm-wrap">
            <div className="gm-head"><h2 className="gm-h2">Also serving nearby</h2></div>
            <ul className="gm-chips">{others.map((a) => <li key={a.id}><Link href={hrefFor(ctx, serviceAreaPath(a.slug))}><Icon name="pin" size={16} />{a.name}, {a.state}</Link></li>)}</ul>
          </div>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(serviceLd) }} />
    </>
  );
}

/** One service in one city — combines the service page (photos, included work, FAQ) with local copy. */
export function ModernLocalService({ local, area, page, ctx }: { local: LocalService; area: ServiceArea; page: Page; ctx: RenderCtx }) {
  const c = ctx.content;
  const hero = page.sections.find((x) => x.type === 'mHero');
  const split = page.sections.find((x) => x.type === 'mSplit');
  const ba = page.sections.find((x) => x.type === 'mBeforeAfter');
  const pageFaq = page.sections.find((x) => x.type === 'mFaq');
  const bg = hero?.type === 'mHero' ? hero.data.background : area.hero.background;
  const included = split?.type === 'mSplit' ? split.data.bullets : [];
  const compare = split?.type === 'mSplit' ? split.data.compare : undefined;
  const results = ba?.type === 'mBeforeAfter' ? ba.data.items : featuredCompares(ctx);
  const faq = [...local.faq, ...(pageFaq?.type === 'mFaq' ? pageFaq.data.items.slice(0, 3) : [])];
  const others = c.collections.serviceAreas.filter((a) => a.published && a.id !== area.id);
  const alsoHere = servicePageLinks(ctx, area.id).filter((sv) => sv.key !== local.serviceKey);
  const sameServiceElsewhere = others.map((a) => {
    const l = c.collections.localServices.find((x) => x.published && x.serviceKey === local.serviceKey && x.areaId === a.id);
    return { id: a.id, label: l ? `${page.title.charAt(0)}${page.title.slice(1).toLowerCase()} in ${a.name}` : `${a.name}, ${a.state}`, href: l ? `/${l.slug}` : serviceAreaPath(a.slug) };
  });
  const name = page.title.charAt(0) + page.title.slice(1).toLowerCase();
  const base = siteBaseUrl();
  const serviceLd = {
    '@context': 'https://schema.org', '@type': 'Service', name: local.heading, serviceType: page.title,
    description: local.seo.description, url: `${base}/${local.slug}`, provider: { '@id': `${base}/#business` },
    areaServed: { '@type': 'City', name: `${area.name}, ${area.state}`, url: `${base}${serviceAreaPath(area.slug)}` },
  };
  return (
    <>
      <section className="gm-hero gm-hero-page" data-section-id="local-hero">
        <SiteImage image={bg} fill priority sizes="100vw" className="gm-hero-bg" />
        <div className="gm-hero-shade" />
        <div className="gm-wrap gm-hero-page-inner gm-load">
          <Crumbs ctx={ctx} items={[{ label: 'Home', href: '/' }, { label: page.title, href: page.path }, { label: `${area.name}, ${area.state}` }]} />
          <h1 className="gm-h1">{local.heading}</h1>
          {local.subheading && <p className="gm-hero-sub">{local.subheading}</p>}
          <div className="gm-hero-actions">
            <Link href="#quote" className="gm-btn gm-btn-primary gm-btn-lg">Get a free quote</Link>
            <a href={telHref(c.business.phone)} className="gm-btn gm-btn-ghost-light gm-btn-lg"><Icon name="phone" size={18} /> {c.business.phone}</a>
          </div>
          <ul className="gm-trust">{['5.0 on Google', 'Fully insured', 'Free quotes', `Locally owned near ${area.name}`].map((t) => <li key={t}><Icon name="check" size={16} />{t}</li>)}</ul>
        </div>
      </section>

      <section className="gm-section gm-tone-white">
        <div className="gm-wrap gm-split">
          <div className="gm-split-copy">
            <h2 className="gm-h2">{name} for {area.name} homes and businesses</h2>
            <RichText html={local.introHtml} profile="area" className="gm-prose" />
            {included.length > 0 && <><h3 className="gm-h3">What’s included</h3><ul className="gm-checks">{included.map((b) => <li key={b}><Icon name="check" size={18} />{b}</li>)}</ul></>}
            <div className="gm-hero-actions"><Link href="#quote" className="gm-btn gm-btn-primary">Get a free quote<Icon name="arrow" size={18} className="gm-btn-arrow" /></Link><Link href={hrefFor(ctx, page.path)} className="gm-btn gm-btn-secondary">More about {page.title.toLowerCase()}</Link></div>
          </div>
          <div className="gm-split-media">{compare ? <CompareSlider image={compare} /> : <span className="gm-split-photo"><SiteImage image={bg} sizes="560px" /></span>}</div>
        </div>
      </section>

      {(local.localHeading || local.localHtml) && (
        <section className="gm-section gm-tone-mist">
          <div className="gm-wrap gm-article-grid">
            <div>
              {local.localHeading && <h2 className="gm-h2">{local.localHeading}</h2>}
              <RichText html={local.localHtml} profile="area" className="gm-prose" />
            </div>
            {alsoHere.length > 0 && (
              <aside className="gm-aside">
                <nav className="gm-toc gm-toc-white" aria-label={`More services in ${area.name}`}>
                  <p>More services in {area.name}</p>
                  <ul>{alsoHere.map((sv) => <li key={sv.key}><Link href={hrefFor(ctx, sv.href)}>{sv.label}</Link></li>)}</ul>
                  <Link href={hrefFor(ctx, serviceAreaPath(area.slug))} className="gm-service-more">All about {area.name} <Icon name="arrow" size={16} /></Link>
                </nav>
              </aside>
            )}
          </div>
        </section>
      )}

      <ResultsRail ctx={ctx} heading={`${name}: before & after`} items={results} />

      <section className="gm-section gm-tone-navy">
        <div className="gm-wrap">
          <div className="gm-head gm-head-center"><h2 className="gm-h2">Getting started takes two minutes</h2></div>
          <ol className="gm-steps">{STEPS.map((st, i) => <li key={st.title} className="gm-step"><span className="gm-step-num" aria-hidden>{i + 1}</span><h3>{st.title}</h3><p>{st.text}</p></li>)}</ol>
        </div>
      </section>

      <ReviewsBand ctx={ctx} heading={`Why ${area.name} customers choose us`} exclude={others.map((a) => a.name)} tone="white" />
      <FaqBlock heading={`${name} in ${area.name}: questions`} items={faq} tone="mist" />
      <QuoteBand ctx={ctx} heading={`Get a free ${page.title.toLowerCase()} quote in ${area.name}`} />
      <section className="gm-section gm-tone-white gm-section-tight">
        <div className="gm-wrap">
          <div className="gm-head"><h2 className="gm-h2">{name} in nearby towns</h2></div>
          <ul className="gm-chips">{sameServiceElsewhere.map((x) => <li key={x.id}><Link href={hrefFor(ctx, x.href)}><Icon name="pin" size={16} />{x.label}</Link></li>)}</ul>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(serviceLd) }} />
    </>
  );
}

export function ModernPost({ post, ctx }: { post: Post; ctx: RenderCtx }) {
  const c = ctx.content;
  const cat = c.collections.categories.find((x) => x.id === post.categoryId);
  const related = publishedPosts(c).filter((p) => p.id !== post.id && p.categoryId === post.categoryId).slice(0, 3);
  const more = related.length >= 3 ? related : [...related, ...publishedPosts(c).filter((p) => p.id !== post.id && !related.includes(p))].slice(0, 3);
  const base = siteBaseUrl();
  const abs = (src: string) => (src.startsWith('http') ? src : `${base}${src}`);
  const articleLd = ld({
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.excerpt,
    datePublished: post.date, dateModified: post.date, image: abs(post.coverImage.src),
    mainEntityOfPage: `${base}/post/${post.slug}`,
    author: { '@type': 'Organization', name: c.business.name, url: `${base}/` },
    publisher: { '@type': 'Organization', name: c.business.name, logo: { '@type': 'ImageObject', url: abs(c.business.logo.src) } },
  });
  const { html: body, toc } = withAnchors(post.body);
  const service = relatedService(ctx, `${post.title} ${post.tags.join(' ')}`);
  return (
    <>
      <article>
        <header className="gm-post-hero">
          <div className="gm-wrap gm-post-hero-grid gm-load">
            <div>
              <Crumbs ctx={ctx} items={[{ label: 'Home', href: '/' }, { label: 'Articles', href: c.blog.indexPath }, { label: post.title }]} />
              {cat && <Link href={hrefFor(ctx, categoryPath(cat.slug))} className="gm-pill">{cat.name}</Link>}
              <h1 className="gm-h1">{post.title}</h1>
              <p className="gm-post-byline">{formatPostDate(post.date)}{post.readTime ? ` — ${post.readTime}` : ''}</p>
            </div>
            <span className="gm-post-cover"><SiteImage image={post.coverImage} fill priority sizes="(max-width: 900px) 100vw, 520px" /></span>
          </div>
        </header>
        <div className="gm-section gm-tone-white">
          <div className="gm-wrap gm-article-grid">
            <div>
              <RichText html={body} profile="post" className="gm-prose gm-prose-article" />
              {service && (
                <div className="gm-post-service">
                  <div>
                    <strong>Need {service.label.toLowerCase()} in Tupelo, Oxford or nearby?</strong>
                    <p>{service.text} Fully insured, free quotes, results we stand behind.</p>
                  </div>
                  <div className="gm-post-service-actions">
                    <Link href={hrefFor(ctx, service.href)} className="gm-btn gm-btn-secondary">About our {service.label.toLowerCase()}<Icon name="arrow" size={18} className="gm-btn-arrow" /></Link>
                    <Link href={hrefFor(ctx, c.pages.contact.path)} className="gm-btn gm-btn-primary">Get a free quote</Link>
                  </div>
                </div>
              )}
              {post.tags.length > 0 && (
                <ul className="gm-tags" aria-label="Tags">{post.tags.map((t) => <li key={t}><Link href={hrefFor(ctx, tagPath(t))}>{t}</Link></li>)}</ul>
              )}
            </div>
            <div className="gm-post-side">
              {toc.length >= 3 && (
                <nav className="gm-toc" aria-label="In this article">
                  <p>In this article</p>
                  <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol>
                </nav>
              )}
              <QuoteAside ctx={ctx} heading="Want it done right the first time?" />
            </div>
          </div>
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleLd }} />
      </article>
      {more.length > 0 && (
        <section className="gm-section gm-tone-mist">
          <div className="gm-wrap">
            <div className="gm-head"><h2 className="gm-h2">Keep reading</h2></div>
            <PostCards ctx={ctx} posts={more} />
          </div>
        </section>
      )}
    </>
  );
}

export function ModernBlogList({ ctx, posts, page, basePath, title, intro }: { ctx: RenderCtx; posts: Post[]; page: number; basePath: string; title: string; intro?: string }) {
  const c = ctx.content;
  const size = Math.max(6, c.blog.pageSize);
  const pages = Math.max(1, Math.ceil(posts.length / size));
  const cur = Math.min(page, pages);
  const shown = posts.slice((cur - 1) * size, cur * size);
  const cats = c.collections.categories.filter((cat) => publishedPosts(c).some((p) => p.categoryId === cat.id));
  const [lead, ...rest] = shown;
  return (
    <>
      <header className="gm-blog-hero">
        <div className="gm-wrap gm-load">
          <Crumbs ctx={ctx} items={[{ label: 'Home', href: '/' }, { label: title }]} />
          <h1 className="gm-h1">{title}</h1>
          {intro && <p className="gm-lede">{intro}</p>}
          {cats.length > 1 && (
            <ul className="gm-chips gm-chips-filter">
              <li><Link href={hrefFor(ctx, c.blog.indexPath)} aria-current={basePath === c.blog.indexPath ? 'page' : undefined}>All articles</Link></li>
              {cats.map((cat) => <li key={cat.id}><Link href={hrefFor(ctx, categoryPath(cat.slug))} aria-current={basePath === categoryPath(cat.slug) ? 'page' : undefined}>{cat.name}</Link></li>)}
            </ul>
          )}
        </div>
      </header>
      <section className="gm-section gm-tone-white gm-section-tight">
        <div className="gm-wrap">
          {lead && cur === 1 && (
            <Link href={hrefFor(ctx, `/post/${lead.slug}`)} className="gm-post-lead">
              <span className="gm-post-media"><SiteImage image={lead.coverImage} fill sizes="(max-width: 900px) 100vw, 640px" priority /></span>
              <span>
                <span className="gm-post-meta">{formatPostDate(lead.date)}</span>
                <span className="gm-post-title">{lead.title}</span>
                <span className="gm-post-excerpt">{lead.excerpt}</span>
                <span className="gm-service-more">Read article <Icon name="arrow" size={16} /></span>
              </span>
            </Link>
          )}
          <PostCards ctx={ctx} posts={cur === 1 ? rest : shown} />
          {pages > 1 && (
            <nav className="gm-pager" aria-label="Pages">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={hrefFor(ctx, n === 1 ? basePath : `${basePath}?page=${n}`)} aria-current={n === cur ? 'page' : undefined}>{n}</Link>
              ))}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}

const decodeEntities = (t: string) => t.replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');

/** Adds stable ids to the article's <h2> headings and returns a table of contents. */
function withAnchors(html: string): { html: string; toc: { id: string; text: string }[] } {
  const toc: { id: string; text: string }[] = [];
  const used = new Set<string>();
  const out = html.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, (m, attrs: string | undefined, inner: string) => {
    const text = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim();
    if (!text) return m;
    let id = 's-' + text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    while (used.has(id)) id += '-2';
    used.add(id);
    toc.push({ id, text });
    return `<h2${(attrs ?? '').replace(/\sid="[^"]*"/i, '')} id="${id}">${inner}</h2>`;
  });
  return { html: out, toc };
}

/** The service page an article is about (by keywords in its title and tags), if this version has one. */
function relatedService(ctx: RenderCtx, text: string) {
  const t = text.toLowerCase();
  const links = servicePageLinks(ctx);
  const find = (path: string) => links.find((l) => l.href === path);
  const c = ctx.content;
  const rules: [RegExp, string | undefined][] = [
    [/roof|shingle|black streak/, c.pages.roofCleaning?.path],
    [/gutter/, c.pages.gutterCleaning?.path],
    [/deck|fence|dock/, c.pages.deckFenceCleaning?.path],
    [/commercial|restaurant|church|hoa|apartment|fleet|storefront|business|parking|rental/, c.pages.commercial.path],
    [/driveway|concrete|sidewalk|gum|patio/, c.pages.concreteCleaning?.path],
    [/house|siding|brick|clay|mildew|algae|soft wash|pollen|porch/, c.pages.houseWashing?.path],
  ];
  for (const [re, path] of rules) if (path && re.test(t)) { const l = find(path); if (l) return l; }
  return null;
}
