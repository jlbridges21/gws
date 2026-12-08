import type { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { listSitePaths } from '@/content/paths';
import { getLiveContent, getRedirect } from '@/lib/site/content';
import { resolvePath, previewPageKey } from '@/lib/site/resolve';
import { buildMetadata } from '@/lib/site/metadata';
import { RenderResolved } from '@/components/site/render-resolved';

export const revalidate = 3600;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

function toPath(slug: string[]): string {
  return '/' + slug.map((s) => encodeURIComponent(safeDecode(s))).join('/');
}
function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export async function generateStaticParams() {
  const content = await getLiveContent();
  return listSitePaths(content)
    .filter((p) => p !== '/')
    .map((p) => ({ slug: p.split('/').filter(Boolean).map(safeDecode) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const content = await getLiveContent();
  const r = resolvePath(content, toPath(slug));
  return r ? buildMetadata(content, r) : { title: 'Page Not Found', robots: { index: false } };
}

export default async function SitePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const path = toPath(slug);
  const content = await getLiveContent();
  const r = resolvePath(content, path);

  if (!r) {
    const target = await getRedirect(path);
    if (target) (target.permanent ? permanentRedirect : redirect)(target.destination);
    notFound();
  }
  if (r.kind === 'redirect') permanentRedirect(r.to);

  // Only the blog listings are paginated (reading searchParams makes just those requests dynamic).
  let page = 1;
  if (r.kind === 'blogIndex' || r.kind === 'category' || r.kind === 'tag' || r.kind === 'author') {
    const sp = await searchParams;
    const n = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page);
    if (Number.isInteger(n) && n > 1) page = n;
  }
  return <RenderResolved resolved={r} page={page} ctx={{ content, mode: 'live', pageKey: previewPageKey(r) }} />;
}
