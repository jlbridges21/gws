import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { safeParseContent } from '@/content/schema';
import { getPublishedContent } from '@/lib/cms/live';
import { siteUrl } from '@/lib/env';
import { SeoEditor } from './seo-editor';
import { NoDraftNotice } from '@/components/cms/no-draft-notice';

export const metadata: Metadata = { title: 'SEO' };
export const dynamic = 'force-dynamic';

export default async function SeoPage({ searchParams }: { searchParams: Promise<{ version?: string; entry?: string }> }) {
  await requireMember();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: drafts } = await supabase.from('website_versions').select('id, name, revision, updated_at').eq('kind', 'draft').eq('status', 'draft').order('updated_at', { ascending: false });
  const current = drafts?.find((d) => d.id === sp.version) ?? drafts?.[0] ?? null;
  if (!current) {
    const live = await getPublishedContent();
    return <NoDraftNotice what="SEO settings" hasLive={!!live} />;
  }
  const { data: v } = await supabase.from('website_versions').select('content, revision').eq('id', current.id).single();
  const parsed = safeParseContent(v?.content);
  if (!parsed.success) return <p className="text-sm text-red-600">This draft’s content couldn’t be loaded. Create a new draft from the live website.</p>;
  return (
    <SeoEditor
      key={current.id}
      draft={{ id: current.id, name: current.name, revision: v!.revision }}
      drafts={(drafts ?? []).map((d) => ({ id: d.id, name: d.name }))}
      content={parsed.data}
      siteUrl={siteUrl()}
      initialEntry={sp.entry}
    />
  );
}
