import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import manifest from './bundled-media.json';

type Entry = { url: string; filename: string; title: string; mime: string; size: number; width: number | null; height: number | null };

/**
 * Registers the original website images (bundled under public/site-assets, listed in
 * bundled-media.json by tools/gen-media-manifest.mjs) in the media library so they can be
 * reused and searched. Idempotent: existing URLs are skipped.
 */
export async function syncBundledMedia(): Promise<number> {
  const entries = manifest as Entry[];
  if (!entries.length) return 0;
  const admin = createAdminClient();
  const { data: existing } = await admin.from('media_assets').select('url').eq('source', 'bundled');
  const have = new Set((existing ?? []).map((e) => e.url));
  const rows = entries.filter((e) => !have.has(e.url)).map((e) => ({
    source: 'bundled', url: e.url, filename: e.filename, title: e.title, mime_type: e.mime, size_bytes: e.size, width: e.width, height: e.height,
  }));
  for (let i = 0; i < rows.length; i += 200) await admin.from('media_assets').insert(rows.slice(i, i + 200));
  return rows.length;
}

export const bundledMediaCount = (manifest as Entry[]).length;
