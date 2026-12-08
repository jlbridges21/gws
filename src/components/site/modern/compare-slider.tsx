'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { CompareImage } from '@/content/modern';
import { optimizedImg } from './optimized';

/**
 * Before/after slider built from ONE photo containing both shots (side by side or stacked).
 * Each half is shown full-size in its own layer; the "after" layer is clipped by the handle.
 * `sweep` plays one short wipe when the slider first scrolls into view (skipped with reduced motion).
 */
export function CompareSlider({ image, sweep = false, priority = false, className = '', aspect, showCaption = true }: { image: CompareImage; sweep?: boolean; priority?: boolean; className?: string; aspect?: string; showCaption?: boolean }) {
  const [pos, setPos] = useState(sweep ? 96 : 50);
  const [touched, setTouched] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const h = image.split !== 'v';
  const w = image.width ?? 1400;
  const ht = image.height ?? 1000;
  // Frames use a consistent crop (cover) so mixed photo sizes line up; the seam always stays centred.
  const ratio = aspect ?? (h ? '4 / 5' : '3 / 2');
  // Each layer is twice the frame's size, so ask for a correspondingly wide image.
  const pic = optimizedImg(image.src, { width: w, height: ht, sizes: h ? '(max-width: 700px) 180vw, 1100px' : '(max-width: 700px) 92vw, 640px' });

  useEffect(() => {
    if (!sweep || touched) return;
    const el = root.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { const r = requestAnimationFrame(() => setPos(50)); return () => cancelAnimationFrame(r); }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const keys = [[0, 96], [900, 22], [1500, 50]];
      const tick = (now: number) => {
        const t = now - start;
        let v = 50;
        for (let i = 1; i < keys.length; i++) {
          if (t <= keys[i][0]) {
            const [t0, v0] = keys[i - 1];
            const [t1, v1] = keys[i];
            const p = (t - t0) / (t1 - t0);
            const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            v = v0 + (v1 - v0) * ease;
            break;
          }
        }
        setPos(v);
        if (t < keys[keys.length - 1][0]) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [sweep, touched]);

  const before = image.beforeFirst ? 0 : 1;
  const layer = (half: 0 | 1): React.CSSProperties => h
    ? { width: '200%', height: '100%', left: half === 0 ? 0 : '-100%', top: 0 }
    : { width: '100%', height: '200%', top: half === 0 ? 0 : '-100%', left: 0 };
  const clip = h ? `inset(0 0 0 ${pos}%)` : `inset(${pos}% 0 0 0)`;

  return (
    <div ref={root} className={`gm-compare ${h ? '' : 'gm-compare-v'} ${className}`} style={{ aspectRatio: ratio }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...pic} alt="" aria-hidden className="gm-compare-img" style={layer(before as 0 | 1)} loading={priority ? 'eager' : 'lazy'} decoding="async" draggable={false} />
      <div className="gm-compare-after" style={{ clipPath: clip }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...pic} alt="" aria-hidden className="gm-compare-img" style={layer((1 - before) as 0 | 1)} loading={priority ? 'eager' : 'lazy'} decoding="async" draggable={false} />
      </div>
      <span className="gm-compare-tag gm-compare-tag-before" style={{ opacity: pos > 12 ? 1 : 0 }}>Before</span>
      <span className="gm-compare-tag gm-compare-tag-after" style={{ opacity: pos < 88 ? 1 : 0 }}>After</span>
      <div className="gm-compare-handle" style={h ? { left: `${pos}%` } : { top: `${pos}%` }} aria-hidden>
        <span className="gm-compare-knob"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      </div>
      <label htmlFor={id} className="gm-sr">Compare before and after: {image.alt || image.caption || 'project photo'}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(pos)}
        onChange={(e) => { setTouched(true); setPos(Number(e.target.value)); }}
        onPointerDown={() => setTouched(true)}
        className={`gm-compare-range ${h ? '' : 'gm-compare-range-v'}`}
        aria-valuetext={`${Math.round(100 - pos)}% after`}
      />
      {showCaption && image.caption && <span className="gm-compare-caption">{image.caption}</span>}
    </div>
  );
}
