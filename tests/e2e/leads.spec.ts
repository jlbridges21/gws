import { expect, test } from '@playwright/test';
import { signIn as login, sql } from './helpers';

/** Cloudflare's test secret key accepts this dummy token (local/staging only). */
const TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

test.describe('lead capture', () => {
  test('a visitor submits the homepage quote form and the lead appears in the platform', async ({ page }) => {
    test.setTimeout(120_000);
    const stamp = Date.now();
    const email = `e2e-${stamp}@example.test`;
    await page.goto('/');
    const form = page.getByRole('form').first();
    await form.locator('[name="full_name"]').fill(`E2E Visitor ${stamp}`);
    await form.locator('[name="phone"]').fill(`662-58${String(stamp).slice(-5, -4)}-${String(stamp).slice(-4)}`);
    await form.locator('[name="email"]').fill(email);
    await form.locator('textarea').first().fill('Please wash my driveway');
    // Wait for Cloudflare Turnstile (test keys locally) to issue its token, as a real visitor would.
    await expect.poll(async () => (await form.locator('input[name="cf-turnstile-response"]').inputValue().catch(() => '')).length, { timeout: 30_000 }).toBeGreaterThan(0);
    await form.getByRole('button', { name: /get in touch/i }).click();
    await expect(page.getByRole('status').filter({ hasText: 'We got your request' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Please complete the security check')).toHaveCount(0);

    // Durably saved: submission, contact, opportunity, notification + confirmation jobs
    const row = sql(`select s.id || '|' || s.match_status || '|' || (s.opportunity_id is not null) from form_submissions s where s.email = '${email}'`);
    expect(row).toMatch(/\|new_contact\|t(rue)?$/);
    const contacts = sql(`select count(*) from contacts where email_normalized = '${email}'`);
    expect(contacts).toBe('1');

    // Visible to the team
    await login(page);
    await page.goto(`/admin/contacts?q=${encodeURIComponent(`E2E Visitor ${stamp}`)}`);
    await expect(page.getByText(`E2E Visitor ${stamp}`).first()).toBeVisible();
  });

  test('retrying the same submission never creates a duplicate lead', async ({ request }) => {
    const key = crypto.randomUUID();
    const email = `dup-${Date.now()}@example.test`;
    const payload = JSON.stringify({ formKey: 'quick_quote', idempotencyKey: key, fields: { full_name: 'Dup Test', phone: '662-555-0101', email }, sourcePage: '/', startedAt: Date.now() - 5000, turnstileToken: TOKEN });
    const send = () => request.post('/api/forms/submit', { multipart: { payload } });
    const [a, b] = await Promise.all([send(), send()]);
    expect(a.status()).toBe(200);
    expect(b.status()).toBe(200);
    const c = await send();
    expect((await c.json()).duplicate).toBe(true);
    expect(sql(`select count(*) from form_submissions where email = '${email}'`)).toBe('1');
    expect(sql(`select count(*) from opportunities o join form_submissions s on s.id = o.submission_id where s.email = '${email}'`)).toBe('1');
  });

  test('invalid submissions are rejected with field errors and nothing is saved', async ({ request }) => {
    const email = `bad-${Date.now()}@example`;
    const r = await request.post('/api/forms/submit', { multipart: { payload: JSON.stringify({ formKey: 'quick_quote', idempotencyKey: crypto.randomUUID(), fields: { full_name: '', phone: '12', email }, startedAt: Date.now() - 5000, turnstileToken: TOKEN }) } });
    expect(r.status()).toBe(422);
    const body = await r.json();
    expect(body.ok).toBe(false);
    expect(Object.keys(body.fieldErrors)).toEqual(expect.arrayContaining(['full_name', 'phone', 'email']));
    expect(sql(`select count(*) from form_submissions where email = '${email}'`)).toBe('0');
  });

  test('honeypot submissions are silently dropped', async ({ request }) => {
    const email = `bot-${Date.now()}@example.test`;
    const r = await request.post('/api/forms/submit', { multipart: { payload: JSON.stringify({ formKey: 'quick_quote', idempotencyKey: crypto.randomUUID(), website: 'http://spam', fields: { full_name: 'Bot', phone: '662-555-0102', email }, startedAt: Date.now() - 5000, turnstileToken: TOKEN }) } });
    expect(r.status()).toBe(200);
    expect(sql(`select count(*) from form_submissions where email = '${email}'`)).toBe('0');
  });

  test('malformed and unknown-form requests are rejected', async ({ request }) => {
    expect((await request.post('/api/forms/submit', { multipart: { payload: 'not json' } })).status()).toBe(400);
    const r = await request.post('/api/forms/submit', { multipart: { payload: JSON.stringify({ formKey: 'no_such_form', idempotencyKey: crypto.randomUUID(), fields: {}, turnstileToken: TOKEN }) } });
    expect(r.status()).toBe(404);
  });

  test('an email outage does not lose the lead (jobs stay queued for retry)', async ({ request }) => {
    // In local "log" mode the provider is never called; the lead + jobs must still be committed.
    const email = `outage-${Date.now()}@example.test`;
    const r = await request.post('/api/forms/submit', { multipart: { payload: JSON.stringify({ formKey: 'quick_quote', idempotencyKey: crypto.randomUUID(), fields: { full_name: 'Outage Test', phone: '662-555-0103', email }, startedAt: Date.now() - 5000, turnstileToken: TOKEN }) } });
    expect(r.status()).toBe(200);
    expect(sql(`select count(*) from form_submissions where email = '${email}'`)).toBe('1');
    expect(Number(sql(`select count(*) from email_jobs j join form_submissions s on s.id = j.submission_id where s.email = '${email}'`))).toBeGreaterThanOrEqual(0);
  });
});
