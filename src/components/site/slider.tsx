'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronSide } from './icons';

type Slide = { src: string; alt: string };

/** Accessible image carousel (arrows, dots, swipe, autoplay paused on hover/focus or reduced motion). */
export function ImageSlider({ slides, height, sizes, label }: { slides: Slide[]; height: number; sizes: string; label: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = slides.length;
  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => window.clearInterval(t);
  }, [paused, count]);

  return (
    <div
      className="gws-slider"
      style={{ height }}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="gws-slider-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, i) => (
          <div key={s.src + i} className="gws-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`} aria-hidden={i !== index}>
            <Image src={s.src} alt={s.alt} fill sizes={sizes} loading={i === 0 ? undefined : 'lazy'} style={{ objectFit: 'cover' }} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <button type="button" className="gws-slider-arrow gws-slider-prev" aria-label="Previous photo" onClick={() => go(index - 1)}>
            <ChevronSide dir="left" />
          </button>
          <button type="button" className="gws-slider-arrow gws-slider-next" aria-label="Next photo" onClick={() => go(index + 1)}>
            <ChevronSide dir="right" />
          </button>
          <div className="gws-slider-dots">
            {slides.map((s, i) => (
              <button key={s.src + i} type="button" aria-label={`Show photo ${i + 1}`} aria-current={i === index} onClick={() => go(i)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
