import { NextResponse, type NextRequest } from 'next/server';
import { getLiveContent, getPublicSettings } from '@/lib/site/content';

/** Short, shareable review link: garrettwebbsolutions.com/review → the Google review page. */
export async function GET(request: NextRequest) {
  const [settings, content] = await Promise.all([getPublicSettings(), getLiveContent()]);
  const target = settings.googleReviewUrl ?? content.business.socials.google ?? '/';
  return NextResponse.redirect(new URL(target, request.url), 307);
}
