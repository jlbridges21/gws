import Link from 'next/link';
import { FileText } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/admin/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { createClient } from '@/lib/supabase/server';
import { formatRelative } from '@/lib/format';
import { loadForms } from '@/lib/email/page-data';

export const metadata = { title: 'Forms' };

export default async function FormsPage() {
  const db = await createClient();
  const forms = await loadForms(db);
  const [{ data: settings }, { data: recipients }, counts] = await Promise.all([
    db.from('form_notification_settings').select('form_key, enabled'),
    db.from('form_notification_recipients').select('form_key, enabled'),
    Promise.all(
      forms.map(async (f) => {
        const [{ count }, { data: last }] = await Promise.all([
          db.from('form_submissions').select('id', { count: 'exact', head: true }).eq('form_key', f.key).eq('is_test', false),
          db.from('form_submissions').select('created_at').eq('form_key', f.key).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        ]);
        return [f.key, { count: count ?? 0, last: last?.created_at ?? null }] as const;
      }),
    ),
  ]);
  const enabled = new Map((settings ?? []).map((s) => [s.form_key, s.enabled]));
  const countMap = new Map(counts);
  const recipientCount = (k: string) => (recipients ?? []).filter((r) => r.form_key === k && r.enabled).length;

  return (
    <>
      <PageHeader title="Forms" description="Website forms, who gets notified about new submissions, and the emails customers receive." />
      {forms.length === 0 ? (
        <EmptyState icon={FileText} title="No forms yet" description="Forms appear here once they exist on the website." />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Form</TableHead>
                <TableHead>Submissions</TableHead>
                <TableHead className="hidden md:table-cell">Last submission</TableHead>
                <TableHead>Team notifications</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forms.map((f) => {
                const on = enabled.get(f.key) ?? false;
                const n = recipientCount(f.key);
                return (
                  <TableRow key={f.key}>
                    <TableCell>
                      <Link href={`/admin/sites/forms/${f.key}`} className="font-medium text-slate-900 hover:underline">{f.name}</Link>
                    </TableCell>
                    <TableCell>{countMap.get(f.key)?.count ?? 0}</TableCell>
                    <TableCell className="hidden text-slate-500 md:table-cell">{formatRelative(countMap.get(f.key)?.last)}</TableCell>
                    <TableCell className="text-slate-600">{on ? (n ? `On · ${n} recipient${n === 1 ? '' : 's'}` : 'On · no recipients yet') : 'Off'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
