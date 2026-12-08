import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { formNamesFromContent, loadBusinessInfo, loadLiveContent, prettyFormKey } from './business';

type DB = SupabaseClient<Database>;

/** Data every EmailEditor needs: team members for test sends + sender defaults for placeholders. */
export async function loadEditorSupport(db: DB) {
  const [{ data: members }, info] = await Promise.all([
    db.from('team_members').select('id, email, full_name').eq('status', 'active').order('created_at'),
    loadBusinessInfo(db),
  ]);
  return {
    members: (members ?? []).map((m) => ({ id: m.id, email: m.email, name: m.full_name })),
    defaults: { senderName: info.senderName, senderEmail: info.senderEmail, replyTo: info.defaultReplyTo },
    mailingAddress: info.mailingAddress,
  };
}

/** Known forms: keys from notification settings + submissions, names from the live website. */
export async function loadForms(db: DB): Promise<{ key: string; name: string }[]> {
  const [{ data: settings }, content] = await Promise.all([db.from('form_notification_settings').select('form_key'), loadLiveContent(db)]);
  const names = formNamesFromContent(content);
  const keys = new Set<string>([...(settings ?? []).map((s) => s.form_key), ...Object.keys(names)]);
  return Array.from(keys)
    .sort()
    .map((key) => ({ key, name: names[key] ?? prettyFormKey(key) }));
}

export const PAGE_SIZE = 25;
export function pageOf(v: string | string[] | undefined) {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
