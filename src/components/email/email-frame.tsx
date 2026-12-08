'use client';
import { useMemo, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Renders email HTML in a fully sandboxed iframe (sandbox="" → no scripts, no forms, no top navigation).
 * A CSP meta blocks every remote load except images.
 */
export function EmailFrame({ html, title = 'Email preview', className }: { html: string; title?: string; className?: string }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const srcDoc = useMemo(() => {
    const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; font-src 'none'; script-src 'none'; form-action 'none'"><base target="_blank">`;
    return /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, `<head$1>${csp}`) : `<!DOCTYPE html><html><head>${csp}</head><body>${html}</body></html>`;
  }, [html]);
  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="mb-2 flex items-center justify-end gap-1" role="group" aria-label="Preview width">
        <button
          type="button"
          onClick={() => setDevice('desktop')}
          aria-pressed={device === 'desktop'}
          className={cn('inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100', device === 'desktop' && 'bg-slate-900 text-white hover:bg-slate-900')}
        >
          <Monitor className="size-3.5" /> Desktop
        </button>
        <button
          type="button"
          onClick={() => setDevice('mobile')}
          aria-pressed={device === 'mobile'}
          className={cn('inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-100', device === 'mobile' && 'bg-slate-900 text-white hover:bg-slate-900')}
        >
          <Smartphone className="size-3.5" /> Mobile
        </button>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-auto rounded-lg border border-slate-200 bg-slate-100 p-2">
        <iframe
          title={title}
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          className={cn('h-[60vh] min-h-[420px] rounded-md bg-white transition-[width]', device === 'desktop' ? 'w-full' : 'w-[375px] max-w-full')}
        />
      </div>
    </div>
  );
}
