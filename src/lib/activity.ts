import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/supabase/database.types';

type LogInput = {
  type: string;
  summary: string;
  entityType?: string;
  entityId?: string | null;
  contactId?: string | null;
  opportunityId?: string | null;
  actorId?: string | null;
  details?: Record<string, unknown>;
};

/**
 * Append an activity entry. Never put secrets, tokens or unnecessary personal data in details.
 * Works with either the user client (RLS insert policy) or the admin client.
 */
export async function logActivity(supabase: SupabaseClient<Database>, a: LogInput) {
  const { error } = await supabase.from('activity_logs').insert({
    type: a.type,
    summary: a.summary,
    entity_type: a.entityType ?? null,
    entity_id: a.entityId ?? null,
    contact_id: a.contactId ?? null,
    opportunity_id: a.opportunityId ?? null,
    actor_type: a.actorId ? 'user' : 'system',
    actor_id: a.actorId ?? null,
    details: (a.details ?? {}) as Json,
  });
  if (error) console.error('[activity] failed to log', a.type, error.message);
}
