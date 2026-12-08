'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertMember } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logActivity } from '@/lib/activity';
import { fail, friendlyDbError, ok, type ActionResult } from '@/lib/action-result';
import { isSafeSvg, MEDIA_MAX_BYTES, optimizeImage, slugifyFilename, sniffMedia } from '@/lib/cms/media';

export type MediaItem = { id: string; url: string; title: string; altText: string; mimeType: string; width: number | null; height: number | null; sizeBytes: number | null; source: string; createdAt: string };

export async function uploadMedia(formData: FormData): Promise<ActionResult<MediaItem[]>> {
  const member = await assertMember();
  const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return fail('Choose at least one file.');
  if (files.length > 20) return fail('Upload up to 20 files at a time.');
  const supabase = await createClient();
  const uploaded: MediaItem[] = [];
  const errors: string[] = [];
  for (const file of files) {
    if (file.size > MEDIA_MAX_BYTES) { errors.push(`${file.name}: larger than 15 MB`); continue; }
    const raw = new Uint8Array(await file.arrayBuffer());
    const kind = sniffMedia(raw);
    if (!kind) { errors.push(`${file.name}: unsupported file type`); continue; }
    if (kind.kind === 'svg' && !isSafeSvg(new TextDecoder().decode(raw))) { errors.push(`${file.name}: this SVG contains scripts or external references and can’t be used`); continue; }
    let out;
    try {
      out = await optimizeImage(raw, kind);
    } catch {
      errors.push(`${file.name}: the image appears to be damaged`);
      continue;
    }
    const base = slugifyFilename(file.name);
    // Immutable object key: replacing an image always creates a new object, so published
    // versions and sent emails that reference the old one never change.
    const path = `uploads/${crypto.randomUUID()}/${base}.${out.ext}`;
    const { error: upErr } = await supabase.storage.from('media').upload(path, out.data, { contentType: out.mime, upsert: false, cacheControl: '31536000' });
    if (upErr) { errors.push(`${file.name}: upload failed`); console.error('[media] upload', upErr.message); continue; }
    const url = supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
    const title = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 120);
    const { data, error } = await supabase
      .from('media_assets')
      .insert({ source: 'upload', storage_path: path, url, filename: `${base}.${out.ext}`, title, mime_type: out.mime, size_bytes: out.data.byteLength, width: out.width ?? null, height: out.height ?? null, created_by: member.id })
      .select('id, url, title, alt_text, mime_type, width, height, size_bytes, source, created_at')
      .single();
    if (error || !data) { errors.push(`${file.name}: could not be saved`); continue; }
    uploaded.push({ id: data.id, url: data.url, title: data.title, altText: data.alt_text, mimeType: data.mime_type, width: data.width, height: data.height, sizeBytes: data.size_bytes, source: data.source, createdAt: data.created_at });
  }
  if (uploaded.length) await logActivity(supabase, { type: 'media.uploaded', summary: `Uploaded ${uploaded.length} file${uploaded.length === 1 ? '' : 's'} to the media library`, actorId: member.id });
  revalidatePath('/admin/sites/media');
  if (!uploaded.length) return fail(errors.join('. ') || 'Nothing was uploaded.');
  return ok(uploaded, errors.length ? `Uploaded ${uploaded.length}. Skipped: ${errors.join('; ')}` : `Uploaded ${uploaded.length} file${uploaded.length === 1 ? '' : 's'}`);
}

export async function updateMedia(id: string, input: { title: string; altText: string }): Promise<ActionResult> {
  await assertMember();
  const v = z.object({ title: z.string().trim().min(1, 'Give the file a name.').max(120), altText: z.string().trim().max(300) }).safeParse(input);
  if (!v.success) return fail(v.error.issues[0].message);
  const supabase = await createClient();
  const { error } = await supabase.from('media_assets').update({ title: v.data.title, alt_text: v.data.altText }).eq('id', id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath('/admin/sites/media');
  return ok(undefined, 'Saved');
}

export type MediaUsage = { live: boolean; drafts: { id: string; name: string }[]; snapshots: number; emails: number };

export async function getMediaUsage(id: string): Promise<ActionResult<MediaUsage>> {
  await assertMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('media_usage', { p_media_id: id });
  if (error || !data) return fail(friendlyDbError(error));
  return ok(data as unknown as MediaUsage);
}

export async function deleteMedia(id: string): Promise<ActionResult> {
  const member = await assertMember();
  const supabase = await createClient();
  const { data: usage } = await supabase.rpc('media_usage', { p_media_id: id });
  const u = usage as unknown as MediaUsage | null;
  if (!u) return fail('File not found.');
  if (u.live || u.drafts.length || u.snapshots || u.emails) {
    return fail('This file is still in use, so it can’t be deleted. Remove it from the website versions and emails that use it first.');
  }
  const { data: asset } = await supabase.from('media_assets').select('storage_path, source, title').eq('id', id).single();
  if (!asset) return fail('File not found.');
  if (asset.source !== 'upload') return fail('Built-in website images can’t be deleted.');
  await supabase.from('media_assets').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (asset.storage_path) {
    const { error } = await createAdminClient().storage.from('media').remove([asset.storage_path]);
    if (error) console.error('[media] storage remove failed', error.message);
  }
  await logActivity(supabase, { type: 'media.deleted', summary: `Deleted "${asset.title}" from the media library`, actorId: member.id });
  revalidatePath('/admin/sites/media');
  return ok(undefined, 'Deleted');
}

/** Search for the picker used by the website editor and email editor. */
export async function searchMedia(query: string, page = 0): Promise<ActionResult<{ items: MediaItem[]; hasMore: boolean }>> {
  await assertMember();
  const supabase = await createClient();
  let q = supabase.from('media_assets').select('id, url, title, alt_text, mime_type, width, height, size_bytes, source, created_at').is('deleted_at', null).order('created_at', { ascending: false }).range(page * 40, page * 40 + 40);
  const term = query.trim().replace(/[%_,()]/g, ' ');
  if (term) q = q.or(`title.ilike.%${term}%,filename.ilike.%${term}%,alt_text.ilike.%${term}%`);
  const { data, error } = await q;
  if (error) return fail(friendlyDbError(error));
  const rows = data ?? [];
  return ok({
    items: rows.slice(0, 40).map((d) => ({ id: d.id, url: d.url, title: d.title, altText: d.alt_text, mimeType: d.mime_type, width: d.width, height: d.height, sizeBytes: d.size_bytes, source: d.source, createdAt: d.created_at })),
    hasMore: rows.length > 40,
  });
}
