import type { SectionOf } from '@/content/schema';
import { postPath, publishedPosts } from '@/content/paths';
import { formatPostDate } from '@/lib/site/dates';
import { hrefFor, type RenderCtx } from '../types';
import { SiteImage } from '../site-image';

export function PostGridSection({ section, ctx }: { section: SectionOf<'postGrid'>; ctx: RenderCtx }) {
  const posts = publishedPosts(ctx.content).slice(0, section.data.limit);
  const cats = ctx.content.collections.categories;
  return (
    <section className="gws-section" data-section-id={section.id} style={{ padding: 0 }}>
      <div className="gws-inner">
        <div className="gws-postgrid">
          {posts.map((p) => {
            const href = hrefFor(ctx, postPath(p.slug));
            return (
              <article key={p.id} className="gws-pcard">
                <a href={href} className="gws-pcard-img" tabIndex={-1} aria-hidden="true">
                  <SiteImage image={p.coverImage} sizes="234px" alt="" />
                </a>
                <div className="gws-pcard-body">
                  <h2>
                    <a href={href}>{p.title}</a>
                  </h2>
                  <p className="gws-pcard-excerpt">
                    {p.excerpt}{' '}
                    <a href={href} aria-label={`Read more: ${p.title}`}>
                      ...more
                    </a>
                  </p>
                  <p className="gws-pcard-meta">{cats.find((c) => c.id === p.categoryId)?.name}</p>
                  <p className="gws-pcard-meta" style={{ marginTop: 0 }}>
                    {formatPostDate(p.date)}
                    {p.readTime && <> • {p.readTime}</>}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
        {section.data.moreLink && (
          <div className="gws-more">
            <a href={hrefFor(ctx, section.data.moreLink.href)}>
              {section.data.moreLink.label}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="m6 17 5-5-5-5M13 17l5-5-5-5" /></svg>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
