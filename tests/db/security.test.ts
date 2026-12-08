/**
 * Database-level security & integrity tests. Runs against a throwaway local database
 * (gws_test) rebuilt from the migrations, independently of the UI.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import pg from 'pg';

const DB = 'gws_test';
const url = `postgres://localhost:5432/${DB}`;
let admin: pg.Client;

const ids = { alice: '', bob: '', mallory: '', aliceMember: '', bobMember: '' };

async function as(sub: string | null, fn: (c: pg.Client) => Promise<void>, role = sub ? 'authenticated' : 'anon') {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    await c.query('begin');
    await c.query(`set local role ${role}`);
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(sub ? { sub, role } : { role })]);
    await fn(c);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    await c.end();
  }
}

beforeAll(async () => {
  execFileSync('bash', ['supabase/local/reset.sh'], { env: { ...process.env, GWS_LOCAL_DB: DB }, stdio: 'pipe' });
  admin = new pg.Client({ connectionString: url });
  await admin.connect();
  const u = async (email: string) => (await admin.query(`insert into auth.users (email) values ($1) returning id`, [email])).rows[0].id as string;
  ids.alice = await u('alice@example.com');
  ids.bob = await u('bob@example.com');
  ids.mallory = await u('mallory@example.com');
  ids.aliceMember = (await admin.query(`insert into team_members (user_id, email) values ($1, 'alice@example.com') returning id`, [ids.alice])).rows[0].id;
  ids.bobMember = (await admin.query(`insert into team_members (user_id, email) values ($1, 'bob@example.com') returning id`, [ids.bob])).rows[0].id;
  await admin.query(`select submit_lead('{"idempotencyKey":"11111111-1111-4111-8111-111111111111","formKey":"quick_quote","name":"Test Lead","email":"lead@example.com","phoneNormalized":"+16625550000","data":{}}'::jsonb)`);
  await admin.query(`select seed_initial_site('{"schemaVersion":1,"pages":{}}'::jsonb, 1)`);
}, 60000);

afterAll(async () => {
  await admin?.end();
});

describe('anonymous visitors', () => {
  it('cannot read any business table', async () => {
    for (const t of ['contacts', 'opportunities', 'form_submissions', 'team_members', 'business_settings', 'email_jobs', 'email_messages', 'website_versions', 'automations', 'activity_logs']) {
      await expect(as(null, async (c) => { await c.query(`select * from ${t} limit 1`); })).rejects.toThrow(/permission denied/);
    }
  });
  it('cannot call privileged functions', async () => {
    await expect(as(null, async (c) => { await c.query(`select submit_lead('{}'::jsonb)`); })).rejects.toThrow(/permission denied/);
    await expect(as(null, async (c) => { await c.query(`select * from claim_email_jobs(10)`); })).rejects.toThrow(/permission denied/);
    await expect(as(null, async (c) => { await c.query(`select publish_draft(gen_random_uuid(), 1)`); })).rejects.toThrow(/permission denied/);
  });
  it('can read only the live published site', async () => {
    await as(null, async (c) => {
      const r = await c.query(`select get_live_site() as s`);
      expect(r.rows[0].s.content).toBeTruthy();
    });
  });
});

describe('signed-in users who are not team members', () => {
  it('see no data and cannot write', async () => {
    await as(ids.mallory, async (c) => {
      expect((await c.query('select * from contacts')).rowCount).toBe(0);
      expect((await c.query('select * from form_submissions')).rowCount).toBe(0);
      expect((await c.query('select * from team_members')).rowCount).toBe(0);
    });
    await expect(as(ids.mallory, async (c) => { await c.query(`insert into contacts (full_name) values ('x')`); })).rejects.toThrow(/row-level security/);
    await expect(as(ids.mallory, async (c) => { await c.query(`select move_opportunity(gen_random_uuid(), gen_random_uuid())`); })).rejects.toThrow(/not authorized/);
    await expect(as(ids.mallory, async (c) => { await c.query(`select dashboard_metrics(now() - interval '1 day', now())`); })).rejects.toThrow(/not authorized/);
  });
  it('cannot make themselves a team member', async () => {
    await expect(as(ids.mallory, async (c) => { await c.query(`insert into team_members (user_id, email) values ($1, 'mallory@example.com')`, [ids.mallory]); })).rejects.toThrow(/row-level security|permission denied/);
  });
});

describe('team members', () => {
  it('can read and write CRM data', async () => {
    await as(ids.alice, async (c) => {
      expect((await c.query('select * from contacts')).rowCount).toBeGreaterThan(0);
      await c.query(`insert into contacts (full_name) values ('Manual Contact')`);
    });
  });
  it('lose access immediately when revoked, even with a valid session', async () => {
    await as(ids.alice, async (c) => { await c.query('select revoke_team_member($1)', [ids.bobMember]); });
    await as(ids.bob, async (c) => {
      expect((await c.query('select * from contacts')).rowCount).toBe(0);
      expect((await c.query('select is_team_member() as m')).rows[0].m).toBe(false);
    });
    await expect(as(ids.bob, async (c) => { await c.query(`update contacts set full_name = 'pwned'`); })).resolves.toBeUndefined();
    const r = await admin.query(`select count(*)::int n from contacts where full_name = 'pwned'`);
    expect(r.rows[0].n).toBe(0);
  });
  it('cannot remove the last administrator', async () => {
    await expect(as(ids.alice, async (c) => { await c.query('select revoke_team_member($1)', [ids.aliceMember]); })).rejects.toThrow(/last administrator/);
  });
  it('cannot rewrite activity history', async () => {
    // No update policy exists, so RLS matches zero rows; the trigger blocks even privileged roles.
    await as(ids.alice, async (c) => { expect((await c.query(`update activity_logs set summary = 'x'`)).rowCount).toBe(0); });
    await expect(admin.query(`update activity_logs set summary = 'x'`)).rejects.toThrow(/append-only/);
    await expect(admin.query(`delete from activity_logs`)).rejects.toThrow(/append-only/);
  });
});

describe('website versions', () => {
  async function newDraft(name: string) {
    let id = '';
    await as(ids.alice, async (c) => {
      id = (await c.query(`insert into website_versions (name, kind, status, content, schema_version) values ($1, 'draft', 'draft', '{"schemaVersion":1,"pages":{"home":1}}', 1) returning id`, [name])).rows[0].id;
    });
    return id;
  }
  const liveId = async () => (await admin.query('select active_version_id from site_state')).rows[0].active_version_id as string;

  it('editing a draft never changes the live site; publishing swaps atomically', async () => {
    const before = await liveId();
    const d = await newDraft('Homepage updates');
    await as(ids.alice, async (c) => { await c.query(`select save_draft($1, '{"schemaVersion":1,"pages":{"home":2}}', 1, 1)`, [d]); });
    expect(await liveId()).toBe(before);
    let snap = '';
    await as(ids.alice, async (c) => { snap = (await c.query('select publish_draft($1, 2) as s', [d])).rows[0].s; });
    expect(await liveId()).toBe(snap);
    const s = (await admin.query('select kind, status, content, version_number from website_versions where id = $1', [snap])).rows[0];
    expect(s).toMatchObject({ kind: 'snapshot', status: 'published' });
    expect(s.content.pages.home).toBe(2);
    const draftAfter = (await admin.query('select status, published_snapshot_id from website_versions where id = $1', [d])).rows[0];
    expect(draftAfter).toEqual({ status: 'archived', published_snapshot_id: snap });
  });

  it('rejects stale edits and stale publishes (no silent overwrites)', async () => {
    const d = await newDraft('Concurrent');
    await as(ids.alice, async (c) => { await c.query(`select save_draft($1, '{"a":1}', 1, 1)`, [d]); });
    await expect(as(ids.alice, async (c) => { await c.query(`select save_draft($1, '{"a":2}', 1, 1)`, [d]); })).rejects.toThrow(/CONFLICT/);
    await expect(as(ids.alice, async (c) => { await c.query(`select publish_draft($1, 1)`, [d]); })).rejects.toThrow(/CONFLICT/);
  });

  it('published snapshots are immutable and cannot be deleted', async () => {
    const snap = await liveId();
    await expect(admin.query(`update website_versions set content = '{}' where id = $1`, [snap])).rejects.toThrow(/immutable/);
    await expect(admin.query(`delete from website_versions where id = $1`, [snap])).rejects.toThrow(/cannot be deleted/);
    await expect(as(ids.alice, async (c) => { await c.query(`select save_draft($1, '{}', 1, 1)`, [snap]); })).rejects.toThrow(/can no longer be edited/);
  });

  it('concurrent publishes of the same draft publish exactly once', async () => {
    const d = await newDraft('Race');
    const results = await Promise.allSettled([
      as(ids.alice, async (c) => { await c.query('select publish_draft($1, 1)', [d]); }),
      as(ids.alice, async (c) => { await c.query('select publish_draft($1, 1)', [d]); }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const n = (await admin.query('select count(*)::int n from website_versions where source_version_id = $1 and kind = $2', [d, 'snapshot'])).rows[0].n;
    expect(n).toBe(1);
  });

  it('restoring an old version only moves the pointer and leaves CRM data alone', async () => {
    const contactsBefore = (await admin.query('select count(*)::int n from contacts')).rows[0].n;
    const first = (await admin.query(`select id from website_versions where version_number = 1`)).rows[0].id;
    await as(ids.alice, async (c) => { await c.query('select restore_snapshot($1)', [first]); });
    expect(await liveId()).toBe(first);
    expect((await admin.query('select count(*)::int n from contacts')).rows[0].n).toBe(contactsBefore);
    const snaps = (await admin.query(`select count(*)::int n from website_versions where kind = 'snapshot'`)).rows[0].n;
    expect(snaps).toBeGreaterThanOrEqual(3); // newer versions are kept
  });

  it('drafts are invisible to non-members', async () => {
    await as(ids.mallory, async (c) => { expect((await c.query('select * from website_versions')).rowCount).toBe(0); });
  });
});

describe('lead capture', () => {
  it('is idempotent per submission key', async () => {
    const p = `{"idempotencyKey":"22222222-2222-4222-8222-222222222222","formKey":"quick_quote","name":"Repeat","email":"repeat@example.com","data":{}}`;
    const a = (await admin.query('select submit_lead($1::jsonb) r', [p])).rows[0].r;
    const b = (await admin.query('select submit_lead($1::jsonb) r', [p])).rows[0].r;
    expect(b).toMatchObject({ duplicate: true, submissionId: a.submissionId });
    const n = (await admin.query(`select count(*)::int n from opportunities where submission_id = $1`, [a.submissionId])).rows[0].n;
    expect(n).toBe(1);
  });
  it('lets a returning customer make a genuinely new inquiry (new opportunity, same contact)', async () => {
    const a = (await admin.query(`select submit_lead('{"idempotencyKey":"33333333-3333-4333-8333-333333333333","formKey":"quick_quote","name":"Return","email":"return@example.com","data":{}}'::jsonb) r`)).rows[0].r;
    const b = (await admin.query(`select submit_lead('{"idempotencyKey":"44444444-4444-4444-8444-444444444444","formKey":"quick_quote","name":"Return","email":"RETURN@example.com","data":{}}'::jsonb) r`)).rows[0].r;
    expect(b.contactId).toBe(a.contactId);
    expect(b.opportunityId).not.toBe(a.opportunityId);
    expect(b.match).toBe('matched');
  });
  it('flags conflicting identifiers instead of merging people', async () => {
    await admin.query(`select submit_lead('{"idempotencyKey":"55555555-5555-4555-8555-555555555555","formKey":"quick_quote","name":"Phone Owner","email":"owner@example.com","phoneNormalized":"+16625551111","data":{}}'::jsonb)`);
    const r = (await admin.query(`select submit_lead('{"idempotencyKey":"66666666-6666-4666-8666-666666666666","formKey":"quick_quote","name":"Someone Else","email":"else@example.com","phoneNormalized":"+16625551111","data":{}}'::jsonb) r`)).rows[0].r;
    expect(r.match).toBe('conflict');
    const c = (await admin.query('select needs_review from contacts where id = $1', [r.contactId])).rows[0];
    expect(c.needs_review).toBe(true);
  });
  it('queues one notification job per enabled recipient inside the same transaction', async () => {
    await admin.query(`insert into form_notification_recipients (form_key, email) values ('quick_quote','a@team.test'),('quick_quote','b@team.test')`);
    await admin.query(`insert into form_notification_recipients (form_key, email, enabled) values ('quick_quote','off@team.test', false)`);
    const r = (await admin.query(`select submit_lead('{"idempotencyKey":"77777777-7777-4777-8777-777777777777","formKey":"quick_quote","name":"Notify","email":"n@example.com","data":{}}'::jsonb) r`)).rows[0].r;
    const jobs = (await admin.query(`select to_email from email_jobs where submission_id = $1 and kind = 'notification' order by to_email`, [r.submissionId])).rows.map((x) => x.to_email);
    expect(jobs).toEqual(['a@team.test', 'b@team.test']);
  });
});
