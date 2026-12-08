import 'server-only';
import { createServerClient } from '@supabase/ssr';
import type { Database } from './database.types';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

/**
 * Supabase client acting as the signed-in user. All queries are subject to RLS
 * (team members only). Use this for everything a team member does.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const e = env();
  return createServerClient<Database>(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component; the proxy refreshes sessions instead.
        }
      },
    },
  });
}
