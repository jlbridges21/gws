import type { Resolved } from '@/lib/site/resolve';
import { isModernSection } from '@/content/modern';
import type { RenderCtx } from '../types';
import { ModernShell } from './shell';
import { renderModernSection } from './sections';
import { ModernBlogList, ModernLocalService, ModernPost, ModernServiceArea } from './templates';
import { PageRenderer } from '../page-renderer';
import { SERVICE_PAGE_KEYS } from '@/content/schema';
import { serviceAreaPath } from '@/content/paths';
import { siteBaseUrl } from '@/lib/site/metadata';

/** Modern theme (website 2.0) rendering path — used for live pages and previews alike. */
export function ModernResolved({ resolved, ctx, page = 1, editor = false }: { resolved: Exclude<Resolved, { kind: 'redirect' }>; ctx: RenderCtx; page?: number; editor?: boolean }) {
  const c = ctx.content;
  switch (resolved.kind) {
    case 'page': {
      const visible = resolved.page.sections.filter((s) => !s.hidden);
      const endsWithCta = visible.at(-1)?.type === 'mCta';
      const isService = (SERVICE_PAGE_KEYS as readonly string[]).includes(resolved.key);
      const base = siteBaseUrl();
      const serviceLd = isService ? JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Service',
        name: resolved.page.seo.title || resolved.page.title, serviceType: resolved.page.title,
        description: resolved.page.seo.description, url: `${base}${resolved.page.path}`,
        provider: { '@id': `${base}/#business` },
        areaServed: c.collections.serviceAreas.filter((a) => a.published).map((a) => ({ '@type': 'City', name: `${a.name}, ${a.state}`, url: `${base}${serviceAreaPath(a.slug)}` })),
      }).replace(/</g, '\\u003c') : null;
      return (
        <ModernShell ctx={ctx} editor={editor} footerCta={!endsWithCta}>
          {visible.map((s, i) => (
            <div key={s.id} style={{ display: 'contents' }}>
              {isModernSection(s) ? renderModernSection(s, ctx, i === 0) : <div className="gws"><PageRenderer sections={[s]} ctx={ctx} /></div>}
            </div>
          ))}
          {serviceLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serviceLd }} />}
        </ModernShell>
      );
    }
    case 'serviceArea':
      return <ModernShell ctx={ctx} editor={editor} footerCta={false}><ModernServiceArea area={resolved.area} ctx={ctx} /></ModernShell>;
    case 'localService':
      return <ModernShell ctx={ctx} editor={editor} footerCta={false}><ModernLocalService local={resolved.local} area={resolved.area} page={resolved.page} ctx={ctx} /></ModernShell>;
    case 'post':
      return <ModernShell ctx={ctx} editor={editor}><ModernPost post={resolved.post} ctx={ctx} /></ModernShell>;
    case 'blogIndex':
      return <ModernShell ctx={ctx} editor={editor}><ModernBlogList ctx={ctx} posts={resolved.posts} page={page} basePath={resolved.path} title={c.blog.heading} intro="Practical advice on keeping homes and businesses in Tupelo, Oxford and Northeast Mississippi clean, safe and looking their best." /></ModernShell>;
    case 'category':
      return <ModernShell ctx={ctx} editor={editor}><ModernBlogList ctx={ctx} posts={resolved.posts} page={page} basePath={resolved.path} title={resolved.category.name} /></ModernShell>;
    case 'tag':
      return <ModernShell ctx={ctx} editor={editor}><ModernBlogList ctx={ctx} posts={resolved.posts} page={page} basePath={resolved.path} title={`Articles about ${resolved.tag}`} /></ModernShell>;
    case 'author':
      return <ModernShell ctx={ctx} editor={editor}><ModernBlogList ctx={ctx} posts={resolved.posts} page={page} basePath={resolved.path} title={`Articles by ${resolved.author.name}`} /></ModernShell>;
  }
}
