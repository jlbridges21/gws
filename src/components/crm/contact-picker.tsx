'use client';

import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { searchContactsForPicker, type ContactPick } from '@/app/admin/(platform)/opportunities/actions';
import { contactDisplayName } from '@/lib/crm/types';
import { displayPhone } from '@/lib/phone';

/** Search-as-you-type contact chooser. */
export function ContactPicker({ value, onChange, id }: { value: ContactPick | null; onChange: (c: ContactPick | null) => void; id?: string }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<ContactPick[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (value) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await searchContactsForPicker(q);
      if (!cancelled) {
        setResults(res.ok ? (res.data ?? []) : []);
        setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, value]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">{contactDisplayName(value)}</p>
          <p className="truncate text-xs text-slate-500">{[value.email, value.phone ? displayPhone(value.phone) : null].filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label="Choose a different contact">
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <Input id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts by name, email or phone" className="pl-8" autoComplete="off" />
      </div>
      <ul className="mt-1.5 max-h-48 overflow-y-auto rounded-lg border border-slate-200" role="listbox" aria-label="Matching contacts">
        {loading && results.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Searching…</li>}
        {!loading && results.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No contacts found.</li>}
        {results.map((c) => (
          <li key={c.id} role="option" aria-selected={false}>
            <button type="button" className="block w-full px-3 py-2 text-left hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none" onClick={() => onChange(c)}>
              <span className="block truncate text-sm text-slate-900">{contactDisplayName(c)}</span>
              <span className="block truncate text-xs text-slate-500">{[c.email, c.phone ? displayPhone(c.phone) : null].filter(Boolean).join(' · ') || 'No contact info'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
