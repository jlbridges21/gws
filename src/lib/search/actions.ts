'use server';

import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export type SearchHit = { kind: 'contact' | 'opportunity'; id: string; title: string; subtitle: string; href: string };

/** Quick search across contacts and opportunities (RLS-scoped to team members). */
export async function quickSearch(q: string): Promise<SearchHit[]> {
  await assertMember();
  // Strip characters that have meaning in PostgREST filter syntax.
  const term = q.trim().replace(/[%_,()*\\]/g, ' ').slice(0, 80).trim();
  if (term.length < 2) return [];
  const digits = term.replace(/\D/g, '');
  const supabase = await createClient();
  const contactFilter = [`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, `company.ilike.%${term}%`, `address.ilike.%${term}%`];
  if (digits.length >= 4) contactFilter.push(`phone_normalized.ilike.%${digits}%`);
  const [contacts, opps] = await Promise.all([
    supabase.from('contacts').select('id, full_name, email, phone, archived_at').is('anonymized_at', null).or(contactFilter.join(',')).order('last_activity_at', { ascending: false }).limit(6),
    supabase.from('opportunities').select('id, name, status, value_cents, service').is('archived_at', null).or(`name.ilike.%${term}%,service.ilike.%${term}%`).order('updated_at', { ascending: false }).limit(6),
  ]);
  return [
    ...(contacts.data ?? []).map((c) => ({ kind: 'contact' as const, id: c.id, title: c.full_name || c.email || 'Unnamed contact', subtitle: [c.email, c.phone, c.archived_at ? 'archived' : null].filter(Boolean).join(' · '), href: `/admin/contacts/${c.id}` })),
    ...(opps.data ?? []).map((o) => ({ kind: 'opportunity' as const, id: o.id, title: o.name, subtitle: [o.status === 'open' ? 'Open' : o.status === 'won' ? 'Won' : 'Lost', o.service, o.value_cents ? `$${(o.value_cents / 100).toLocaleString()}` : null].filter(Boolean).join(' · '), href: `/admin/opportunities/${o.id}` })),
  ];
}
