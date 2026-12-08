import { createClient } from '@/lib/supabase/server';
import { safeParseContent } from '@/content/schema';
import { getPublishedContent } from '@/lib/cms/live';
import { NoDraftNotice } from './no-draft-notice';
import { FormFieldsEditor } from './form-fields-editor';

/**
 * Server wrapper for the "Fields" tab in Sites → Forms. Form labels/fields are part of the
 * versioned website content, so they're edited in a draft and go live when published.
 */
export async function FormFieldsTab({ formKey, version }: { formKey: string; version?: string }) {
  const supabase = await createClient();
  const { data: drafts } = await supabase.from('website_versions').select('id, name').eq('kind', 'draft').eq('status', 'draft').order('updated_at', { ascending: false });
  const current = drafts?.find((d) => d.id === version) ?? drafts?.[0] ?? null;
  if (!current) return <NoDraftNotice what="form fields" hasLive={!!(await getPublishedContent())} />;
  const { data: v } = await supabase.from('website_versions').select('content, revision').eq('id', current.id).single();
  const parsed = safeParseContent(v?.content);
  if (!parsed.success || !v) return <p className="text-sm text-red-600">This draft couldn’t be opened.</p>;
  if (!parsed.data.forms[formKey]) return <p className="text-sm text-slate-500">This form isn’t part of the selected draft.</p>;
  return <FormFieldsEditor key={current.id} draft={{ id: current.id, name: current.name, revision: v.revision }} drafts={drafts ?? []} content={parsed.data} formKey={formKey} />;
}
