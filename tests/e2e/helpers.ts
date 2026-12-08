import { execFileSync } from 'node:child_process';
import type { Page } from '@playwright/test';

export const ADMIN = { email: 'admin@example.com', password: 'local-admin-pass-1' };

/** LOCAL ONLY: run SQL against the local test database. */
export function sql(query: string): string {
  return execFileSync('psql', ['-h', '/tmp', '-d', process.env.GWS_LOCAL_DB ?? 'gws_local', '-tAc', query], { encoding: 'utf8' }).trim();
}

export function ensureUser(email: string, password: string) {
  execFileSync('node', ['tools/dev-stack/create-user.mjs', email, password], { stdio: 'pipe' });
}

export async function login(page: Page, email = ADMIN.email, password = ADMIN.password) {
  await page.goto('/admin/login');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/** Sign in and wait until the platform has loaded. */
export async function signIn(page: Page, email = ADMIN.email, password = ADMIN.password) {
  await login(page, email, password);
  await page.waitForURL((u) => u.pathname === '/admin', { timeout: 30_000 });
}
