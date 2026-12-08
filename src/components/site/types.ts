import type { SiteContent } from '@/content/schema';

export type RenderMode = 'live' | 'preview';

/** Passed down the whole render tree (server components cannot use React context). */
export type RenderCtx = {
  content: SiteContent;
  mode: RenderMode;
  /** Page key for preview postMessage ('home', 'serviceArea:tupelo', 'post:<slug>', …). */
  pageKey: string;
  /** Base path for internal links (preview rewrites links to stay inside the preview). */
  linkBase?: string;
};

/** Rewrites an internal href for the current render mode (preview links stay inside the draft preview). */
export function hrefFor(ctx: RenderCtx, href: string): string {
  if (!ctx.linkBase || !href.startsWith('/') || href.startsWith('//')) return href;
  return `${ctx.linkBase}${href === '/' ? '' : href}`;
}
