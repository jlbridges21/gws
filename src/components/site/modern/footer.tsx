import Link from 'next/link';
import type { RenderCtx } from '../types';
import { hrefFor } from '../types';
import { serviceAreaPath } from '@/content/paths';
import { SiteImage } from '../site-image';
import { Icon } from './icons';

const telHref = (phone: string) => `tel:+1${phone.replace(/\D/g, '').slice(-10)}`;
const currentYear = () => new Date().getFullYear();

export function ModernFooter({ ctx, cta = true }: { ctx: RenderCtx; cta?: boolean }) {
  const c = ctx.content;
  const b = c.business;
  const areas = c.collections.serviceAreas.filter((a) => a.published);
  const services = c.collections.services;
  const year = currentYear();
  const company = [
    { label: 'About us', href: c.pages.about.path },
    { label: 'Residential', href: c.pages.residential.path },
    { label: 'Commercial', href: c.pages.commercial.path },
    { label: 'Our work', href: c.pages.gallery.path },
    { label: 'Articles', href: c.blog.indexPath },
    { label: 'Contact', href: c.pages.contact.path },
  ];
  return (
    <footer className="gm-footer">
      {cta && (
        <div className="gm-wrap">
          <div className="gm-footer-cta">
            <div>
              <h2>Ready to see your property clean again?</h2>
              <p>Tell us what needs cleaning. We’ll get back to you quickly with a free, no-pressure quote.</p>
            </div>
            <div className="gm-footer-cta-actions">
              <Link href={hrefFor(ctx, c.pages.contact.path)} className="gm-btn gm-btn-primary gm-btn-lg">Get a free quote</Link>
              <a href={telHref(b.phone)} className="gm-btn gm-btn-ghost-light gm-btn-lg"><Icon name="phone" size={18} /> {b.phone}</a>
            </div>
          </div>
        </div>
      )}
      <div className="gm-wrap gm-footer-grid">
        <div className="gm-footer-brand">
          <span className="gm-footer-logo"><SiteImage image={b.logo} sizes="96px" alt={b.name} /></span>
          <p>Pressure and soft washing for homes and businesses across Tupelo, Oxford and Northeast Mississippi. Locally owned and fully insured.</p>
          <a href={telHref(b.phone)} className="gm-footer-phone"><Icon name="phone" size={18} /> {b.phone}</a>
          <div className="gm-socials">
            {b.socials.facebook && <a href={b.socials.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Icon name="facebook" /></a>}
            {b.socials.instagram && <a href={b.socials.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Icon name="instagram" /></a>}
          </div>
        </div>
        <nav aria-label="Services">
          <h3>Services</h3>
          <ul>{services.slice(0, 12).map((s) => <li key={s.id}>{s.href ? <Link href={hrefFor(ctx, s.href)}>{s.name}</Link> : <span>{s.name}</span>}</li>)}</ul>
        </nav>
        <nav aria-label="Service areas">
          <h3>Service areas</h3>
          <ul>{areas.map((a) => <li key={a.id}><Link href={hrefFor(ctx, serviceAreaPath(a.slug))}>{a.name}, {a.state}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Company">
          <h3>Company</h3>
          <ul>{company.map((l) => <li key={l.href}><Link href={hrefFor(ctx, l.href)}>{l.label}</Link></li>)}</ul>
        </nav>
      </div>
      <div className="gm-wrap gm-footer-base">
        <span>© {year} {b.legalName}. All rights reserved.</span>
        <span>Proudly serving Northeast Mississippi from Tupelo.</span>
      </div>
    </footer>
  );
}
