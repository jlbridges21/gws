import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { RedirectsManager } from './redirects-manager';

export const metadata: Metadata = { title: 'Redirects' };

export default async function RedirectsPage() {
  await requireMember();
  const supabase = await createClient();
  const { data } = await supabase.from('redirects').select('id, source_path, destination, permanent, enabled').order('source_path');
  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/admin/sites/seo" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft className="size-4" /> SEO</Link>
      <div>
        <h2 className="text-lg font-semibold">Redirects</h2>
        <p className="text-sm text-slate-500">Send visitors (and Google) from an old address to a new one. Redirects take effect immediately and aren’t part of website versions.</p>
      </div>
      <RedirectsManager rows={data ?? []} />
    </div>
  );
}
