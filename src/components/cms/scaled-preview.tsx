'use client';

import { useEffect, useRef, useState } from 'react';

/** Renders a desktop-width page scaled down to fit its container (read-only thumbnail preview). */
export function ScaledPreview({ src, title, width = 1440, height = 1100 }: { src: string; title: string; width?: number; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={ref} className="relative w-full overflow-hidden bg-slate-100" style={{ height: height * scale }}>
      <iframe
        src={src}
        title={title}
        tabIndex={-1}
        loading="lazy"
        className="pointer-events-none absolute top-0 left-0 origin-top-left border-0 bg-white"
        style={{ width, height, transform: `scale(${scale})` }}
      />
    </div>
  );
}
