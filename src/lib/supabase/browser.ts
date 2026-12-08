'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';

/** Browser client (anon key + user session). Used only for auth flows and direct media uploads. */
export function createBrowserSupabase() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
  );
}
