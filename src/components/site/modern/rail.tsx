'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './icons';

/** Horizontal scroller with previous/next buttons (mouse users can't swipe). */
export function Rail({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const raf = requestAnimationFrame(update);
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [update]);
  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const item = el.firstElementChild as HTMLElement | null;
    const step = item ? item.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return (
    <div className="gm-rail-wrap">
      <div ref={ref} className="gm-rail" tabIndex={0} aria-label={label}>{children}</div>
      <div className="gm-wrap gm-rail-nav">
        <button type="button" className="gm-rail-btn gm-rail-prev" onClick={() => go(-1)} disabled={edges.start} aria-label="Previous photos"><Icon name="arrow" size={20} /></button>
        <button type="button" className="gm-rail-btn" onClick={() => go(1)} disabled={edges.end} aria-label="Next photos"><Icon name="arrow" size={20} /></button>
      </div>
    </div>
  );
}
