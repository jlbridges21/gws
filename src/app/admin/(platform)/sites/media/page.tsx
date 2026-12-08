import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { bundledMediaCount, syncBundledMedia } from '@/lib/cms/bundled-media';
import { MediaLibrary } from './media-library';

export const metadata: Metadata = { title: 'Media' };
const PAGE = 48;

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; type?: string }> }) {
  await requireMember();
  const sp = await searchParams;
  const page = Math.max(0, Number(sp.page ?? 0) || 0);
  const supabase = await createClient();
  const { count: bundled } = await supabase.from('media_assets').select('id', { count: 'exact', head: true }).eq('source', 'bundled');
  // Register any original-website images not yet in the library (new ones arrive with code updates).
  if ((bundled ?? 0) < bundledMediaCount) await syncBundledMedia();

  let q = supabase
    .from('media_assets')
    .select('id, url, title, alt_text, mime_type, width, height, size_bytes, source, created_at', { count: 'exact' })
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE - 1);
  const term = (sp.q ?? '').trim().replace(/[%_,()]/g, ' ');
  if (term) q = q.or(`title.ilike.%${term}%,filename.ilike.%${term}%,alt_text.ilike.%${term}%`);
  if (sp.type === 'uploads') q = q.eq('source', 'upload');
  if (sp.type === 'original') q = q.eq('source', 'bundled');
  const { data, count } = await q;
  return (
    <MediaLibrary
      items={(data ?? []).map((d) => ({ id: d.id, url: d.url, title: d.title, altText: d.alt_text, mimeType: d.mime_type, width: d.width, height: d.height, sizeBytes: d.size_bytes, source: d.source, createdAt: d.created_at }))}
      total={count ?? 0}
      page={page}
      pageSize={PAGE}
      query={sp.q ?? ''}
      type={sp.type ?? 'all'}
    />
  );
}
