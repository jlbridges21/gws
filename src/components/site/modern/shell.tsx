import type { RenderCtx } from '../types';
import { ModernHeader } from './header';
import { ModernFooter } from './footer';

/** Modern theme page frame. `.gm` scopes every modern style so it never leaks into the classic theme. */
export function ModernShell({ ctx, children, editor = false, footerCta = true }: { ctx: RenderCtx; children: React.ReactNode; editor?: boolean; footerCta?: boolean }) {
  return (
    <div className={`gm ${editor ? 'gm-editor' : ''}`}>
      <a className="gm-skip" href="#main">Skip to content</a>
      <ModernHeader ctx={ctx} />
      <main id="main">{children}</main>
      <ModernFooter ctx={ctx} cta={footerCta} />
    </div>
  );
}
