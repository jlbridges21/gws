import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// Production-like configuration; the proxy reads these at module load.
beforeAll(() => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://garrettwebbsolutions.com';
  process.env.NEXT_PUBLIC_APP_URL = 'https://app.garrettwebbsolutions.com';
  process.env.APP_ENV = 'production';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:1';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-for-tests-only-xxxxxxxx';
});

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } }),
}));

async function run(url: string) {
  const { proxy } = await import('@/proxy');
  const u = new URL(url);
  return proxy(new NextRequest(url, { headers: { host: u.host } }));
}

describe('hostname routing (production)', () => {
  it('redirects www to the apex, keeping path and query', async () => {
    const r = await run('https://www.garrettwebbsolutions.com/gallery?x=1');
    expect(r.status).toBe(308);
    expect(r.headers.get('location')).toBe('https://garrettwebbsolutions.com/gallery?x=1');
  });
  it('never serves the platform on the public host', async () => {
    const r = await run('https://garrettwebbsolutions.com/admin/contacts');
    expect(r.status).toBe(404);
    expect(r.headers.get('x-middleware-rewrite')).toContain('/__not-found');
  });
  it('serves public pages normally on the public host (indexable)', async () => {
    const r = await run('https://garrettwebbsolutions.com/about-us');
    expect(r.status).toBe(200);
    expect(r.headers.get('x-robots-tag')).toBeNull();
  });
  it('sends the app host root and public paths to the platform', async () => {
    const r = await run('https://app.garrettwebbsolutions.com/');
    expect([307, 308]).toContain(r.status);
    expect(r.headers.get('location')).toBe('https://app.garrettwebbsolutions.com/admin');
    const r2 = await run('https://app.garrettwebbsolutions.com/gallery');
    expect(r2.headers.get('location')).toBe('https://app.garrettwebbsolutions.com/admin');
  });
  it('marks platform responses private and noindex', async () => {
    const r = await run('https://app.garrettwebbsolutions.com/admin/contacts');
    expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(r.headers.get('cache-control')).toBe('private, no-store');
  });
});
