import { CreateDraftButton } from '@/app/admin/(platform)/sites/overview-actions';

/** Shown on editing screens when no draft exists yet — edits always happen in a draft. */
export function NoDraftNotice({ what, hasLive }: { what: string; hasLive: boolean }) {
  return (
    <div className="rounded-lg border bg-white p-8 text-center">
      <h2 className="text-base font-semibold">Create a draft to edit {what}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
        Changes are made in a private draft so the live website never changes by accident. {hasLive ? 'The draft starts as a copy of the live website.' : ''}
      </p>
      <div className="mt-4 flex justify-center"><CreateDraftButton variant="default" /></div>
    </div>
  );
}
