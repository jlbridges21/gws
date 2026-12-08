import type { Author, Post, ServiceArea } from '@/content/schema';
import { authorPath, categoryPath, postPath, tagPath } from '@/content/paths';
import { formatPostDate, formatPublishedOn } from '@/lib/site/dates';
import { hrefFor, type RenderCtx } from './types';
import { RichText } from './rich-text';
import { SiteImage } from './site-image';
import { HeroSection } from './sections/hero';

/** /pressure-washing-<city>-ms */
export function ServiceAreaTemplate({ area, ctx }: { area: ServiceArea; ctx: RenderCtx }) {
  // The page hero is the <h1>; the intro's own heading becomes an <h2> and the photo floats beside the text below it.
  const html = area.intro.html.replace(/<(\/?)h1>/g, '<$1h2>');
  const m = /^\s*(<h2>[\s\S]*?<\/h2>)([\s\S]*)$/.exec(html);
  const intro = m ? { heading: m[1], rest: m[2] } : { heading: '', rest: html };
  return (
    <>
      <HeroSection
        ctx={ctx}
        first
        section={{
          id: 'area-hero',
          type: 'hero',
          hidden: false,
          data: { variant: 'page', background: area.hero.background, heading: area.hero.heading, minHeight: area.hero.minHeight, contentTop: area.hero.contentTop, backgroundFit: 'cover' },
        }}
      />
      <section className="gws-city" data-section-id="area-body">
        <div className="gws-city-wrap">
          <div className="gws-city-intro">
            {intro.heading && <RichText html={intro.heading} profile="area" />}
            {area.intro.image && (
              <div className={area.intro.imageStyle === 'rounded' ? 'gws-city-intro-img gws-city-intro-rounded' : 'gws-city-intro-img'}>
                <SiteImage image={area.intro.image} sizes="(max-width: 767px) 100vw, 400px" />
              </div>
            )}
            <RichText html={intro.rest} profile="area" />
          </div>
          <div className={area.layout === 'grid' ? 'gws-city-blocks-grid' : undefined}>
            {area.blocks.map((b) => (
              <div key={b.id} className={`gws-city-block gws-city-block-${b.variant}`}>
                <RichText html={b.html} profile="area" />
                {b.cta && (
                  <p>
                    <a className="gws-city-cta" href={hrefFor(ctx, b.cta.href)}>
                      {b.cta.label}
                    </a>
                  </p>
                )}
                {b.noteHtml && <RichText html={b.noteHtml} profile="area" className="gws-city-note" />}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** /post/<slug> — the original blog posts have no site header/footer. */
export function PostTemplate({ post, ctx }: { post: Post; ctx: RenderCtx }) {
  const cat = ctx.content.collections.categories.find((c) => c.id === post.categoryId);
  const author = ctx.content.collections.authors.find((a) => a.id === post.authorId);
  const body = post.body.replace(/<h1(\s[^>]*)?>/g, '<h2$1 class="gws-post-h1">').replace(/<\/h1>/g, '</h2>');
  return (
    <article className="gws-post" data-section-id="post">
      <div className="gws-post-cover">
        <SiteImage image={post.coverImage} sizes="(max-width: 820px) 100vw, 780px" priority />
      </div>
      <h1>{post.title}</h1>
      <div className="gws-post-meta">
        {cat && (
          <p>
            <a href={hrefFor(ctx, categoryPath(cat.slug))}>{cat.name}</a>
          </p>
        )}
        <p>
          <span>{formatPostDate(post.date)}</span>
          {post.readTime && <span>{post.readTime}</span>}
        </p>
      </div>
      <RichText html={body} profile="post" className="gws-post-body" />
      {post.tags.length > 0 && (
        <div className="gws-post-tags">
          {post.tags.map((t) => (
            <a key={t} href={hrefFor(ctx, tagPath(t))}>
              {t}
            </a>
          ))}
        </div>
      )}
      {author && (
        <a className="gws-post-author" href={hrefFor(ctx, authorPath(author.id))}>
          {author.avatar && <SiteImage image={author.avatar} sizes="32px" style={{ width: 32, height: 32 }} />}
          {author.name}
        </a>
      )}
      <div className="gws-post-top">
        <a href="#main">Back to top</a>
      </div>
      <a className="gws-post-back" href={hrefFor(ctx, ctx.content.blog.indexPath)}>
        ← {ctx.content.blog.backLabel}
      </a>
    </article>
  );
}

function BlogItem({ post, author, ctx }: { post: Post; author?: Author; ctx: RenderCtx }) {
  const href = hrefFor(ctx, postPath(post.slug));
  return (
    <article className="gws-bitem">
      <a href={href} className="gws-bitem-img" tabIndex={-1} aria-hidden="true" style={{ display: 'block' }}>
        <SiteImage image={post.coverImage} fill sizes="(max-width: 767px) 100vw, 518px" alt="" />
      </a>
      <h2>
        <a href={href}>{post.title}</a>
      </h2>
      <p className="gws-bitem-meta">
        {author?.avatar && <SiteImage image={author.avatar} sizes="22px" style={{ width: 22, height: 22 }} alt="" />}
        {author?.name} <span>Published on: {formatPublishedOn(post.date)}</span>
      </p>
      <p className="gws-bitem-excerpt">{post.excerpt}</p>
      {post.tags.length > 0 && (
        <p className="gws-bitem-tags">
          {post.tags.map((t) => (
            <a key={t} href={hrefFor(ctx, tagPath(t))}>
              {t}
            </a>
          ))}
        </p>
      )}
      <a className="gws-bitem-more" href={href} aria-label={`Read more: ${post.title}`}>
        {ctx.content.blog.readMoreLabel}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2.5" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </a>
    </article>
  );
}

/** /blog, /blog/category/*, /blog/tag/*, /blog/author/* */
export function BlogListTemplate({ posts, page, basePath, ctx, heading }: { posts: Post[]; page: number; basePath: string; ctx: RenderCtx; heading?: string }) {
  const size = ctx.content.blog.pageSize;
  const pages = Math.max(1, Math.ceil(posts.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const slice = posts.slice((current - 1) * size, current * size);
  const authors = ctx.content.collections.authors;
  const pageHref = (n: number) => hrefFor(ctx, n === 1 ? basePath : `${basePath}?page=${n}`);
  return (
    <section className="gws-bloglist" data-section-id="blog-list">
      <h1>{heading ?? ctx.content.blog.heading}</h1>
      <div className="gws-bloglist-grid">
        {slice.map((p) => (
          <BlogItem key={p.id} post={p} author={authors.find((a) => a.id === p.authorId)} ctx={ctx} />
        ))}
      </div>
      <nav className="gws-pager" aria-label="Pagination">
        {current > 1 ? <a href={pageHref(current - 1)}>Previous</a> : <span className="gws-pager-disabled">Previous</span>}
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) =>
          n === current ? (
            <span key={n} aria-current="page">
              {n}
            </span>
          ) : (
            <a key={n} href={pageHref(n)}>
              {n}
            </a>
          ),
        )}
        {current < pages ? <a href={pageHref(current + 1)}>Next</a> : <span className="gws-pager-disabled">Next</span>}
      </nav>
    </section>
  );
}
