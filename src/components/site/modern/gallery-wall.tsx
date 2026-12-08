'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { optimizedImg } from './optimized';

type Item = { id: string; src: string; alt: string; width?: number; height?: number; caption?: string };

/** Masonry photo wall with an accessible lightbox (native <dialog>, arrow keys to browse). */
export function GalleryWall({ items }: { items: Item[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (index !== null && !d.open) d.showModal();
    if (index === null && d.open) d.close();
  }, [index]);
  const go = (dir: number) => setIndex((i) => (i === null ? null : (i + dir + items.length) % items.length));
  const cur = index !== null ? items[index] : null;
  return (
    <>
      <ul className="gm-wall">
        {items.map((it, i) => (
          <li key={it.id}>
            <button type="button" onClick={() => setIndex(i)} aria-label={`Open photo: ${it.alt}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img {...optimizedImg(it.src, { width: it.width, height: it.height, sizes: '(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 360px' })} alt={it.alt} width={it.width} height={it.height} loading="lazy" decoding="async" />
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} className="gm-lightbox" onClose={() => setIndex(null)} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }} onClick={(e) => { if (e.target === e.currentTarget) setIndex(null); }}>
        {cur && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...optimizedImg(cur.src, { width: cur.width, height: cur.height, sizes: '92vw' })} alt={cur.alt} />
            <figcaption>{cur.caption || cur.alt} <span>{(index ?? 0) + 1} / {items.length}</span></figcaption>
          </figure>
        )}
        <button type="button" className="gm-lb-btn gm-lb-close" onClick={() => setIndex(null)} aria-label="Close"><Icon name="close" size={22} /></button>
        <button type="button" className="gm-lb-btn gm-lb-prev" onClick={() => go(-1)} aria-label="Previous photo"><Icon name="arrow" size={22} /></button>
        <button type="button" className="gm-lb-btn gm-lb-next" onClick={() => go(1)} aria-label="Next photo"><Icon name="arrow" size={22} /></button>
      </dialog>
    </>
  );
}
