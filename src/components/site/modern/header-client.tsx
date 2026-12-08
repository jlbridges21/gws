'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from './icons';

type Item = { label: string; href: string; children: { label: string; href: string }[] };

/** Desktop navigation with an accessible Services menu, plus the mobile slide-down menu. */
export function ModernNav({ items, phone, quote }: { items: Item[]; phone: { label: string; href: string }; quote: { label: string; href: string } }) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState<string | null>(null);
  const pathname = usePathname();
  useEffect(() => {
    // Close menus whenever the page changes.
    const t = setTimeout(() => { setOpen(false); setSub(null); }, 0);
    return () => clearTimeout(t);
  }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setSub(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    // Header gains a shadow once the page scrolls.
    const el = document.querySelector<HTMLElement>('[data-gm-header]');
    const onScroll = () => el?.toggleAttribute('data-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <nav className="gm-nav" aria-label="Main">
        <ul>
          {items.map((i) => (
            <li key={i.label} className={i.children.length ? 'gm-has-sub' : undefined} onMouseLeave={() => setSub(null)}>
              {i.children.length ? (
                <>
                  <button type="button" aria-expanded={sub === i.label} onClick={() => setSub(sub === i.label ? null : i.label)} onMouseEnter={() => setSub(i.label)}>
                    {i.label}<Icon name="chevron" size={14} />
                  </button>
                  <div className="gm-sub" data-open={sub === i.label || undefined}>
                    {i.href && i.href !== '#' && !i.children.some((c) => c.href === i.href) && <Link href={i.href}>All {i.label.toLowerCase()}</Link>}
                    {i.children.map((c) => <Link key={c.href} href={c.href}>{c.label}</Link>)}
                  </div>
                </>
              ) : (
                <Link href={i.href} aria-current={pathname?.endsWith(i.href) && i.href !== '/' ? 'page' : undefined}>{i.label}</Link>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <button type="button" className="gm-burger" aria-expanded={open} aria-controls="gm-mobile-menu" onClick={() => setOpen(!open)}>
        <Icon name={open ? 'close' : 'menu'} size={24} />
        <span className="gm-sr">{open ? 'Close menu' : 'Open menu'}</span>
      </button>
      <div id="gm-mobile-menu" className="gm-mobile" data-open={open || undefined}>
        <ul>
          {items.map((i) => (
            <li key={i.label}>
              <Link href={i.children.length && (!i.href || i.href === '#') ? i.children[0].href : i.href}>{i.label}</Link>
              {i.children.length > 0 && (
                <ul>{i.children.map((c) => <li key={c.href}><Link href={c.href}>{c.label}</Link></li>)}</ul>
              )}
            </li>
          ))}
        </ul>
        <div className="gm-mobile-cta">
          <a href={phone.href} className="gm-btn gm-btn-ghost-dark"><Icon name="phone" size={18} /> {phone.label}</a>
          <Link href={quote.href} className="gm-btn gm-btn-primary">{quote.label}</Link>
        </div>
      </div>
    </>
  );
}

/** Thumb-reachable call / quote bar on phones. */
export function MobileActionBar({ phone, quote }: { phone: { label: string; href: string }; quote: { label: string; href: string } }) {
  return (
    <div className="gm-actionbar" role="navigation" aria-label="Quick actions">
      <a href={phone.href}><Icon name="phone" size={18} /> {phone.label}</a>
      <Link href={quote.href} className="gm-actionbar-primary">{quote.label}</Link>
    </div>
  );
}
