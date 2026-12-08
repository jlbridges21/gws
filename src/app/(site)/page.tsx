import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLiveContent } from '@/lib/site/content';
import { resolvePath, previewPageKey } from '@/lib/site/resolve';
import { buildMetadata } from '@/lib/site/metadata';
import { RenderResolved } from '@/components/site/render-resolved';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const content = await getLiveContent();
  const r = resolvePath(content, '/');
  return r ? buildMetadata(content, r) : {};
}

export default async function HomePage() {
  const content = await getLiveContent();
  const r = resolvePath(content, '/');
  if (!r || r.kind === 'redirect') notFound();
  return <RenderResolved resolved={r} ctx={{ content, mode: 'live', pageKey: previewPageKey(r) }} />;
}
