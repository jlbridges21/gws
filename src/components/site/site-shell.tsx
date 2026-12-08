import type { Chrome } from '@/content/schema';
import type { RenderCtx } from './types';
import { BlogHeader, SiteHeader } from './header';
import { SiteFooter } from './footer';

/** Header + main + footer for one page, driven by the page's chrome settings. */
export function SiteShell({ ctx, chrome, children, afterFooter, editor = false }: { ctx: RenderCtx; chrome: Chrome; children: React.ReactNode; afterFooter?: React.ReactNode; editor?: boolean }) {
  return (
    <div className={editor ? 'gws gws-editor' : 'gws'}>
      <a className="gws-skip" href="#main">
        Skip to content
      </a>
      {chrome.header === 'default' && <SiteHeader ctx={ctx} mobilePhoneBar={chrome.mobilePhoneBar} />}
      {chrome.header === 'blog' && <BlogHeader ctx={ctx} />}
      <main id="main" style={{ position: 'relative' }}>
        {chrome.header === 'overlay' && <SiteHeader ctx={ctx} overlay />}
        {children}
      </main>
      {chrome.footer === 'default' && <SiteFooter ctx={ctx} />}
      {afterFooter}
    </div>
  );
}
