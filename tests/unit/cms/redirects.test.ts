import { describe, expect, it } from 'vitest';
import { normalizeSourcePath, validateRedirect } from '@/lib/cms/redirects';

const ctx = (existing: { id: string; source_path: string; destination: string }[] = []) => ({ existing, pagePaths: ['/about-us', '/gallery'], siteHost: 'garrettwebbsolutions.com' });

describe('redirect validation', () => {
  it('normalizes paths and full URLs', () => {
    expect(normalizeSourcePath('old-page/')).toBe('/old-page');
    expect(normalizeSourcePath('https://garrettwebbsolutions.com/old?x=1#y')).toBe('/old');
    expect(normalizeSourcePath('/a b')).toBeNull();
    expect(normalizeSourcePath('//evil.com')).toBeNull();
  });
  it('accepts internal and https destinations', () => {
    expect(validateRedirect('/old', '/gallery', ctx())).toEqual({ source: '/old', destination: '/gallery' });
    expect(validateRedirect('/old', 'https://example.com/x', ctx())).toEqual({ source: '/old', destination: 'https://example.com/x' });
  });
  it('blocks unsafe or broken redirects', () => {
    expect(validateRedirect('/', '/gallery', ctx())).toHaveProperty('error');
    expect(validateRedirect('/admin/x', '/gallery', ctx())).toHaveProperty('error');
    expect(validateRedirect('/api/forms/submit', '/', ctx())).toHaveProperty('error');
    expect(validateRedirect('/about-us', '/gallery', ctx())).toHaveProperty('error'); // shadows live page
    expect(validateRedirect('/old', 'javascript:alert(1)', ctx())).toHaveProperty('error');
    expect(validateRedirect('/old', 'https://user:pw@evil.com', ctx())).toHaveProperty('error');
    expect(validateRedirect('/old', '/old', ctx())).toHaveProperty('error'); // self loop
    expect(validateRedirect('/old', 'https://www.garrettwebbsolutions.com/old', ctx())).toHaveProperty('error'); // loop via absolute URL
  });
  it('prevents duplicates and chains', () => {
    const existing = [{ id: '1', source_path: '/a', destination: '/b' }];
    expect(validateRedirect('/a', '/c', ctx(existing))).toHaveProperty('error'); // duplicate
    expect(validateRedirect('/x', '/a', ctx(existing))).toHaveProperty('error'); // dest is redirected
    expect(validateRedirect('/b', '/c', ctx(existing))).toHaveProperty('error'); // another points here
    expect(validateRedirect('/a', '/c', { ...ctx(existing), selfId: '1' })).toEqual({ source: '/a', destination: '/c' }); // editing itself
  });
});
