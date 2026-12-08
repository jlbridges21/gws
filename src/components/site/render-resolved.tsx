import type { Section } from '@/content/schema';
import type { Resolved } from '@/lib/site/resolve';
import type { RenderCtx } from './types';
import { PageRenderer } from './page-renderer';
import { SiteShell } from './site-shell';
import { BlogListTemplate, PostTemplate, ServiceAreaTemplate } from './templates';
import { ModernResolved } from './modern/resolved';

/** Splits trailing "compact footer" sections so they render after the main footer (as on the original contact page). */
function splitTrailing(sections: Section[]): [Section[], Section[]] {
  let i = sections.length;
  while (i > 0 && sections[i - 1].type === 'secondaryFooter') i--;
  return [sections.slice(0, i), sections.slice(i)];
}

/** Single rendering path for live pages and draft previews. */
export function RenderResolved({ resolved, ctx, page = 1, editor = false }: { resolved: Exclude<Resolved, { kind: 'redirect' }>; ctx: RenderCtx; page?: number; editor?: boolean }) {
  if (ctx.content.theme === 'modern') return <ModernResolved resolved={resolved} ctx={ctx} page={page} editor={editor} />;
  switch (resolved.kind) {
    case 'page': {
      const [main, after] = splitTrailing(resolved.page.sections);
      return (
        <SiteShell ctx={ctx} chrome={resolved.page.chrome} editor={editor} afterFooter={after.length ? <PageRenderer sections={after} ctx={ctx} /> : undefined}>
          <PageRenderer sections={main} ctx={ctx} />
        </SiteShell>
      );
    }
    case 'serviceArea':
      return (
        <SiteShell ctx={ctx} chrome={{ header: 'default', footer: 'default', mobilePhoneBar: false }} editor={editor}>
          <ServiceAreaTemplate area={resolved.area} ctx={ctx} />
        </SiteShell>
      );
    case 'post':
      return (
        <SiteShell ctx={ctx} chrome={{ header: 'none', footer: 'none', mobilePhoneBar: false }} editor={editor}>
          <PostTemplate post={resolved.post} ctx={ctx} />
        </SiteShell>
      );
    case 'blogIndex':
    case 'category':
    case 'tag':
    case 'author':
      return (
        <SiteShell ctx={ctx} chrome={{ header: 'blog', footer: 'none', mobilePhoneBar: false }} editor={editor}>
          <BlogListTemplate posts={resolved.posts} page={page} basePath={resolved.path} ctx={ctx} />
        </SiteShell>
      );
  }
}
