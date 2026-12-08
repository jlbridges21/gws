import Link from 'next/link';
import type { Post, ServiceArea } from '@/content/schema';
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

/** Links to the dedicated service pages this version has (website 2.0). */
export function servicePageLinks(ctx: RenderCtx): { label: string; href: string; text: string; icon: string }[] {
  const c = ctx.content;
  const meta: Record<string, { text: string; icon: string }> = {
    houseWashing: { text: 'Soft washing for vinyl, brick and painted siding.', icon: 'home' },
    roofCleaning: { text: 'Black streaks, algae and moss removed safely.', icon: 'shield' },
    concreteCleaning: { text: 'Driveways, sidewalks, patios and pool decks.', icon: 'sparkle' },
    deckFenceCleaning: { text: 'Wood and vinyl decks, docks and fences.', icon: 'leaf' },
    gutterCleaning: { text: 'Clogged gutters cleared, outsides brightened.', icon: 'droplet' },
  };
  const out = pageEntries(c)
    .filter(([k]) => (SERVICE_PAGE_KEYS as readonly string[]).includes(k))
    .map(([k, p]) => ({ label: p.title, href: p.path, ...meta[k] }));
  if (out.length) out.push({ label: 'Commercial pressure washing', href: c.pages.commercial.path, text: 'Storefronts, churches, schools, lots and fleets.', icon: 'truck' });
  return out;
}

/** Before/after photos already curated on the home page (reused on city pages). */
function featuredCompares(ctx: RenderCtx) {
  for (const s of ctx.content.pages.home.sections) if (s.type === 'mBeforeAfter' && !s.hidden) return s.data.items;
  return [];
}

export function ModernServiceArea({ area, ctx }: { area: ServiceArea; ctx: RenderCtx }) {
  const c = ctx.content;
  const others = c.collections.serviceAreas.filter((a) => a.published && a.id !== area.id);
  // Don't quote a review that names a different town on this town's page.
  const otherNames = others.map((a) => a.name.toLowerCase());
  const reviews = c.collections.testimonials.filter((t) => !otherNames.some((n) => t.quote.toLowerCase().includes(n))).slice(0, 3);
  const form = c.forms.quick_quote;
  const services = servicePageLinks(ctx);
  const compares = featuredCompares(ctx).slice(0, 6);
  const base = siteBaseUrl();
  const serviceLd = {
    '@context': 'https://schema.org', '@type': 'Service', serviceType: 'Pressure washing',
    name: `Pressure washing in ${area.name}, ${area.state}`,
    provider: { '@id': `${base}/#business` },
    areaServed: { '@type': 'City', name: `${area.name}, ${area.state}` },
    url: `${base}${serviceAreaPath(area.slug)}`,
  };
  return (
    <>
      <section className="gm-hero gm-hero-page" data-section-id="area-hero">
        <SiteImage image={area.hero.background} fill priority sizes="100vw" className="gm-hero-bg" />
        <div className="gm-hero-shade" />
        <div className="gm-wrap gm-hero-page-inner gm-load">
          <Crumbs ctx={ctx} items={[{ label: 'Home', href: '/' }, { label: 'Service area', href: c.pages.serviceArea.path }, { label: `${area.name}, ${area.state}` }]} />
          <h1 className="gm-h1">{area.hero.heading}</h1>
          <p className="gm-hero-sub">House washing, roof cleaning, driveway and concrete cleaning and commercial pressure washing for {area.name} homes and businesses.</p>
          <div className="gm-hero-actions">
            <Link href="#quote" className="gm-btn gm-btn-primary gm-btn-lg">Get a free quote</Link>
            <a href={telHref(c.business.phone)} className="gm-btn gm-btn-ghost-light gm-btn-lg"><Icon name="phone" size={18} /> {c.business.phone}</a>
          </div>
        </div>
      </section>
      <section className="gm-section gm-tone-white">
        <div className="gm-wrap gm-article-grid">
          <div>
            <div className="gm-area-intro">
              <RichText html={area.intro.html} profile="area" className="gm-prose" />
              {area.intro.image && <span className="gm-split-photo"><SiteImage image={area.intro.image} sizes="(max-width: 900px) 100vw, 640px" /></span>}
            </div>
            {area.blocks.map((b) => (
              <div key={b.id} className={`gm-panel gm-panel-${b.variant}`}>
                <RichText html={b.html} profile="area" className="gm-prose" />
                {b.noteHtml && <RichText html={b.noteHtml} profile="area" className="gm-prose gm-note" />}
              </div>
            ))}
          </div>
          <QuoteAside ctx={ctx} heading={`Pressure washing in ${area.name}`} />
        </div>
      </section>
      {services.length > 0 && (
        <section className="gm-section gm-tone-mist">
          <div className="gm-wrap">
            <div className="gm-head"><h2 className="gm-h2">Our services in {area.name}</h2><p className="gm-lede">Everything outside, cleaned the right way — for homes and businesses in {area.name} and nearby.</p></div>
            <ul className="gm-svc-links">
              {services.map((sv) => (
                <li key={sv.href}><Link href={hrefFor(ctx, sv.href)}><span className="gm-feature-icon"><Icon name={sv.icon} size={22} /></span><span><strong>{sv.label} in {area.name}</strong><small>{sv.text}</small></span><Icon name="arrow" size={18} className="gm-svc-arrow" /></Link></li>
              ))}
            </ul>
          </div>
        </section>
      )}
      {compares.length > 0 && (
        <section className="gm-section gm-tone-white">
          <div className="gm-wrap"><div className="gm-head-row"><div className="gm-head"><h2 className="gm-h2">Recent results near {area.name}</h2><p className="gm-lede">Drag any photo to compare before and after.</p></div><Link href={hrefFor(ctx, c.pages.gallery.path)} className="gm-btn gm-btn-secondary">See our work<Icon name="arrow" size={18} className="gm-btn-arrow" /></Link></div></div>
          <Rail label="Before and after photos — scroll for more">
            {compares.map((it) => <figure key={it.src} className="gm-rail-item"><CompareSlider image={it} showCaption={false} />{it.caption && <figcaption>{it.caption}</figcaption>}</figure>)}
          </Rail>
        </section>
      )}
      {reviews.length > 0 && (
        <section className="gm-section gm-tone-mist">
          <div className="gm-wrap">
            <div className="gm-head-row"><div className="gm-head"><h2 className="gm-h2">What our neighbors say</h2></div><GoogleBadge ctx={ctx} /></div>
            <div className="gm-review-row">
              {reviews.map((t) => <blockquote key={t.id} className="gm-review"><Stars n={t.rating} /><p>“{t.quote}”</p><footer>{t.author}</footer></blockquote>)}
            </div>
          </div>
        </section>
      )}
      <section className="gm-section gm-cta" id="quote">
        <div className="gm-wrap gm-cta-grid">
          <div className="gm-cta-copy">
            <div className="gm-cta-text">
              <h2 className="gm-h2">Get a free quote in {area.name}</h2>
              <p className="gm-lede">Send a few details and we’ll get back to you quickly — no sales pressure, just answers.</p>
              <a href={telHref(c.business.phone)} className="gm-cta-phone"><Icon name="phone" size={22} /><span><small>Prefer to talk?</small>{c.business.phone}</span></a>
            </div>
          </div>
          <div className="gm-form-card">{form && <div className="gm-form"><LeadForm formKey="quick_quote" form={form} mode={ctx.mode} variant="wide" /></div>}</div>
        </div>
      </section>
      {others.length > 0 && (
        <section className="gm-section gm-tone-white">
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
