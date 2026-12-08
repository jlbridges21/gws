import type { Metadata } from 'next';
import { CheckCircle2, CircleAlert, CircleHelp, ExternalLink } from 'lucide-react';
import { requireMember } from '@/lib/auth';
import { appUrl, siteUrl, env } from '@/lib/env';

export const metadata: Metadata = { title: 'Domains' };
export const dynamic = 'force-dynamic';

type Check = { state: 'connected' | 'elsewhere' | 'unreachable'; detail: string };

/** A domain is "connected" only when it actually answers with this application's marker header. */
async function check(url: string): Promise<Check> {
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (res.headers.get('x-gws-app') === '1') return { state: 'connected', detail: `Served by this platform (HTTP ${res.status}${url.startsWith('https') ? ', HTTPS' : ''})` };
    const server = res.headers.get('x-ghl-serve-region') ? 'GoHighLevel' : res.headers.get('server') ?? 'another provider';
    return { state: 'elsewhere', detail: `Currently served by ${server} (HTTP ${res.status})` };
  } catch {
    return { state: 'unreachable', detail: 'Could not reach this address from the server' };
  }
}

const ICON = {
  connected: <CheckCircle2 className="size-5 text-emerald-600" />,
  elsewhere: <CircleAlert className="size-5 text-amber-600" />,
  unreachable: <CircleHelp className="size-5 text-slate-400" />,
};

export default async function DomainsPage() {
  await requireMember();
  const site = siteUrl();
  const app = appUrl();
  const [siteCheck, appCheck] = await Promise.all([check(site + '/'), check(app + '/admin/login')]);
  const rows = [
    { label: 'Public website', url: site, check: siteCheck },
    { label: 'Business platform', url: app, check: appCheck },
  ];
  return (
    <div className="max-w-3xl space-y-6">
      <ul className="divide-y rounded-lg border bg-white">
        {rows.map((r) => (
          <li key={r.label} className="flex items-start gap-3 px-5 py-4">
            {ICON[r.check.state]}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{r.label}</p>
              <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-[#203056] hover:underline">{r.url.replace(/^https?:\/\//, '')} <ExternalLink className="size-3.5" /></a>
              <p className="mt-0.5 text-xs text-slate-500">{r.check.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <section className="rounded-lg border bg-white p-5 text-sm text-slate-600">
        <h2 className="mb-2 text-base font-semibold text-slate-900">Connecting a domain</h2>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>In Vercel, open the project → Settings → Domains and add <b>garrettwebbsolutions.com</b>, <b>www.garrettwebbsolutions.com</b> and <b>app.garrettwebbsolutions.com</b>.</li>
          <li>Vercel shows the exact DNS records to create. Add only those records at your DNS provider — do not change MX or other email records.</li>
          <li>Come back here: each address shows a green check once it’s actually served by this platform.</li>
        </ol>
        <p className="mt-3 text-xs text-slate-500">Full step-by-step instructions are in DEPLOYMENT.md. Environment: {env().APP_ENV}.</p>
      </section>
    </div>
  );
}
