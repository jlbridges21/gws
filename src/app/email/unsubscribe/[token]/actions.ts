'use server';
import { performUnsubscribe } from '@/lib/email/unsubscribe-service';

export type UnsubscribeState = { done: boolean; error?: string };

export async function unsubscribeAction(_prev: UnsubscribeState, form: FormData): Promise<UnsubscribeState> {
  const token = String(form.get('token') ?? '');
  const r = await performUnsubscribe(token);
  return r.ok ? { done: true } : { done: false, error: r.error };
}
