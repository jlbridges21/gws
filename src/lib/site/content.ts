import 'server-only';
import { unstable_cache } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { parseContent, type SiteContent } from '@/content/schema';

export const SITE_CONTENT_TAG = 'site-content';
export const SITE_SETTINGS_TAG = 'site-settings';
export const REDIRECTS_TAG = 'redirects';

/** Cache lifetime: an hour in production (publishing revalidates the tag immediately); short in local development. */
const CACHE_SECONDS = process.env.APP_ENV === 'development' ? 5 : 3600;

export type LiveSite = { versionId: string | null; publishedAt: string | null; content: SiteContent; source: 'database' | 'seed' };

/** Validated bundled seed content (the original website). Uncached; parsed on first import. */
export async function getBundledSeedContent(): Promise<SiteContent> {
  const { seedContent } = await import('@/content/seed');
  return seedContent;
}

type LiveRow = { id: string; content: unknown; schemaVersion: number; publishedAt: string | null } | null;

const readLiveRow = unstable_cache(
  async (): Promise<LiveRow> => {
    const { data, error } = await createAdminClient().rpc('get_live_site');
    if (error) throw new Error(`get_live_site failed: ${error.message}`);
    if (!data || typeof data !== 'object') return null;
    const row = data as { id?: string; content?: unknown; schemaVersion?: number; publishedAt?: string | null };
    if (!row.id || !row.content) return null;
    return { id: row.id, content: row.content, schemaVersion: row.schemaVersion ?? 1, publishedAt: row.publishedAt ?? null };
  },
  ['site-live-content-v1'],
  { tags: [SITE_CONTENT_TAG], revalidate: CACHE_SECONDS },
);

/** The published website (cached, tag `site-content`). Falls back to the bundled seed if nothing is published yet. */
export async function getLiveSite(): Promise<LiveSite> {
  try {
    const row = await readLiveRow();
    if (row) return { versionId: row.id, publishedAt: row.publishedAt, content: parseContent(row.content), source: 'database' };
  } catch (e) {
    console.error('[site] Could not load the live website content; using bundled content.', e instanceof Error ? e.message : e);
  }
  return { versionId: null, publishedAt: null, content: await getBundledSeedContent(), source: 'seed' };
}

export async function getLiveContent(): Promise<SiteContent> {
  return (await getLiveSite()).content;
}

export type GoogleAdsSettings = { conversionId: string; leadLabel: string | null; callLabel: string | null };
export type PublicSettings = {
  gaMeasurementId: string | null;
  gscVerification: string | null;
  timezone: string;
  googleReviewUrl: string | null;
  googleAds: GoogleAdsSettings | null;
  metaPixelId: string | null;
};

const readSettings = unstable_cache(
  async (): Promise<PublicSettings> => {
    const { data, error } = await createAdminClient().rpc('get_public_settings');
    if (error) throw new Error(`get_public_settings failed: ${error.message}`);
    const s = (data ?? {}) as { gaMeasurementId?: string | null; gscVerification?: string | null; timezone?: string | null; googleReviewUrl?: string | null; metaPixelId?: string | null; googleAds?: { conversionId?: string | null; leadLabel?: string | null; callLabel?: string | null } | null };
    const ads = s.googleAds && s.googleAds.conversionId && /^AW-\d{6,12}$/.test(s.googleAds.conversionId)
      ? { conversionId: s.googleAds.conversionId, leadLabel: s.googleAds.leadLabel || null, callLabel: s.googleAds.callLabel || null }
      : null;
    return {
      gaMeasurementId: s.gaMeasurementId || null,
      gscVerification: s.gscVerification || null,
      timezone: s.timezone || 'America/Chicago',
      googleReviewUrl: s.googleReviewUrl || null,
      googleAds: ads,
      metaPixelId: s.metaPixelId && /^\d{8,20}$/.test(s.metaPixelId) ? s.metaPixelId : null,
    };
  },
  ['site-public-settings-v2'],
  { tags: [SITE_SETTINGS_TAG], revalidate: CACHE_SECONDS },
);

/** GA measurement id + Search Console verification (cached, tag `site-settings`). */
export async function getPublicSettings(): Promise<PublicSettings> {
  try {
    return await readSettings();
  } catch (e) {
    console.error('[site] Could not load public settings.', e instanceof Error ? e.message : e);
    return { gaMeasurementId: null, gscVerification: null, timezone: 'America/Chicago', googleReviewUrl: null, googleAds: null, metaPixelId: null };
  }
}

export type RedirectTarget = { destination: string; permanent: boolean } | null;

const readRedirect = unstable_cache(
  async (path: string): Promise<RedirectTarget> => {
    const { data, error } = await createAdminClient().rpc('get_redirect', { p_path: path });
    if (error) throw new Error(`get_redirect failed: ${error.message}`);
    if (!data || typeof data !== 'object') return null;
    const r = data as { destination?: string; permanent?: boolean };
    return r.destination ? { destination: r.destination, permanent: r.permanent !== false } : null;
  },
  ['site-redirect-v1'],
  { tags: [REDIRECTS_TAG], revalidate: CACHE_SECONDS },
);

/** Redirect configured for an exact path (cached, tag `redirects`). */
export async function getRedirect(path: string): Promise<RedirectTarget> {
  try {
    return await readRedirect(path);
  } catch (e) {
    console.error('[site] Could not look up redirect.', e instanceof Error ? e.message : e);
    return null;
  }
}
