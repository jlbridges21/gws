'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from './icons';

type Item = { label: string; href: string; children: { label: string; href: string }[] };

/** Desktop navigation (with the Services dropdown) and the mobile hamburger menu. */
export function HeaderMenu({ items }: { items: Item[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSub, setMobileSub] = useState<number | null>(null);
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    closeRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenIndex(null);
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-gws-nav]')) setOpenIndex(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, [openIndex]);

  return (
    <>
      <nav className="gws-nav" aria-label="Main" data-gws-nav>
        <ul className="gws-nav-list">
          {items.map((item, i) => (
            <li key={item.href + item.label} className="gws-nav-item">
              {item.children.length > 0 ? (
                <>
                  <span style={{ display: 'flex', alignItems: 'center' }}>
                    <a className="gws-nav-link" href={item.href}>
                      {item.label}
                    </a>
                    <button
                      type="button"
                      className="gws-nav-link"
                      style={{ paddingLeft: 0 }}
                      aria-expanded={openIndex === i}
                      aria-controls={`${menuId}-sub-${i}`}
                      aria-label={`${item.label} menu`}
                      onClick={() => setOpenIndex(openIndex === i ? null : i)}
                    >
                      <ChevronDown className="gws-nav-caret" />
                    </button>
                  </span>
                  <ul id={`${menuId}-sub-${i}`} className="gws-submenu" data-open={openIndex === i}>
                    {item.children.map((c) => (
                      <li key={c.href + c.label}>
                        <a href={c.href}>{c.label}</a>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <a className="gws-nav-link" href={item.href}>
                  {item.label}
                </a>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <button
        ref={toggleRef}
        type="button"
        className="gws-hamburger"
        aria-label="Open menu"
        aria-expanded={mobileOpen}
        aria-controls={`${menuId}-mobile`}
        onClick={() => setMobileOpen(true)}
      >
        <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">
          <path d="M0 1h14M0 6h14M0 11h14" stroke="#000" strokeWidth="1.6" />
        </svg>
      </button>

      <div id={`${menuId}-mobile`} className="gws-mobile-menu" hidden={!mobileOpen} role="dialog" aria-modal="true" aria-label="Menu">
        <div className="gws-mobile-menu-close">
          <button ref={closeRef} type="button" aria-label="Close menu" onClick={() => { setMobileOpen(false); toggleRef.current?.focus(); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M17 7 7 17M7 7l10 10" />
            </svg>
          </button>
        </div>
        <ul>
          {items.map((item, i) => (
            <li key={item.href + item.label}>
              {item.children.length > 0 ? (
                <>
                  <div className="gws-mm-row">
                    <a href={item.href}>{item.label}</a>
                    <button type="button" aria-expanded={mobileSub === i} aria-label={`${item.label} submenu`} onClick={() => setMobileSub(mobileSub === i ? null : i)}>
                      <ChevronDown className="gws-nav-caret" />
                    </button>
                  </div>
                  {mobileSub === i && (
                    <ul className="gws-mm-sub">
                      {item.children.map((c) => (
                        <li key={c.href + c.label}>
                          <a href={c.href}>{c.label}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <a href={item.href}>{item.label}</a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
