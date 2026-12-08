import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { safeParseContent } from '@/content/schema';
import { resolvePath, previewPageKey } from '@/lib/site/resolve';
import { buildMetadata } from '@/lib/site/metadata';
import { RenderResolved } from '@/components/site/render-resolved';
import { PreviewBridge } from '@/components/site/preview-bridge';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ versionId: string; path?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toPath(segs: string[] | undefined) {
  if (!segs || segs.length === 0) return '/';
  return '/' + segs.map((s) => {
    try {
      return encodeURIComponent(decodeURIComponent(s));
    } catch {
      return encodeURIComponent(s);
    }
  }).join('/');
}

async function loadVersion(versionId: string) {
  if (!UUID_RE.test(versionId)) return null;
  const supabase = await createClient(); // user session: RLS limits this to team members
  const { data } = await supabase.from('website_versions').select('id, name, kind, status, content, schema_version').eq('id', versionId).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { versionId, path } = await params;
  const version = await loadVersion(versionId);
  const parsed = version ? safeParseContent(version.content) : null;
  const r = parsed?.success ? resolvePath(parsed.data, toPath(path)) : null;
  const base = parsed?.success && r ? buildMetadata(parsed.data, r, { preview: true }) : {};
  return { ...base, robots: { index: false, follow: false }, title: { absolute: `Preview · ${(base.title as { absolute?: string } | undefined)?.absolute ?? version?.name ?? 'Draft'}` } };
}

export default async function PreviewPage({ params, searchParams }: Props) {
  await requireMember();
  const { versionId, path: segs } = await params;
  const sp = await searchParams;
  const editor = sp.editor === '1';
  const version = await loadVersion(versionId);
  if (!version) notFound();

  const parsed = safeParseContent(version.content);
  if (!parsed.success) {
    return (
      <div style={{ padding: 40, fontFamily: 'system-ui' }}>
        <h1>This version can’t be previewed</h1>
        <p>The saved content doesn’t match the current website format. Open it in the editor to fix the highlighted problems.</p>
      </div>
    );
  }
  const content = parsed.data;
  const linkBase = `/admin/preview/${versionId}`;
  const path = toPath(segs);
  const r = resolvePath(content, path);
  if (!r) notFound();
  if (r.kind === 'redirect') redirect(`${linkBase}${r.to === '/' ? '' : r.to}${editor ? '?editor=1' : ''}`);

  let page = 1;
  const n = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page);
  if (Number.isInteger(n) && n > 1) page = n;
  const pageKey = previewPageKey(r);

  return (
    <>
      <RenderResolved resolved={r} page={page} editor={editor} ctx={{ content, mode: 'preview', pageKey, linkBase: editor ? undefined : linkBase }} />
      <PreviewBridge pageKey={pageKey} editor={editor} />
      {!editor && (
        <div className="gws-preview-banner" role="status">
          Preview of {version.kind === 'draft' ? 'draft' : 'version'} “{version.name}” — not live
        </div>
      )}
    </>
  );
}
