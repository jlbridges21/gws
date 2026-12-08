'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CornerDownLeft, KanbanSquare, Search, User } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { quickSearch, type SearchHit } from '@/lib/search/actions';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from './nav-items';

const PAGES = [
  ...NAV_ITEMS.map((n) => ({ title: n.label, href: n.href })),
  { title: 'Edit website', href: '/admin/sites/content' },
  { title: 'Email delivery history', href: '/admin/settings/email/history' },
  { title: 'Integrations', href: '/admin/settings/integrations' },
  { title: 'Team', href: '/admin/settings/team' },
  { title: 'Import / export data', href: '/admin/settings/data' },
];

/** ⌘K / Ctrl+K: jump to any contact, opportunity or page. */
export function CommandSearch({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const id = ++seq.current;
    const t = setTimeout(async () => {
      const r = q.trim().length >= 2 ? await quickSearch(q) : [];
      if (id === seq.current) { setHits(r); setActive(0); }
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim().toLowerCase();
  const pages = term ? PAGES.filter((p) => p.title.toLowerCase().includes(term)).slice(0, 4) : [];
  const items = [
    ...hits.map((h) => ({ key: `${h.kind}-${h.id}`, title: h.title, subtitle: h.subtitle, href: h.href, icon: h.kind === 'contact' ? User : KanbanSquare })),
    ...pages.map((p) => ({ key: p.href, title: p.title, subtitle: 'Go to page', href: p.href, icon: Search })),
  ];
  const go = (href: string) => { setOpen(false); setQ(''); router.push(href); };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn('flex h-9 w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-500 hover:bg-slate-100', compact && 'w-9 justify-center px-0')} aria-label="Search (Ctrl+K)">
        <Search className="size-4" />
        {!compact && <><span className="flex-1 text-left">Search…</span><kbd className="rounded border bg-white px-1.5 text-[10px] text-slate-400">⌘K</kbd></>}
      </button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(''); }}>
        <DialogContent className="gap-0 p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <div className="flex items-center gap-2 border-b px-3 pr-10">
            <Search className="size-4 text-slate-400" />
            <input
              autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts, opportunities, pages…"
              className="h-12 flex-1 bg-transparent text-sm outline-none" aria-label="Search"
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                if (e.key === 'Enter' && items[active]) { e.preventDefault(); go(items[active].href); }
              }}
            />
          </div>
          <ul className="max-h-80 overflow-y-auto p-1.5" role="listbox" aria-label="Results">
            {term.length < 2 && <li className="px-3 py-6 text-center text-sm text-slate-400">Type a name, email, phone number or service.</li>}
            {term.length >= 2 && items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">No matches.</li>}
            {items.map((it, i) => (
              <li key={it.key} role="option" aria-selected={i === active}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(it.href)} className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left', i === active && 'bg-slate-100')}>
                  <it.icon className="size-4 shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{it.title}</span>{it.subtitle && <span className="block truncate text-xs text-slate-500">{it.subtitle}</span>}</span>
                  {i === active && <CornerDownLeft className="size-3.5 text-slate-400" />}
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
