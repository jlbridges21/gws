/**
 * Proves that CSV imports never trigger notifications, automations or stage-change enrollments.
 *
 * Runs the real import logic (src/lib/crm/import/runner.ts) against the local database through a
 * pg-backed ImportStore, as an authenticated team member (RLS applies), inside a transaction that is
 * rolled back at the end — nothing is left behind.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { importContactsChunk, importOpportunitiesChunk, type ImportStore, type ExistingContact } from '@/lib/crm/import/runner';
import { buildContactRow, buildOpportunityRow } from '@/lib/crm/import/build';
import { suggestMapping } from '@/lib/crm/import/mapping';
import { parseCsvText } from '@/lib/crm/import/parse';

const url = process.env.LOCAL_DATABASE_URL ?? 'postgres://localhost:5432/gws_local';
let c: pg.Client;
let available = true;

const CONTACT_COLS = 'id, external_id, first_name, last_name, full_name, company, email, email_normalized, phone, phone_normalized, address, source, assigned_to';

function insertSql(table: string, rows: Record<string, unknown>[]) {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const values: unknown[] = [];
  const tuples = rows.map((r) => `(${cols.map((k) => (values.push(r[k] ?? null), `$${values.length}`)).join(',')})`);
  return { text: `insert into public.${table} (${cols.join(',')}) values ${tuples.join(',')}`, values };
}

function pgStore(db: pg.Client): ImportStore {
  return {
    async findContacts(q) {
      const { rows } = await db.query(
        `select ${CONTACT_COLS} from public.contacts where anonymized_at is null and (external_id = any($1) or email_normalized = any($2) or phone_normalized = any($3) or full_name = any($4))`,
        [q.externalIds, q.emails, q.phones, q.names],
      );
      return rows as ExistingContact[];
    },
    async insertContacts(rows) {
      const s = insertSql('contacts', rows);
      await db.query(s.text, s.values);
    },
    async updateContact(id, patch) {
      const keys = Object.keys(patch);
      await db.query(`update public.contacts set ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} where id = $1`, [id, ...keys.map((k) => (patch as Record<string, unknown>)[k])]);
    },
    async findOpportunities(ids) {
      const { rows } = await db.query(`select id, external_id, contact_id, service, source, assigned_to, lost_reason from public.opportunities where external_id = any($1)`, [ids]);
      return rows;
    },
    async insertOpportunities(rows) {
      const s = insertSql('opportunities', rows);
      await db.query(s.text, s.values);
    },
    async updateOpportunity(id, patch) {
      const keys = Object.keys(patch);
      await db.query(`update public.opportunities set ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} where id = $1`, [id, ...keys.map((k) => (patch as Record<string, unknown>)[k])]);
    },
    async insertNotes(rows) {
      const s = insertSql('notes', rows);
      await db.query(s.text, s.values);
    },
  };
}

const counts = async () => {
  const { rows } = await c.query(`select (select count(*) from public.email_jobs)::int as jobs, (select count(*) from public.automation_enrollments)::int as enrollments,
    (select count(*) from public.form_submissions)::int as submissions`);
  return rows[0] as { jobs: number; enrollments: number; submissions: number };
};

let stageId = '';
let memberId = '';

beforeAll(async () => {
  c = new pg.Client({ connectionString: url });
  try {
    await c.connect();
  } catch {
    available = false;
    return;
  }
  await c.query('begin');
  // Test fixtures (rolled back): a team member and two ACTIVE automations that would fire on a
  // new form submission or when an opportunity enters a stage.
  const uid = (await c.query(`insert into auth.users (email) values ($1) returning id`, [`import-test-${randomUUID()}@example.test`])).rows[0].id;
  memberId = (await c.query(`insert into public.team_members (user_id, email) values ($1, $2) returning id`, [uid, `import-test-${uid}@example.test`])).rows[0].id;
  stageId = (await c.query(`insert into public.pipeline_stages (name, color, position) values ('Import test stage', '#123456', 999) returning id`)).rows[0].id;
  const tpl = (await c.query(`insert into public.email_templates (name, audience) values ('Import test', 'customer') returning id`)).rows[0].id;
  const tv = (await c.query(`insert into public.email_template_versions (template_id, version, subject, body_doc) values ($1, 1, 'Hi', '{"type":"doc","content":[]}') returning id`, [tpl])).rows[0].id;
  for (const [trigger, stage] of [['stage_entered', stageId], ['form_submitted', null]] as const) {
    const a = (await c.query(`insert into public.automations (name, status, trigger_type, trigger_stage_id) values ($1, 'draft', $2, $3) returning id`, [`Import test ${trigger}`, trigger, stage])).rows[0].id;
    const v = (await c.query(`insert into public.automation_versions (automation_id, version, steps) values ($1, 1, $2) returning id`, [a, JSON.stringify([{ id: 's1', type: 'email', templateId: tpl, templateVersionId: tv }])])).rows[0].id;
    await c.query(`update public.automations set current_version_id = $2, status = 'active' where id = $1`, [a, v]);
  }
  // Act as that team member, with RLS.
  await c.query(`set local role authenticated`);
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]);
});

afterAll(async () => {
  if (!available) return;
  await c.query('rollback').catch(() => undefined);
  await c.end();
});

describe('CSV import has no side effects', () => {
  it('imports contacts and opportunities without queuing email or enrolling anyone', async () => {
    if (!available) return;
    const before = await counts();
    const store = pgStore(c);
    const batchId = (await c.query(`insert into public.import_batches (kind, filename, status, created_by) values ('contacts', 'test.csv', 'running', $1) returning id`, [memberId])).rows[0].id;
    const tag = randomUUID().slice(0, 8);

    const contactsCsv = parseCsvText(`Contact Id,First Name,Last Name,Email,Phone,Tags\nt-${tag}-1,Ivy,Import,ivy.${tag}@example.test,6625550991,vip\nt-${tag}-2,Max,Import,max.${tag}@example.test,,\n`);
    const cm = suggestMapping(contactsCsv.headers, 'contacts');
    const cRows = contactsCsv.rows.map((r, i) => buildContactRow(r, cm, { tz: 'America/Chicago', memberMap: {} }, i + 2));
    const cRes = await importContactsChunk(store, { batchId, duplicateMode: 'skip', actorId: memberId, newId: randomUUID }, cRows.map((b) => ({ rowNumber: b.rowNumber, raw: b.raw, draft: b.draft! })));
    expect(cRes.errors).toEqual([]);
    expect(cRes.created).toBe(2);

    // Re-importing the same file skips the duplicates.
    const again = await importContactsChunk(store, { batchId, duplicateMode: 'skip', actorId: memberId, newId: randomUUID }, cRows.map((b) => ({ rowNumber: b.rowNumber, raw: b.raw, draft: b.draft! })));
    expect(again).toMatchObject({ created: 0, skipped: 2 });

    // Opportunities straight into the stage that has an active "stage entered" automation, one with a brand-new contact.
    const oppCsv = parseCsvText(
      `Id,Opportunity Name,Contact Id,Contact Name,Email,Lead Value,Pipeline Stage,Status\no-${tag}-1,Ivy roof,t-${tag}-1,Ivy Import,,"$900",Import test stage,open\no-${tag}-2,New person,,Zed Import,zed.${tag}@example.test,250,Import test stage,won\n`,
    );
    const om = suggestMapping(oppCsv.headers, 'opportunities');
    const oRows = oppCsv.rows.map((r, i) => buildOpportunityRow(r, om, { tz: 'America/Chicago', memberMap: {} }, i + 2));
    const oRes = await importOpportunitiesChunk(
      store,
      { batchId, duplicateMode: 'skip', actorId: memberId, newId: randomUUID, stageMap: { 'import test stage': stageId }, defaultStageId: stageId, createMissingContacts: true },
      oRows.map((b) => ({ rowNumber: b.rowNumber, raw: b.raw, draft: b.draft! })),
    );
    expect(oRes.errors).toEqual([]);
    expect(oRes).toMatchObject({ created: 2, contactsCreated: 1 });

    const { rows: imported } = await c.query(`select stage_id, status, value_cents, import_batch_id from public.opportunities where external_id like $1 order by external_id`, [`o-${tag}-%`]);
    expect(imported).toHaveLength(2);
    expect(imported.every((o) => o.stage_id === stageId && o.import_batch_id === batchId)).toBe(true);
    expect(imported.map((o) => Number(o.value_cents))).toEqual([90000, 25000]);

    // THE GUARANTEE: no emails queued, no enrollments, no submissions.
    const after = await counts();
    expect(after).toEqual(before);

    // Control: the automations really are live — moving an opportunity through the normal
    // path (move_opportunity) DOES enroll, so the import's silence is not an accident.
    const { rows: other } = await c.query(`select id from public.pipeline_stages where archived_at is null and id <> $1 order by position limit 1`, [stageId]);
    const { rows: opp } = await c.query(`select id from public.opportunities where external_id = $1`, [`o-${tag}-1`]);
    await c.query(`select public.move_opportunity($1, $2, null)`, [opp[0].id, other[0].id]);
    await c.query(`select public.move_opportunity($1, $2, null)`, [opp[0].id, stageId]);
    const control = await counts();
    expect(control.enrollments).toBe(before.enrollments + 1);
    expect(control.jobs).toBe(before.jobs + 1);
  });
});
