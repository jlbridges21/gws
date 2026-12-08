import { NextResponse } from 'next/server';
import { performUnsubscribe } from '@/lib/email/unsubscribe-service';

/**
 * RFC 8058 one-click unsubscribe (List-Unsubscribe-Post: List-Unsubscribe=One-Click).
 * Mail providers POST here without user interaction; no auth, no cookies needed.
 */
export const dynamic = 'force-dynamic';

export async function POST(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const r = await performUnsubscribe(token);
  return NextResponse.json(r.ok ? { ok: true } : { ok: false, error: r.error }, { status: r.ok ? 200 : 400, headers: { 'X-Robots-Tag': 'noindex' } });
}

// A person opening the one-click URL in a browser gets the normal confirmation page.
export async function GET(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  return NextResponse.redirect(new URL(`/email/unsubscribe/${encodeURIComponent(token)}`, request.url), 303);
}
