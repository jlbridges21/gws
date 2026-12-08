/**
 * Email queue database behaviour (claiming, events) against a throwaway local database
 * (gws_email_test) rebuilt from the migrations. Never touches the dev database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import pg from 'pg';

const DB = 'gws_email_test';
const url = `postgres://localhost:5432/${DB}`;
let admin: pg.Client;
let contactId: string;

const client = async () => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  return c;
};

async function insertJobs(n: number, status = 'scheduled', prefix = 'job') {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const r = await admin.query(
      `insert into email_jobs (kind, idempotency_key, to_email, status, scheduled_for, contact_id) values ('manual', $1, 'x@example.com', $2, now() - interval '1 minute', $3) returning id`,
      [`${prefix}:${i}:${Math.random()}`, status, contactId],
    );
    ids.push(r.rows[0].id);
  }
  return ids;
}

beforeAll(async () => {
  execFileSync('bash', ['supabase/local/reset.sh'], { env: { ...process.env, GWS_LOCAL_DB: DB }, stdio: 'pipe' });
  admin = await client();
  contactId = (await admin.query(`insert into contacts (full_name, email, email_normalized) values ('Test Person', 'x@example.com', 'x@example.com') returning id`)).rows[0].id;
}, 120_000);

afterAll(async () => {
  await admin?.end();
});

describe('claim_email_jobs', () => {
  it('two concurrent workers never claim the same job', async () => {
    await admin.query(`update email_jobs set status = 'canceled' where status = 'scheduled'`);
    const ids = await insertJobs(30);
    const a = await client();
    const b = await client();
    try {
      // Worker A holds its claimed rows in an open transaction while B claims.
      await a.query('begin');
      const ra = (await a.query(`select id from claim_email_jobs(15, 120)`)).rows.map((r) => r.id);
      const rb = (await b.query(`select id from claim_email_jobs(15, 120)`)).rows.map((r) => r.id);
      await a.query('commit');
      expect(ra).toHaveLength(15);
      expect(rb).toHaveLength(15);
      expect(ra.filter((id) => rb.includes(id))).toEqual([]);
      expect(new Set([...ra, ...rb])).toEqual(new Set(ids));

      // And a true race: many parallel claims return disjoint sets.
      const more = await insertJobs(40, 'scheduled', 'race');
      const results = await Promise.all([a, b, a, b].map((c, i) => (i < 2 ? c : c).query(`select id from claim_email_jobs(10, 120)`)));
      const all = results.flatMap((r) => r.rows.map((x) => x.id));
      expect(new Set(all).size).toBe(all.length);
      expect(all.every((id) => more.includes(id))).toBe(true);
    } finally {
      await a.end();
      await b.end();
    }
  });

  it('never claims canceled, suppressed or future jobs; claim_email_job only claims scheduled', async () => {
    const [canceled] = await insertJobs(1, 'canceled', 'c');
    const [supp] = await insertJobs(1, 'suppressed', 's');
    const future = (await admin.query(`insert into email_jobs (kind, idempotency_key, to_email, scheduled_for) values ('manual', 'future', 'x@example.com', now() + interval '1 day') returning id`)).rows[0].id;
    const claimed = (await admin.query(`select id from claim_email_jobs(100, 120)`)).rows.map((r) => r.id);
    expect(claimed).not.toContain(canceled);
    expect(claimed).not.toContain(supp);
    expect(claimed).not.toContain(future);
    expect((await admin.query(`select * from claim_email_job($1)`, [canceled])).rowCount).toBe(0);
  });

  it('finish_email_job retry reschedules; canceled enrollment jobs stay canceled', async () => {
    const [id] = await insertJobs(1, 'scheduled', 'retry');
    await admin.query(`select * from claim_email_job($1)`, [id]);
    await admin.query(`select finish_email_job($1, 'retry', null, 'internal_server_error (500)', now() + interval '1 minute')`, [id]);
    const j = (await admin.query(`select status, last_error, attempts from email_jobs where id = $1`, [id])).rows[0];
    expect(j).toMatchObject({ status: 'scheduled', last_error: 'internal_server_error (500)', attempts: 1 });
    // finishing a job that isn't processing (e.g. canceled meanwhile) is a no-op
    await admin.query(`update email_jobs set status = 'canceled' where id = $1`, [id]);
    await admin.query(`select finish_email_job($1, 'sent', 'em_x', null, null)`, [id]);
    expect((await admin.query(`select status from email_jobs where id = $1`, [id])).rows[0].status).toBe('canceled');
  });
});

describe('apply_email_event', () => {
  it('is idempotent for duplicate deliveries and order-safe', async () => {
    const c = await client();
    try {
      await c.query('begin');
      const id = (await c.query(`insert into email_jobs (kind, idempotency_key, to_email, status, provider_message_id, contact_id) values ('manual', 'evt', 'Bounce@Example.com', 'sent', 'em_evt', $1) returning id`, [contactId])).rows[0].id;
      const apply = (evt: string, type: string, payload: object = {}) =>
        c.query(`select apply_email_event($1, $2, 'em_evt', now(), $3::jsonb) as r`, [evt, type, JSON.stringify({ type, data: { email_id: 'em_evt', ...payload } })]).then((r) => r.rows[0].r);
      expect(await apply('msg_1', 'email.delivered')).toBe('applied');
      expect(await apply('msg_1', 'email.delivered')).toBe('duplicate');
      expect((await c.query(`select count(*)::int as n from email_delivery_events where provider_event_id = 'msg_1'`)).rows[0].n).toBe(1);
      // a late "sent" never downgrades "delivered"
      expect(await apply('msg_2', 'email.sent')).toBe('applied');
      let j = (await c.query(`select status, delivered_at from email_jobs where id = $1`, [id])).rows[0];
      expect(j.status).toBe('delivered');
      expect(j.delivered_at).not.toBeNull();
      // hard bounce → bounced + suppression for all email
      await apply('msg_3', 'email.bounced', { bounce: { type: 'Permanent', message: 'Mailbox does not exist' } });
      j = (await c.query(`select status, status_reason from email_jobs where id = $1`, [id])).rows[0];
      expect(j).toMatchObject({ status: 'bounced', status_reason: 'Mailbox does not exist' });
      const s = (await c.query(`select scope, reason from email_suppressions where email_normalized = 'bounce@example.com'`)).rows;
      expect(s).toEqual([{ scope: 'all', reason: 'bounce' }]);
      expect(await apply('msg_4', 'email.opened')).toBe('ignored');
      expect(await apply('msg_5', 'email.delivered')).toBe('applied'); // recorded, but status stays bounced
      expect((await c.query(`select status from email_jobs where id = $1`, [id])).rows[0].status).toBe('bounced');
      expect(await c.query(`select apply_email_event('msg_6', 'email.delivered', 'em_unknown', now(), '{}')`).then((r) => r.rows[0].apply_email_event)).toBe('unknown_message');
    } finally {
      await c.query('rollback');
      await c.end();
    }
  });
});
