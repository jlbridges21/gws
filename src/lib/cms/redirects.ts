/** Pure validation for redirects (unit-tested). */
export const RESERVED_PREFIXES = ['/admin', '/api', '/review', '/_next', '/email', '/site-assets', '/sitemap.xml', '/robots.txt', '/favicon.ico', '/icon.png'];

export function normalizeSourcePath(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  try {
    if (/^https?:\/\//i.test(s)) s = new URL(s).pathname; // allow pasting a full old URL
  } catch {
    return null;
  }
  if (!s.startsWith('/')) s = '/' + s;
  s = s.split('#')[0].split('?')[0];
  if (s.length > 1) s = s.replace(/\/+$/, '');
  if (!/^\/[A-Za-z0-9\-._~%!$&'()*+,;=:@/]*$/.test(s) || s.includes('//') || s.length > 300) return null;
  return s;
}

export type RedirectCheck = { source: string; destination: string } | { error: string };

export function validateRedirect(
  sourceInput: string,
  destinationInput: string,
  ctx: { existing: { id: string; source_path: string; destination: string }[]; pagePaths: string[]; selfId?: string; siteHost: string },
): RedirectCheck {
  const source = normalizeSourcePath(sourceInput);
  if (!source) return { error: 'The old address must be a path like /old-page.' };
  if (source === '/') return { error: 'The homepage can’t be redirected.' };
  if (RESERVED_PREFIXES.some((p) => source === p || source.startsWith(p + '/'))) return { error: 'That address is reserved by the platform.' };
  if (ctx.pagePaths.includes(source)) return { error: 'That address is a live page on the website. Hide or remove the page first.' };

  let destination = destinationInput.trim();
  if (!destination) return { error: 'Enter where visitors should go.' };
  let destPathForLoop: string | null = null;
  if (destination.startsWith('/')) {
    const d = normalizeSourcePath(destination);
    if (!d) return { error: 'The new address isn’t valid.' };
    destination = d + (destinationInput.includes('?') ? '?' + destinationInput.split('?')[1] : '');
    destPathForLoop = d;
  } else {
    let u: URL;
    try { u = new URL(destination); } catch { return { error: 'Use a path like /new-page or a full https:// address.' }; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { error: 'Only web addresses (https://) are allowed.' };
    if (u.username || u.password) return { error: 'That address isn’t allowed.' };
    destination = u.toString();
    if (u.host.replace(/^www\./, '') === ctx.siteHost.replace(/^www\./, '')) destPathForLoop = normalizeSourcePath(u.pathname);
  }
  if (destPathForLoop === source) return { error: 'A page can’t redirect to itself.' };
  const others = ctx.existing.filter((r) => r.id !== ctx.selfId);
  if (others.some((r) => r.source_path === source)) return { error: 'There is already a redirect for that address.' };
  if (destPathForLoop && others.some((r) => r.source_path === destPathForLoop)) return { error: 'The new address is itself redirected. Point directly to its final destination instead.' };
  if (others.some((r) => normalizeSourcePath(r.destination.startsWith('/') ? r.destination : (() => { try { const u = new URL(r.destination); return u.host.replace(/^www\./, '') === ctx.siteHost.replace(/^www\./, '') ? u.pathname : '__ext'; } catch { return '__ext'; } })()) === source)) {
    return { error: 'Another redirect points to this address, which would create a chain. Update that redirect instead.' };
  }
  return { source, destination };
}
