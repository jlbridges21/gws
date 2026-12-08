import { expect, test } from '@playwright/test';
import { signIn as login, sql } from './helpers';

/**
 * Drafts → edit → publish → live → restore. Uses the "Image cards" heading on the home page.
 * Requires the original site to be imported (npm run seed:site).
 */
test.describe('website versions', () => {
  test('editing a draft does not change the live site until published; restore rolls back', async ({ page, request }) => {
    test.setTimeout(180_000);
    const marker = `E2E heading ${Date.now()}`;
    const liveBefore = sql('select active_version_id from site_state');
    await login(page);
    await expect(page).toHaveURL(/\/admin$/);

    // Create a fresh draft from the live site
    await page.goto('/admin/sites/versions');
    await page.getByRole('button', { name: 'Create draft' }).click();
    const draftName = `E2E draft ${Date.now()}`;
    await page.getByLabel('Draft name').fill(draftName);
    await page.getByRole('button', { name: 'Create draft', exact: true }).last().click();
    await expect(page.getByText('Draft created')).toBeVisible();
    await page.locator('tr', { hasText: draftName }).getByRole('link', { name: 'Edit' }).click();
    await expect(page).toHaveURL(/sites\/content/);

    // Edit a section; autosave
    const panel = page.locator('aside[aria-label="Edit content"]');
    // Third section of the home page ("Image cards" — Popular Services)
    await panel.locator('li button', { hasText: 'Image cards' }).first().click();
    const heading = page.getByLabel('Heading', { exact: true });
    const original = await heading.inputValue();
    await heading.fill(marker);
    await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 15_000 });

    // Live site unchanged while the draft is unpublished
    expect(await (await request.get('/')).text()).not.toContain(marker);
    expect(sql('select active_version_id from site_state')).toBe(liveBefore);

    // Publish
    await page.getByRole('button', { name: 'Publish' }).first().click();
    await page.getByRole('button', { name: 'Publish to live website' }).click();
    await expect(page).toHaveURL(/\/admin\/sites$/, { timeout: 30_000 });
    await expect.poll(async () => (await (await request.get('/')).text()).includes(marker), { timeout: 15_000 }).toBe(true);

    // Restore the previous version
    await page.goto('/admin/sites/versions');
    const row = page.locator('tr', { has: page.getByText('Previously published') }).first();
    await row.getByRole('button', { name: 'Restore' }).click();
    await page.getByRole('button', { name: 'Restore to live' }).click();
    await expect(page.getByText(/Restored/)).toBeVisible();
    await expect.poll(async () => (await (await request.get('/')).text()).includes(marker), { timeout: 15_000 }).toBe(false);
    expect(original.length).toBeGreaterThan(0);
  });

  test('draft previews are private', async ({ request }) => {
    const id = sql(`select id from website_versions order by created_at desc limit 1`);
    const r = await request.get(`/admin/preview/${id}`, { maxRedirects: 0 });
    expect([302, 303, 307]).toContain(r.status());
    expect(r.headers()['location']).toContain('/admin/login');
  });
});
