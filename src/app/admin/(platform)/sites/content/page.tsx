import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { safeParseContent } from '@/content/schema';
import { getPublishedContent } from '@/lib/cms/live';
import { NoDraftNotice } from '@/components/cms/no-draft-notice';
import { ContentEditor } from '@/components/cms/content-editor';

export const metadata: Metadata = { title: 'Edit website' };
export const dynamic = 'force-dynamic';

export default async function ContentPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireMember();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: drafts } = await supabase.from('website_versions').select('id, name, updated_at').eq('kind', 'draft').eq('status', 'draft').order('updated_at', { ascending: false });
  const current = drafts?.find((d) => d.id === sp.version) ?? drafts?.[0] ?? null;
  if (!current) return <NoDraftNotice what="the website" hasLive={!!(await getPublishedContent())} />;
  const { data: v } = await supabase.from('website_versions').select('content, revision').eq('id', current.id).single();
  const parsed = safeParseContent(v?.content);
  if (!parsed.success || !v) return <p className="text-sm text-red-600">This draft couldn’t be opened because its content doesn’t match the current website structure. Create a new draft from the live website.</p>;
  return (
    <ContentEditor
      key={current.id}
      draft={{ id: current.id, name: current.name, revision: v.revision }}
      drafts={(drafts ?? []).map((d) => ({ id: d.id, name: d.name }))}
      content={parsed.data}
      initial={{ page: sp.page, section: sp.section, collection: sp.collection, item: sp.item, global: sp.global }}
    />
  );
}
