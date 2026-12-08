import Link from 'next/link';
import type { Post, ServiceArea } from '@/content/schema';
import { categoryPath, publishedPosts, serviceAreaPath, tagPath } from '@/content/paths';
import { formatPostDate } from '@/lib/site/dates';
import type { RenderCtx } from '../types';
import { hrefFor } from '../types';
import { SiteImage } from '../site-image';
import { RichText } from '../rich-text';
import { LeadForm } from '../lead-form';
import { Icon, Stars } from './icons';
import { PostCards } from './sections';

const telHref = (phone: string) => `tel:+1${phone.replace(/\D/g, '').slice(-10)}`;

function Crumbs({ ctx, items }: { ctx: RenderCtx; items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="gm-crumbs">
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

export function ModernServiceArea({ area, ctx }: { area: ServiceArea; ctx: RenderCtx }) {
  const c = ctx.content;
  const others = c.collections.serviceAreas.filter((a) => a.published && a.id !== area.id);
  const reviews = c.collections.testimonials.slice(0, 3);
  const form = c.forms.quick_quote;
  return (
    <>
      <section className="gm-hero gm-hero-page" data-section-id="area-hero">
        <SiteImage image={area.hero.background} fill priority sizes="100vw" className="gm-hero-bg" />
        <div className="gm-hero-shade" />
        <div className="gm-wrap gm-hero-page-inner gm-load">
          <Crumbs ctx={ctx} items={[{ label: 'Home', href: '/' }, { label: 'Service area', href: c.pages.serviceArea.path }, { label: `${area.name}, ${area.state}` }]} />
          <h1 className="gm-h1">{area.hero.heading}</h1>
          <p className="gm-hero-sub">House washing, roof cleaning, concrete cleaning and commercial pressure washing for {area.name} homes and businesses.</p>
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
                {b.cta && <Link href={hrefFor(ctx, b.cta.href)} className="gm-btn gm-btn-primary">{b.cta.label}</Link>}
                {b.noteHtml && <RichText html={b.noteHtml} profile="area" className="gm-prose gm-note" />}
              </div>
            ))}
          </div>
          <QuoteAside ctx={ctx} heading={`Pressure washing in ${area.name}`} />
        </div>
      </section>
      {reviews.length > 0 && (
        <section className="gm-section gm-tone-mist">
          <div className="gm-wrap">
            <div className="gm-head"><h2 className="gm-h2">What our neighbors say</h2></div>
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
    </>
  );
}

export function ModernPost({ post, ctx }: { post: Post; ctx: RenderCtx }) {
  const c = ctx.content;
  const cat = c.collections.categories.find((x) => x.id === post.categoryId);
  const related = publishedPosts(c).filter((p) => p.id !== post.id && p.categoryId === post.categoryId).slice(0, 3);
  const more = related.length >= 3 ? related : [...related, ...publishedPosts(c).filter((p) => p.id !== post.id && !related.includes(p))].slice(0, 3);
  const articleLd = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.excerpt, datePublished: post.date,
    image: post.coverImage.src, author: { '@type': 'Organization', name: c.business.name }, publisher: { '@type': 'Organization', name: c.business.name },
  }).replace(/</g, '\\u003c');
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
              <RichText html={post.body} profile="post" className="gm-prose gm-prose-article" />
              {post.tags.length > 0 && (
                <ul className="gm-tags" aria-label="Tags">{post.tags.map((t) => <li key={t}><Link href={hrefFor(ctx, tagPath(t))}>{t}</Link></li>)}</ul>
              )}
            </div>
            <QuoteAside ctx={ctx} heading="Want it done right the first time?" />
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
