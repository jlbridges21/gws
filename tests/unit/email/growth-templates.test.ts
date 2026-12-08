/** The ready-made follow-up, review-request and annual-reminder emails must be valid templates. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { validateTemplate } from '@/lib/email/template';

let db: pg.Client;
beforeAll(async () => { db = new pg.Client({ connectionString: 'postgres://localhost:5432/gws_local' }); await db.connect(); });
afterAll(async () => { await db?.end(); });

describe('growth automation templates', () => {
  it.each(['quote_follow_up_1', 'quote_follow_up_2', 'review_request', 'annual_reminder'])('%s validates for automations', async (key) => {
    const { rows } = await db.query(`select v.subject, v.preheader, v.body_doc from email_templates t join email_template_versions v on v.id = t.current_version_id where t.key = $1`, [key]);
    expect(rows).toHaveLength(1);
    const issues = validateTemplate({ subject: rows[0].subject, preheader: rows[0].preheader, doc: rows[0].body_doc }, 'automation');
    expect(issues.filter((i) => (i as { severity?: string }).severity !== 'warning')).toEqual([]);
  });
  it('ready-made automations start turned off', async () => {
    const { rows } = await db.query(`select key, status from automations where key in ('quote_follow_up','review_request','annual_reminder') order by key`);
    expect(rows.map((r) => r.status)).toEqual(['draft', 'draft', 'draft']);
  });
});
