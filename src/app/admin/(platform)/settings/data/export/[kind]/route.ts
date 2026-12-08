import { formatInTimeZone } from 'date-fns-tz';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { logActivity } from '@/lib/activity';
import { CSV_BOM, csvFilename, toCsvRow, type CsvValue } from '@/lib/csv';
import { DEFAULT_TZ } from '@/lib/format';
import { displayPhone } from '@/lib/phone';
import { submissionFields } from '@/lib/crm/submissions';
import { formLabel } from '@/lib/crm/labels';

export const dynamic = 'force-dynamic';

const PAGE = 1000;
type Row = Record<string, unknown>;
type Client = Awaited<ReturnType<typeof createClient>>;

type ExportDef = {
  label: string;
  file: string;
  /** Fetch one page of rows (ordered, stable). */
  page: (supabase: Client, from: number, to: number, url: URL) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
  columns: (tz: string, lookups: Lookups) => { header: string; value: (r: Row) => CsvValue }[];
};

type Lookups = { members: Map<string, string>; stages: Map<string, string> };

const t = (tz: string) => (v: unknown) => (typeof v === 'string' && v ? formatInTimeZone(new Date(v), tz, 'yyyy-MM-dd HH:mm:ss') : '');
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const dollars = (v: unknown) => (typeof v === 'number' ? (v / 100).toFixed(2) : '');

const EXPORTS: Record<string, ExportDef> = {
  contacts: {
    label: 'contacts',
    file: 'contacts',
    page: (s, a, b) =>
      s
        .from('contacts')
        .select('id, first_name, last_name, full_name, company, email, phone, address, source, assigned_to, needs_review, archived_at, anonymized_at, external_id, created_at, last_activity_at')
        .order('created_at')
        .order('id')
        .range(a, b),
    columns: (tz, l) => [
      { header: 'Contact ID', value: (r) => str(r.id) },
      { header: 'First name', value: (r) => str(r.first_name) },
      { header: 'Last name', value: (r) => str(r.last_name) },
      { header: 'Full name', value: (r) => str(r.full_name) },
      { header: 'Company', value: (r) => str(r.company) },
      { header: 'Email', value: (r) => str(r.email) },
      { header: 'Phone', value: (r) => displayPhone(str(r.phone)) },
      { header: 'Address', value: (r) => str(r.address) },
      { header: 'Lead source', value: (r) => str(r.source) },
      { header: 'Assigned to', value: (r) => (r.assigned_to ? (l.members.get(String(r.assigned_to)) ?? '') : '') },
      { header: 'Needs review', value: (r) => (r.needs_review ? 'Yes' : 'No') },
      { header: 'Archived', value: (r) => (r.archived_at ? 'Yes' : 'No') },
      { header: 'Personal data deleted', value: (r) => (r.anonymized_at ? 'Yes' : 'No') },
      { header: 'Imported ID', value: (r) => str(r.external_id) },
      { header: `Created (${tz})`, value: (r) => t(tz)(r.created_at) },
      { header: `Last activity (${tz})`, value: (r) => t(tz)(r.last_activity_at) },
    ],
  },
  opportunities: {
    label: 'opportunities',
    file: 'opportunities',
    page: (s, a, b) =>
      s
        .from('opportunities')
        .select('id, name, contact_id, value_cents, service, stage_id, status, lost_reason, assigned_to, source, archived_at, external_id, created_at, closed_at, stage_changed_at')
        .order('created_at')
        .order('id')
        .range(a, b),
    columns: (tz, l) => [
      { header: 'Opportunity ID', value: (r) => str(r.id) },
      { header: 'Name', value: (r) => str(r.name) },
      { header: 'Contact ID', value: (r) => str(r.contact_id) },
      { header: 'Value (USD)', value: (r) => dollars(r.value_cents) },
      { header: 'Service', value: (r) => str(r.service) },
      { header: 'Stage', value: (r) => l.stages.get(String(r.stage_id)) ?? '' },
      { header: 'Status', value: (r) => str(r.status) },
      { header: 'Lost reason', value: (r) => str(r.lost_reason) },
      { header: 'Assigned to', value: (r) => (r.assigned_to ? (l.members.get(String(r.assigned_to)) ?? '') : '') },
      { header: 'Lead source', value: (r) => str(r.source) },
      { header: 'Archived', value: (r) => (r.archived_at ? 'Yes' : 'No') },
      { header: 'Imported ID', value: (r) => str(r.external_id) },
      { header: `Created (${tz})`, value: (r) => t(tz)(r.created_at) },
      { header: `Closed (${tz})`, value: (r) => t(tz)(r.closed_at) },
      { header: `Stage changed (${tz})`, value: (r) => t(tz)(r.stage_changed_at) },
    ],
  },
  submissions: {
    label: 'form submissions',
    file: 'form-submissions',
    page: (s, a, b) =>
      s
        .from('form_submissions')
        .select('id, form_key, contact_id, opportunity_id, name, email, phone, address, service, message, data, form_snapshot, source_page, referrer, utm, match_status, is_test, created_at')
        .order('created_at')
        .order('id')
        .range(a, b),
    columns: (tz) => [
      { header: 'Submission ID', value: (r) => str(r.id) },
      { header: 'Form', value: (r) => formLabel(str(r.form_key)) },
      { header: `Submitted (${tz})`, value: (r) => t(tz)(r.created_at) },
      { header: 'Contact ID', value: (r) => str(r.contact_id) },
      { header: 'Opportunity ID', value: (r) => str(r.opportunity_id) },
      { header: 'Name', value: (r) => str(r.name) },
      { header: 'Email', value: (r) => str(r.email) },
      { header: 'Phone', value: (r) => displayPhone(str(r.phone)) },
      { header: 'Address', value: (r) => str(r.address) },
      { header: 'Service', value: (r) => str(r.service) },
      { header: 'Message', value: (r) => str(r.message) },
      { header: 'All fields', value: (r) => submissionFields(r.data, r.form_snapshot).map((f) => `${f.label}: ${f.value}`).join('\n') },
      { header: 'Page', value: (r) => str(r.source_page) },
      { header: 'Referrer', value: (r) => str(r.referrer) },
      { header: 'UTM', value: (r) => (r.utm && typeof r.utm === 'object' ? Object.entries(r.utm as Row).map(([k, v]) => `${k}=${str(v)}`).join('; ') : '') },
      { header: 'Match', value: (r) => str(r.match_status) },
      { header: 'Test', value: (r) => (r.is_test ? 'Yes' : 'No') },
    ],
  },
  notes: {
    label: 'notes',
    file: 'notes',
    page: (s, a, b) => s.from('notes').select('id, contact_id, opportunity_id, body, author_id, created_at, updated_at, edited').order('created_at').order('id').range(a, b),
    columns: (tz, l) => [
      { header: 'Note ID', value: (r) => str(r.id) },
      { header: 'Contact ID', value: (r) => str(r.contact_id) },
      { header: 'Opportunity ID', value: (r) => str(r.opportunity_id) },
      { header: 'Author', value: (r) => (r.author_id ? (l.members.get(String(r.author_id)) ?? '') : '') },
      { header: 'Note', value: (r) => str(r.body) },
      { header: `Created (${tz})`, value: (r) => t(tz)(r.created_at) },
      { header: 'Edited', value: (r) => (r.edited ? `Yes (${t(tz)(r.updated_at)})` : 'No') },
    ],
  },
  activity: {
    label: 'activity history',
    file: 'activity',
    page: (s, a, b) => s.from('activity_logs').select('id, type, summary, actor_type, actor_id, entity_type, entity_id, contact_id, opportunity_id, created_at').order('id').range(a, b),
    columns: (tz, l) => [
      { header: `When (${tz})`, value: (r) => t(tz)(r.created_at) },
      { header: 'Type', value: (r) => str(r.type) },
      { header: 'Summary', value: (r) => str(r.summary) },
      { header: 'By', value: (r) => (r.actor_type === 'user' ? (l.members.get(String(r.actor_id)) ?? 'Team member') : r.actor_type === 'visitor' ? 'Website visitor' : 'System') },
      { header: 'Record type', value: (r) => str(r.entity_type) },
      { header: 'Record ID', value: (r) => str(r.entity_id) },
      { header: 'Contact ID', value: (r) => str(r.contact_id) },
      { header: 'Opportunity ID', value: (r) => str(r.opportunity_id) },
    ],
  },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  let member;
  try {
    member = await assertMember();
  } catch {
    return new Response('Not signed in', { status: 401 });
  }
  const { kind } = await ctx.params;
  const url = new URL(req.url);
  const supabase = await createClient();

  // Import error report for one batch.
  if (kind === 'import-errors') {
    const batch = url.searchParams.get('batch') ?? '';
    if (!UUID.test(batch)) return new Response('Not found', { status: 404 });
    const { data: b } = await supabase.from('import_batches').select('id, filename, kind').eq('id', batch).maybeSingle();
    if (!b) return new Response('Not found', { status: 404 });
    const { data: errs } = await supabase.from('import_errors').select('row_number, error, raw').eq('batch_id', batch).order('row_number').limit(50000);
    const rawHeaders = [...new Set((errs ?? []).flatMap((e) => Object.keys((e.raw ?? {}) as Row)))];
    let body = CSV_BOM + toCsvRow(['Row', 'Problem', ...rawHeaders]);
    for (const e of errs ?? []) body += toCsvRow([e.row_number, e.error, ...rawHeaders.map((h) => str(((e.raw ?? {}) as Row)[h]))]);
    return new Response(body, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csvFilename(`import-errors-${(b.filename ?? b.kind).replace(/\.csv$/i, '')}`)}"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const def = EXPORTS[kind];
  if (!def) return new Response('Not found', { status: 404 });

  const [{ data: settings }, { data: members }, { data: stages }] = await Promise.all([
    supabase.from('business_settings').select('timezone').eq('id', 1).maybeSingle(),
    supabase.from('team_members').select('id, full_name, email').limit(500),
    supabase.from('pipeline_stages').select('id, name').limit(500),
  ]);
  const tz = settings?.timezone || DEFAULT_TZ;
  const lookups: Lookups = {
    members: new Map((members ?? []).map((m) => [m.id, m.full_name || m.email])),
    stages: new Map((stages ?? []).map((s) => [s.id, s.name])),
  };
  const columns = def.columns(tz, lookups);

  await logActivity(supabase, { type: 'export.downloaded', summary: `Exported ${def.label}`, actorId: member.id, details: { kind } });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode(CSV_BOM + toCsvRow(columns.map((c) => c.header))));
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await def.page(supabase, from, from + PAGE - 1, url);
        if (error) {
          controller.enqueue(encoder.encode(toCsvRow([`Export stopped early: ${error.message}`])));
          break;
        }
        const rows = data ?? [];
        let chunk = '';
        for (const r of rows) chunk += toCsvRow(columns.map((c) => c.value(r)));
        if (chunk) controller.enqueue(encoder.encode(chunk));
        if (rows.length < PAGE) break;
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${csvFilename(def.file, formatInTimeZone(new Date(), tz, 'yyyy-MM-dd'))}"`,
      'Cache-Control': 'no-store',
    },
  });
}
