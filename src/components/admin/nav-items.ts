import { LayoutDashboard, Globe, Users, KanbanSquare, Workflow, Settings } from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/sites', label: 'Sites', icon: Globe },
  { href: '/admin/contacts', label: 'Contacts', icon: Users },
  { href: '/admin/opportunities', label: 'Opportunities', icon: KanbanSquare },
  { href: '/admin/automations', label: 'Automations', icon: Workflow },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
] as const;
