'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { searchContactsAction, type ContactHit } from '@/lib/email/actions';
import { cn } from '@/lib/utils';

/** Search existing contacts by name, email or phone. */
export function ContactPicker({ onPick, selectedId, placeholder = 'Search contacts by name, email or phone' }: { onPick: (c: ContactHit) => void; selectedId?: string | null; placeholder?: string }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ContactHit[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await searchContactsAction(q);
        if (alive) setHits(r);
      } finally {
        if (alive) setLoading(false);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);
  return (
    <div className="grid gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="pl-8" aria-label="Search contacts" />
      </div>
      <ul className="max-h-56 overflow-y-auto rounded-lg border border-slate-200" role="listbox" aria-label="Contacts">
        {hits.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">{loading ? 'Searching…' : 'No contacts found.'}</li>}
        {hits.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              role="option"
              aria-selected={selectedId === c.id}
              onClick={() => onPick(c)}
              className={cn('flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-slate-50', selectedId === c.id && 'bg-[#203056]/[0.06]')}
            >
              <span className="font-medium text-slate-900">{c.name}</span>
              <span className="text-xs text-slate-500">{c.email ?? 'No email address'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
