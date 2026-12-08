'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export async function setPassword(_: unknown, formData: FormData) {
  await assertMember();
  const parsed = z
    .object({ password: z.string().min(10, 'Use at least 10 characters.').max(128), confirm: z.string() })
    .refine((v) => v.password === v.confirm, { message: 'Passwords don’t match.' })
    .safeParse({ password: formData.get('password'), confirm: formData.get('confirm') });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid password.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: 'Couldn’t update your password. Try a different one.' };
  redirect('/admin');
}
