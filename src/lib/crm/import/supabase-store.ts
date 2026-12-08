import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import type { ExistingContact, ExistingOpportunity, ImportStore } from './runner';

const CONTACT_COLS = 'id, external_id, first_name, last_name, full_name, company, email, email_normalized, phone, phone_normalized, address, source, assigned_to';
const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/**
 * ImportStore backed by the signed-in user's Supabase client (RLS applies).
 * Inserts go straight into the tables — never through submit_lead()/move_opportunity() —
 * so imports cannot trigger notifications or automations.
 */
export function supabaseImportStore(supabase: SupabaseClient<Database>): ImportStore {
  async function findBy(col: 'external_id' | 'email_normalized' | 'phone_normalized' | 'full_name', values: string[]): Promise<ExistingContact[]> {
    const out: ExistingContact[] = [];
    for (const part of chunk(values, 100)) {
      const { data, error } = await supabase.from('contacts').select(CONTACT_COLS).in(col, part).is('anonymized_at', null).limit(1000);
      if (error) throw new Error(error.message);
      out.push(...((data ?? []) as ExistingContact[]));
    }
    return out;
  }
  return {
    async findContacts(q) {
      const [a, b, c, d] = await Promise.all([findBy('external_id', q.externalIds), findBy('email_normalized', q.emails), findBy('phone_normalized', q.phones), findBy('full_name', q.names)]);
      const seen = new Set<string>();
      // Prefer non-archived contacts: order isn't guaranteed, so dedupe only.
      return [...a, ...b, ...c, ...d].filter((x) => !seen.has(x.id) && seen.add(x.id));
    },
    async insertContacts(rows) {
      const { error } = await supabase.from('contacts').insert(rows);
      if (error) throw new Error(error.code === '23505' ? 'A contact with this record ID already exists' : error.message);
    },
    async updateContact(id, patch) {
      const { error } = await supabase.from('contacts').update(patch).eq('id', id);
      if (error) throw new Error(error.message);
    },
    async findOpportunities(externalIds) {
      const out: ExistingOpportunity[] = [];
      for (const part of chunk(externalIds, 100)) {
        const { data, error } = await supabase.from('opportunities').select('id, external_id, contact_id, service, source, assigned_to, lost_reason').in('external_id', part).limit(1000);
        if (error) throw new Error(error.message);
        out.push(...(data ?? []));
      }
      return out;
    },
    async insertOpportunities(rows) {
      const { error } = await supabase.from('opportunities').insert(rows);
      if (error) throw new Error(error.code === '23505' ? 'An opportunity with this record ID already exists' : error.message);
    },
    async updateOpportunity(id, patch) {
      const { error } = await supabase.from('opportunities').update(patch).eq('id', id);
      if (error) throw new Error(error.message);
    },
    async insertNotes(rows) {
      const { error } = await supabase.from('notes').insert(rows);
      if (error) throw new Error(error.message);
    },
  };
}
