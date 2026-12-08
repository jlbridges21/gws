import { expect, test } from '@playwright/test';
import { ADMIN, ensureUser, login, sql } from './helpers';

test.describe('authentication & authorization', () => {
  test.beforeAll(() => ensureUser(ADMIN.email, ADMIN.password));

  test('protected pages redirect to sign-in', async ({ page }) => {
    for (const path of ['/admin', '/admin/contacts', '/admin/settings/team']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/login/);
    }
  });

  test('wrong password shows a friendly error', async ({ page }) => {
    await login(page, ADMIN.email, 'wrong-password');
    await expect(page.getByText('Incorrect email or password')).toBeVisible();
  });

  test('an uninvited account cannot get in', async ({ page }) => {
    ensureUser('stranger@example.com', 'stranger-pass-123');
    await login(page, 'stranger@example.com', 'stranger-pass-123');
    await expect(page.getByText('doesn’t have access')).toBeVisible();
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('team member signs in, sees the platform, and signs out', async ({ page }) => {
    await login(page);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    for (const label of ['Dashboard', 'Sites', 'Contacts', 'Opportunities', 'Automations', 'Settings']) {
      await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label })).toBeVisible();
    }
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('direct API/action access without a session is rejected', async ({ request }) => {
    const r = await request.get('/api/cron/email');
    expect(r.status()).toBe(401);
    const exp = await request.get('/admin/settings/data/export/contacts', { maxRedirects: 0 });
    expect([302, 303, 307, 401, 403]).toContain(exp.status());
  });

  test('revoked member loses access on their next request', async ({ page }) => {
    ensureUser('temp-member@example.com', 'temp-member-pass-1');
    sql(`delete from team_invitations where email = 'temp-member@example.com'`);
    sql(`insert into team_members (email, user_id, status) select 'temp-member@example.com', id, 'active' from auth.users where email = 'temp-member@example.com' on conflict do nothing`);
    sql(`update team_members set status = 'active', revoked_at = null where email = 'temp-member@example.com'`);
    await login(page, 'temp-member@example.com', 'temp-member-pass-1');
    await expect(page).toHaveURL(/\/admin$/);
    sql(`update team_members set status = 'revoked', revoked_at = now() where email = 'temp-member@example.com'`);
    await page.goto('/admin/contacts');
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
