import { SubNav } from '@/components/admin/sub-nav';

const ITEMS = [
  { href: '/admin/sites', label: 'Overview', exact: true },
  { href: '/admin/sites/content', label: 'Content' },
  { href: '/admin/sites/versions', label: 'Versions' },
  { href: '/admin/sites/forms', label: 'Forms' },
  { href: '/admin/sites/media', label: 'Media' },
  { href: '/admin/sites/seo', label: 'SEO' },
];

export default function SitesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sites</h1>
      </div>
      <SubNav items={ITEMS} />
      {children}
    </>
  );
}
