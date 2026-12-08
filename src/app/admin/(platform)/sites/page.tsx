import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink, Eye, Pencil } from 'lucide-react';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { listVersions } from '@/lib/cms/versions';
import { formatDateTime, formatRelative } from '@/lib/format';
import { siteUrl } from '@/lib/env';
import { buttonVariants } from '@/components/ui/button';
import { VersionBadge } from '@/components/cms/version-badge';
import { AddRedesignDraftButton, CreateDraftButton, ImportOriginalButton, UpdateRedesignDraftButton } from './overview-actions';
import { REDESIGN_DRAFT_NAME } from '@/content/redesign/build';
import { ScaledPreview } from '@/components/cms/scaled-preview';

export const metadata: Metadata = { title: 'Sites' };

export default async function SitesOverviewPage() {
  await requireMember();
  const supabase = await createClient();
  const [{ versions, liveId }, { data: s }] = await Promise.all([listVersions(), supabase.from('business_settings').select('timezone').single()]);
  const tz = s?.timezone ?? 'America/Chicago';
  const live = versions.find((v) => v.id === liveId) ?? null;
  const drafts = versions.filter((v) => v.status === 'draft');
  const lastEdited = drafts[0]?.updatedAt ?? null;
  const domain = siteUrl().replace(/^https?:\/\//, '');

  if (!live) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center">
        <h2 className="text-lg font-semibold">Set up the website</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Import the original Garrett Webb Solutions website content as the first live version. You can then edit it in drafts.</p>
        <div className="mt-5"><ImportOriginalButton /></div>
      </div>
    );
  }

  const redesign = drafts.find((d) => d.name === REDESIGN_DRAFT_NAME) ?? null;
  const featured = redesign ?? drafts[0] ?? null;
  // Drafts made before the service pages existed can be upgraded to the latest redesign.
  let redesignOutdated = false;
  if (redesign) {
    // Marker for the latest build: service-in-city pages (e.g. /house-washing-tupelo-ms).
    const { data: r } = await supabase.from('website_versions').select('marker:content->collections->localServices->0->>slug').eq('id', redesign.id).maybeSingle();
    redesignOutdated = !(r as { marker?: string | null } | null)?.marker;
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white px-5 py-4">
        <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
          <div><dt className="text-slate-500">Website</dt><dd className="font-medium">{domain}</dd></div>
          <div><dt className="text-slate-500">Live version</dt><dd className="font-medium">{live.name}{live.versionNumber ? <span className="font-normal text-slate-400"> · v{live.versionNumber}</span> : null}</dd></div>
          <div><dt className="text-slate-500">Last published</dt><dd>{formatDateTime(live.publishedAt, tz)}{live.publishedBy ? <span className="text-slate-500"> by {live.publishedBy}</span> : null}</dd></div>
          <div><dt className="text-slate-500">Last edited</dt><dd>{lastEdited ? formatRelative(lastEdited, tz) : 'No drafts in progress'}</dd></div>
        </dl>
        <div className="flex gap-2">
          <a href={siteUrl()} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}><ExternalLink /> View live website</a>
          <Link href="/admin/sites/content" className={buttonVariants({ size: 'sm' })}><Pencil /> Edit website</Link>
          <CreateDraftButton variant="outline" />
        </div>
      </div>

      {!versions.some((v) => v.name === REDESIGN_DRAFT_NAME && v.status !== 'archived') && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-primary/30 bg-primary/5 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Website 2.0 — modern redesign</h2>
            <p className="mt-0.5 max-w-2xl text-sm text-slate-600">A redesigned website with motion, before-and-after sliders, refreshed copy and 25 new local SEO articles for Tupelo and Oxford. It’s added as a draft — nothing changes on the live website until you publish it.</p>
          </div>
          <AddRedesignDraftButton />
        </div>
      )}

      {redesign && redesignOutdated && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-primary/30 bg-primary/5 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">An improved redesign is available</h2>
            <p className="mt-0.5 max-w-2xl text-sm text-slate-600">Adds a redesigned contact page, redesigned city pages, a Service areas menu, fleet washing and parking lot pages, and service-in-city pages for Tupelo and Oxford (like “Gutter cleaning in Tupelo”). Your edits to this draft would be replaced. The live website doesn’t change.</p>
          </div>
          <UpdateRedesignDraftButton id={redesign.id} />
        </div>
      )}

      <div className={featured ? 'grid gap-6 xl:grid-cols-2' : 'grid gap-6'}>
        <PreviewCard
          title="Live website"
          badge={<VersionBadge status="live" />}
          subtitle={`${live.name} — what visitors see at ${domain}`}
          src={`/admin/preview/${live.id}?editor=1`}
          openHref={siteUrl()}
          openLabel="Open live site"
        />
        {featured && (
          <PreviewCard
            title={featured.name}
            badge={<VersionBadge status="draft" />}
            subtitle={`Draft — not published. Edited ${formatRelative(featured.updatedAt, tz)}${featured.updatedBy ? ` by ${featured.updatedBy}` : ''}.`}
            src={`/admin/preview/${featured.id}?editor=1`}
            openHref={`/admin/preview/${featured.id}`}
            openLabel="Open live preview"
            actions={<Link href={`/admin/sites/content?version=${featured.id}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}><Pencil /> Edit draft</Link>}
          />
        )}
      </div>

      <div className="rounded-xl border bg-white">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-sm font-semibold">Drafts</h2>
          <Link href="/admin/sites/versions" className="text-sm text-slate-500 hover:text-slate-900">All versions & history →</Link>
        </div>
        {drafts.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">No drafts. Create one to start making changes without affecting the live website.</p>
        ) : (
          <ul className="divide-y">
            {drafts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-slate-500">Edited {formatRelative(d.updatedAt, tz)}{d.updatedBy ? ` by ${d.updatedBy}` : ''}</p>
                </div>
                <a href={`/admin/preview/${d.id}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'ghost', size: 'sm' })}><Eye /> Open live preview</a>
                <Link href={`/admin/sites/content?version=${d.id}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>Edit</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function PreviewCard({ title, badge, subtitle, src, openHref, openLabel, actions }: { title: string; badge: React.ReactNode; subtitle: string; src: string; openHref: string; openLabel: string; actions?: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><h2 className="truncate text-sm font-semibold">{title}</h2>{badge}</div>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className="flex gap-2">
          {actions}
          <a href={openHref} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm' })}><ExternalLink /> {openLabel}</a>
        </div>
      </div>
      <ScaledPreview src={src} title={`${title} preview`} height={1400} />
    </section>
  );
}
