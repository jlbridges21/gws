import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { safeParseContent, type SiteContent } from '@/content/schema';

/** Uncached read of the currently published content (null on a fresh install). For admin tools only. */
export async function getPublishedContent(): Promise<{ id: string; content: SiteContent } | null> {
  const { data } = await createAdminClient().rpc('get_live_site');
  const d = data as { id?: string; content?: unknown } | null;
  if (!d?.id) return null;
  const parsed = safeParseContent(d.content);
  return parsed.success ? { id: d.id, content: parsed.data } : null;
}
