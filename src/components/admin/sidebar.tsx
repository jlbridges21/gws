'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useRef, useState, useSyncExternalStore } from 'react';
import { ChevronsLeft, ChevronsRight, LogOut, Menu, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './nav-items';
import { CommandSearch } from './command-search';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

type Props = { member: { email: string; fullName: string | null; avatarUrl: string | null } };

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(href + '/');
}

function NavList({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 px-2">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href, 'exact' in item ? item.exact : false);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-9 items-center gap-3 rounded-md px-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900',
              active && 'bg-[#203056]/[0.07] text-[#203056] hover:bg-[#203056]/10 hover:text-[#203056]',
              collapsed && 'justify-center px-0',
            )}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            {!collapsed && <span>{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/admin" className={cn('flex items-center gap-2.5 px-4 py-4', collapsed && 'justify-center px-0')}>
      <Image src="/site-assets/brand/logo.png" alt="" width={32} height={32} className="size-8 rounded-full object-contain" priority />
      {!collapsed && (
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-slate-900">Garrett Webb</span>
          <span className="block text-xs text-slate-500">Solutions</span>
        </span>
      )}
    </Link>
  );
}

function UserMenu({ member, collapsed }: Props & { collapsed?: boolean }) {
  const signOutForm = useRef<HTMLFormElement>(null);
  const name = member.fullName || member.email.split('@')[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn('flex w-full items-center gap-2.5 rounded-md p-2 text-left hover:bg-slate-100 focus-visible:outline-2', collapsed && 'justify-center')}
        aria-label="Account menu"
      >
        {member.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={member.avatarUrl} alt="" className="size-8 rounded-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <span className="flex size-8 items-center justify-center rounded-full bg-slate-200 text-slate-600"><UserRound className="size-4" /></span>
        )}
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-slate-900">{name}</span>
            <span className="block truncate text-xs text-slate-500">{member.email}</span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuGroup><DropdownMenuLabel className="truncate">{member.email}</DropdownMenuLabel></DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/admin/settings/account" />}>
          <UserRound className="size-4" /> Account
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => signOutForm.current?.requestSubmit()}>
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
      <form ref={signOutForm} action="/admin/auth/signout" method="post" hidden />
    </DropdownMenu>
  );
}

// Collapsed state persists per browser (localStorage) and is read without a hydration mismatch.
const SIDEBAR_KEY = 'gws.sidebar';
const SIDEBAR_EVENT = 'gws-sidebar-change';
function subscribeSidebar(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(SIDEBAR_EVENT, cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener(SIDEBAR_EVENT, cb); };
}
function readSidebar() {
  try { return localStorage.getItem(SIDEBAR_KEY) === 'collapsed'; } catch { return false; }
}

export function AdminSidebar({ member }: Props) {
  const collapsed = useSyncExternalStore(subscribeSidebar, readSidebar, () => false);
  const toggle = () => {
    try { localStorage.setItem(SIDEBAR_KEY, collapsed ? 'open' : 'collapsed'); } catch {}
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  };
  return (
    <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 lg:flex', collapsed ? 'w-16' : 'w-60')}>
      <Brand collapsed={collapsed} />
      <div className={cn('px-2 pb-1', collapsed && 'flex justify-center')}><CommandSearch compact={collapsed} /></div>
      <div className="flex-1 overflow-y-auto py-2"><NavList collapsed={collapsed} /></div>
      <div className="border-t border-slate-200 p-2">
        <button
          type="button"
          onClick={toggle}
          className={cn('mb-1 flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-xs text-slate-500 hover:bg-slate-100', collapsed && 'justify-center px-0')}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="size-4" /> : <><ChevronsLeft className="size-4" /> Collapse</>}
        </button>
        <UserMenu member={member} collapsed={collapsed} />
      </div>
    </aside>
  );
}

export function MobileTopBar({ member }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="inline-flex size-9 items-center justify-center rounded-md hover:bg-slate-100" aria-label="Open navigation">
          <Menu className="size-5" />
        </SheetTrigger>
        <SheetContent side="left" className="flex w-72 flex-col p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Brand />
          <div className="flex-1 py-2"><NavList onNavigate={() => setOpen(false)} /></div>
          <div className="border-t p-2"><UserMenu member={member} /></div>
        </SheetContent>
      </Sheet>
      <span className="flex-1 text-sm font-semibold text-slate-900">Garrett Webb Solutions</span>
      <CommandSearch compact />
    </header>
  );
}
