import 'server-only';
import { createClient } from '@/lib/supabase/server';

export type VersionStatus = 'live' | 'draft' | 'previously_published' | 'archived';

export type VersionRow = {
  id: string;
  name: string;
  kind: 'draft' | 'snapshot';
  status: VersionStatus;
  versionNumber: number | null;
  revision: number;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
  publishedSnapshotId: string | null;
  sourceVersionId: string | null;
};

export const STATUS_LABEL: Record<VersionStatus, string> = {
  live: 'Live',
  draft: 'Draft',
  previously_published: 'Previously published',
  archived: 'Archived',
};

/** All versions with display status and member names, newest first. */
export async function listVersions(): Promise<{ versions: VersionRow[]; liveId: string | null }> {
  const supabase = await createClient();
  const [{ data: state }, { data: rows }, { data: members }] = await Promise.all([
    supabase.from('site_state').select('active_version_id').eq('id', 1).single(),
    supabase
      .from('website_versions')
      .select('id, name, kind, status, version_number, revision, created_at, created_by, updated_at, updated_by, published_at, published_by, published_snapshot_id, source_version_id')
      .order('updated_at', { ascending: false })
      .limit(200),
    supabase.from('team_members').select('id, full_name, email'),
  ]);
  const name = new Map((members ?? []).map((m) => [m.id, m.full_name || m.email.split('@')[0]]));
  const liveId = state?.active_version_id ?? null;
  const versions = (rows ?? []).map<VersionRow>((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind as 'draft' | 'snapshot',
    status: r.id === liveId ? 'live' : r.kind === 'snapshot' ? 'previously_published' : r.status === 'draft' ? 'draft' : 'archived',
    versionNumber: r.version_number,
    revision: r.revision,
    createdAt: r.created_at,
    createdBy: r.created_by ? name.get(r.created_by) ?? 'Former member' : 'System',
    updatedAt: r.updated_at,
    updatedBy: r.updated_by ? name.get(r.updated_by) ?? 'Former member' : null,
    publishedAt: r.published_at,
    publishedBy: r.published_by ? name.get(r.published_by) ?? 'Former member' : null,
    publishedSnapshotId: r.published_snapshot_id,
    sourceVersionId: r.source_version_id,
  }));
  return { versions, liveId };
}
