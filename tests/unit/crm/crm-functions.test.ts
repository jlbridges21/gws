/**
 * merge_contacts / anonymize_contact / set_initial_stage / crm list functions against the local
 * database, inside a transaction that is rolled back.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { randomUUID } from 'node:crypto';

const url = process.env.LOCAL_DATABASE_URL ?? 'postgres://localhost:5432/gws_local';
let c: pg.Client;
let available = true;
const tag = randomUUID().slice(0, 8);

const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await c.query(sql, params)).rows[0] as T;

beforeAll(async () => {
  c = new pg.Client({ connectionString: url });
  try {
    await c.connect();
  } catch {
    available = false;
    return;
  }
  await c.query('begin');
  const uid = (await one<{ id: string }>(`insert into auth.users (email) values ($1) returning id`, [`crm-fn-${tag}@example.test`])).id;
  await c.query(`insert into public.team_members (user_id, email) values ($1, $2)`, [uid, `crm-fn-${tag}@example.test`]);
  await c.query(`set local role authenticated`);
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated' })]);
});

afterAll(async () => {
  if (!available) return;
  await c.query('rollback').catch(() => undefined);
  await c.end();
});

async function lead(email: string, phone: string, name: string) {
  // submit_lead is service-role only; call it as the table owner for fixture purposes.
  await c.query('reset role');
  const r = await one<{ r: { contactId: string; opportunityId: string; submissionId: string; match: string } }>(
    `select public.submit_lead($1::jsonb) as r`,
    [JSON.stringify({ formKey: 'quick_quote', idempotencyKey: `crm-fn-${randomUUID()}`, name, email, phone, phoneNormalized: phone, data: { full_name: name, files: [] }, createOpportunity: true, isTest: true })],
  );
  await c.query(`set local role authenticated`);
  return r.r;
}

describe('CRM database functions', () => {
  it('merges a duplicate into the kept contact without deleting anything', async () => {
    if (!available) return;
    const a = await lead(`a-${tag}@example.test`, '+16625550881', 'Merge Keep');
    const b = await lead(`b-${tag}@example.test`, '+16625550882', 'Merge Away');
    await c.query(`insert into public.notes (contact_id, body) values ($1, 'note on b')`, [b.contactId]);
    await c.query(`select public.merge_contacts($1, $2)`, [a.contactId, b.contactId]);
    const kept = await one<{ n: number }>(`select count(*)::int n from public.opportunities where contact_id = $1`, [a.contactId]);
    expect(kept.n).toBe(2);
    expect((await one<{ n: number }>(`select count(*)::int n from public.form_submissions where contact_id = $1`, [a.contactId])).n).toBe(2);
    expect((await one<{ n: number }>(`select count(*)::int n from public.notes where contact_id = $1`, [a.contactId])).n).toBe(1);
    const merged = await one<{ archived_at: string | null }>(`select archived_at from public.contacts where id = $1`, [b.contactId]);
    expect(merged.archived_at).not.toBeNull();
    expect((await one<{ n: number }>(`select count(*)::int n from public.activity_logs where type = 'contact.merged' and contact_id = $1`, [a.contactId])).n).toBe(1);
    await c.query('savepoint s');
    await expect(c.query(`select public.merge_contacts($1, $1)`, [a.contactId])).rejects.toThrow(/two different contacts/);
    await c.query('rollback to savepoint s');
  });

  it('anonymizes a contact but keeps opportunity values', async () => {
    if (!available) return;
    const a = await lead(`anon-${tag}@example.test`, '+16625550883', 'Anon Person');
    await c.query(`update public.opportunities set value_cents = 50000 where id = $1`, [a.opportunityId]);
    await c.query(`insert into public.notes (contact_id, body) values ($1, 'private stuff')`, [a.contactId]);
    await c.query(`select public.anonymize_contact($1)`, [a.contactId]);
    const ct = await one<Record<string, unknown>>(`select full_name, email, phone, email_normalized, anonymized_at, archived_at from public.contacts where id = $1`, [a.contactId]);
    expect(ct).toMatchObject({ full_name: 'Deleted contact', email: null, phone: null, email_normalized: null });
    expect(ct.anonymized_at).not.toBeNull();
    expect(ct.archived_at).not.toBeNull();
    const sub = await one<Record<string, unknown>>(`select name, email, phone, data from public.form_submissions where id = $1`, [a.submissionId]);
    expect(sub).toMatchObject({ name: null, email: null, phone: null, data: { anonymized: true } });
    const opp = await one<{ value_cents: string; name: string }>(`select value_cents, name from public.opportunities where id = $1`, [a.opportunityId]);
    expect(Number(opp.value_cents)).toBe(50000);
    expect(opp.name).not.toContain('Anon Person');
    expect((await one<{ n: number }>(`select count(*)::int n from public.notes where contact_id = $1`, [a.contactId])).n).toBe(0);
    expect((await one<{ n: number }>(`select count(*)::int n from public.automation_enrollments where contact_id = $1 and status = 'active'`, [a.contactId])).n).toBe(0);
  });

  it('moves the "new inquiries start here" flag atomically', async () => {
    if (!available) return;
    const s = await one<{ id: string }>(`insert into public.pipeline_stages (name, color, position) values ('Initial test', '#000000', 998) returning id`);
    await c.query(`select public.set_initial_stage($1)`, [s.id]);
    const rows = (await c.query(`select id from public.pipeline_stages where is_initial and archived_at is null`)).rows;
    expect(rows).toEqual([{ id: s.id }]);
  });

  it('pages and filters contacts and opportunities', async () => {
    if (!available) return;
    const r = await one<{ r: { total: number; rows: { full_name: string }[] } }>(`select public.crm_contacts_page($1::jsonb) r`, [JSON.stringify({ q: 'Merge Keep', limit: 5 })]);
    expect(r.r.rows.some((x) => x.full_name === 'Merge Keep')).toBe(true);
    const byPhone = await one<{ r: { rows: { full_name: string }[] } }>(`select public.crm_contacts_page($1::jsonb) r`, [JSON.stringify({ q: '555-0881' })]);
    expect(byPhone.r.rows.map((x) => x.full_name)).toContain('Merge Keep');
    const o = await one<{ r: { total: number; rows: unknown[]; stages: Record<string, unknown> } }>(`select public.crm_opportunities_page($1::jsonb) r`, [JSON.stringify({ statuses: ['open'], limit: 1 })]);
    expect(o.r.rows.length).toBeLessThanOrEqual(1);
    expect(o.r.total).toBeGreaterThanOrEqual(1);
  });
});
