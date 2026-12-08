'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Draft-preview <-> CMS editor bridge (same origin only).
 *  - inbound  { type: 'gws:refresh' }                 -> router.refresh()
 *  - inbound  { type: 'gws:highlight', sectionId }    -> outline + scroll to that section
 *  - outbound { type: 'gws:select-section', pageKey, sectionId } when a section is clicked (only with ?editor=1 inside an iframe)
 */
export function PreviewBridge({ pageKey, editor }: { pageKey: string; editor: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { type?: string; sectionId?: string } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'gws:refresh') router.refresh();
      if (data.type === 'gws:highlight') {
        document.querySelectorAll('[data-gws-highlight]').forEach((el) => el.removeAttribute('data-gws-highlight'));
        if (!data.sectionId) return;
        const el = document.querySelector(`[data-section-id="${CSS.escape(data.sectionId)}"]`);
        if (el) {
          el.setAttribute('data-gws-highlight', 'true');
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [router]);

  useEffect(() => {
    if (!editor || window.parent === window) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const section = target?.closest<HTMLElement>('[data-section-id]');
      if (!section) return;
      // In the editor, clicks select sections instead of navigating.
      if (target?.closest('a, button[type="submit"]')) e.preventDefault();
      window.parent.postMessage({ type: 'gws:select-section', pageKey, sectionId: section.dataset.sectionId }, window.location.origin);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [editor, pageKey]);

  return null;
}
