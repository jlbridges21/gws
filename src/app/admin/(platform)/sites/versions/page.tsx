import type { Metadata } from 'next';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { listVersions } from '@/lib/cms/versions';
import { formatDateTime } from '@/lib/format';
import { VersionsTable } from './versions-table';

export const metadata: Metadata = { title: 'Website versions' };

export default async function VersionsPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  await requireMember();
  const { archived } = await searchParams;
  const supabase = await createClient();
  const [{ versions, liveId }, { data: s }] = await Promise.all([listVersions(), supabase.from('business_settings').select('timezone').single()]);
  const tz = s?.timezone ?? 'America/Chicago';
  const showArchived = archived === '1';
  const rows = versions
    .filter((v) => showArchived || v.status !== 'archived')
    .map((v) => ({
      ...v,
      createdLabel: formatDateTime(v.createdAt, tz),
      updatedLabel: formatDateTime(v.updatedAt, tz),
      publishedLabel: v.publishedAt ? formatDateTime(v.publishedAt, tz) : null,
    }));
  const order = { live: 0, draft: 1, previously_published: 2, archived: 3 } as const;
  rows.sort((a, b) => order[a.status] - order[b.status] || (b.versionNumber ?? 0) - (a.versionNumber ?? 0) || b.updatedAt.localeCompare(a.updatedAt));
  return <VersionsTable rows={rows} hasLive={!!liveId} showArchived={showArchived} archivedCount={versions.filter((v) => v.status === 'archived').length} />;
}
