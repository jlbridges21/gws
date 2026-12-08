import { PageHeader } from '@/components/admin/page-header';
import { SubNav } from '@/components/admin/sub-nav';

const ITEMS = [
  { href: '/admin/settings', label: 'Business', exact: true },
  { href: '/admin/settings/team', label: 'Team' },
  { href: '/admin/settings/email', label: 'Email' },
  { href: '/admin/settings/domains', label: 'Domains' },
  { href: '/admin/settings/integrations', label: 'Integrations' },
  { href: '/admin/settings/data', label: 'Data' },
  { href: '/admin/settings/activity', label: 'Activity' },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Settings" />
      <SubNav items={ITEMS} />
      {children}
    </>
  );
}
