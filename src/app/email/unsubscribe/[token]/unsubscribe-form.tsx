'use client';
import { useActionState } from 'react';
import { unsubscribeAction, type UnsubscribeState } from './actions';

export function UnsubscribeForm({ token, masked }: { token: string; masked: string }) {
  const [state, action, pending] = useActionState<UnsubscribeState, FormData>(unsubscribeAction, { done: false });
  if (state.done) {
    return (
      <div role="status">
        <h1 className="text-xl font-semibold text-slate-900">You’re unsubscribed</h1>
        <p className="mt-2 text-sm text-slate-600">
          {masked} won’t receive promotional emails from us anymore. We may still reply to requests you send us.
        </p>
      </div>
    );
  }
  return (
    <form action={action}>
      <h1 className="text-xl font-semibold text-slate-900">Unsubscribe from promotional emails?</h1>
      <p className="mt-2 text-sm text-slate-600">
        We’ll stop sending promotional emails to <strong>{masked}</strong>. We may still reply to requests you send us.
      </p>
      <input type="hidden" name="token" value={token} />
      {state.error && <p className="mt-3 text-sm text-red-600" role="alert">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#203056] px-5 text-sm font-semibold text-white hover:bg-[#203056]/90 disabled:opacity-60"
      >
        {pending ? 'Unsubscribing…' : 'Unsubscribe'}
      </button>
    </form>
  );
}
