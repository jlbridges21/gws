/**
 * Creates the "Website 2.0 — modern redesign" DRAFT from the currently published website.
 * Never publishes. Safe to re-run: skips if the draft exists (use --replace to rebuild an
 * unpublished draft of the same name).
 *   npx tsx scripts/create-redesign-draft.ts [--replace]
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { CONTENT_SCHEMA_VERSION, parseContent } from '../src/content/schema';
import { validateForPublish } from '../src/content/registry';
import { buildRedesign, REDESIGN_DRAFT_NAME } from '../src/content/redesign/build';
import { seedContent } from '../src/content/seed';

function loadEnvFile(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

async function main() {
  loadEnvFile(resolve(process.cwd(), '.env.local'));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: live } = await db.rpc('get_live_site');
  const liveRow = live as { id?: string; content?: unknown } | null;
  const base = liveRow?.content ? parseContent(liveRow.content) : seedContent;
  const content = parseContent(JSON.parse(JSON.stringify(buildRedesign(base))));
  const errors = validateForPublish(content).filter((i) => i.severity === 'error');
  if (errors.length) { console.error('Redesign has publish errors:', errors); process.exit(1); }

  const { data: existing } = await db.from('website_versions').select('id, status, kind').eq('name', REDESIGN_DRAFT_NAME).eq('kind', 'draft').maybeSingle();
  if (existing && !process.argv.includes('--replace')) { console.log(`Draft already exists (${existing.id}); use --replace to rebuild it.`); return; }
  if (existing) {
    if (existing.status !== 'draft') throw new Error('The existing redesign draft has been published/archived; not replacing it.');
    const { error } = await db.from('website_versions').update({ content, schema_version: CONTENT_SCHEMA_VERSION, updated_at: new Date().toISOString() }).eq('id', existing.id);
    if (error) throw error;
    console.log(`Rebuilt draft ${existing.id}`);
    return;
  }
  const { data, error } = await db.from('website_versions').insert({ name: REDESIGN_DRAFT_NAME, kind: 'draft', status: 'draft', content, schema_version: CONTENT_SCHEMA_VERSION, source_version_id: liveRow?.id ?? null }).select('id').single();
  if (error) throw error;
  await db.rpc('log_activity', { p_type: 'website.draft_created', p_summary: `Created draft "${REDESIGN_DRAFT_NAME}" (not published)`, p_entity_type: 'website_version', p_entity_id: data.id });
  console.log(`Created draft ${data.id} — ${content.collections.posts.length} posts, theme ${content.theme}. Not published.`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
