import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Hostname routing:
 *   app.<domain>            -> administration platform (/admin/*), plus auth & API
 *   <domain>, www.<domain>  -> public website; /admin is NOT served on the public production host
 *   localhost / previews    -> both (admin under /admin) for development & staging
 * Authorization is enforced again in every page, action, route handler and by RLS —
 * this proxy only routes and refreshes sessions.
 */
const SITE_HOST = hostOf(process.env.NEXT_PUBLIC_SITE_URL);
const APP_HOST = hostOf(process.env.NEXT_PUBLIC_APP_URL);
const IS_PROD = process.env.APP_ENV === 'production';

function hostOf(u?: string) {
  try { return u ? new URL(u).host.toLowerCase() : ''; } catch { return ''; }
}

export async function proxy(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').toLowerCase();
  const { pathname } = request.nextUrl;
  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');

  // Canonical hostname: www -> apex
  if (SITE_HOST && host === `www.${SITE_HOST}`) {
    const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${SITE_HOST}`);
    return NextResponse.redirect(url, 308);
  }

  // Only a dedicated app hostname is platform-only. When the website and the platform share one
  // hostname (e.g. before the custom domains are connected), both are served from it.
  const onAppHost = !!APP_HOST && APP_HOST !== SITE_HOST && host === APP_HOST;
  const onPublicProdHost = IS_PROD && !!SITE_HOST && SITE_HOST !== APP_HOST && host === SITE_HOST;

  if (onAppHost && !isAdminPath && !pathname.startsWith('/api/')) {
    // The app subdomain serves only the platform.
    return NextResponse.redirect(new URL('/admin', request.url), 307);
  }
  if (onPublicProdHost && isAdminPath) {
    // Never expose the platform on the public website hostname.
    return NextResponse.rewrite(new URL('/__not-found', request.url), { status: 404 });
  }

  let response = NextResponse.next({ request });
  if (isAdminPath) {
    // Refresh the Supabase session cookie for platform requests.
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (toSet) => {
            toSet.forEach(({ name, value }) => request.cookies.set(name, value));
            response = NextResponse.next({ request });
            toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          },
        },
      },
    );
    await supabase.auth.getUser();
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Cache-Control', 'private, no-store');
  } else if (!IS_PROD) {
    // Staging / previews must never be indexed.
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|site-assets/|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|woff2?)$).*)'],
};
