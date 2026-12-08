/**
 * Imports the original website (bundled seed content) as the first published version.
 *   npm run seed:site
 * Idempotent: the database function `seed_initial_site` does nothing if any website version exists.
 *
 *   npm run seed:site -- --refresh-local
 * LOCAL DEVELOPMENT ONLY: publishes the current bundled seed as a NEW snapshot (snapshots are immutable)
 * so changes to src/content/seed show up on the local site. Refused unless APP_ENV=development and the
 * Supabase URL points at localhost.
 * Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the environment or .env.local.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { CONTENT_SCHEMA_VERSION, parseContent } from '../src/content/schema';
import { validateForPublish } from '../src/content/registry';
import { seedContent } from '../src/content/seed';

function loadEnvFile(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

async function main() {
  loadEnvFile(resolve(process.cwd(), '.env.local'));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');

  // Round-trip through JSON to make sure exactly what is stored validates.
  const content = parseContent(JSON.parse(JSON.stringify(seedContent)));
  const errors = validateForPublish(content).filter((i) => i.severity === 'error');
  if (errors.length) {
    console.error('Seed content has publish errors:', errors);
    process.exit(1);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  if (process.argv.includes('--refresh-local')) {
    const host = new URL(url).hostname;
    if (process.env.APP_ENV !== 'development' || !['localhost', '127.0.0.1'].includes(host)) {
      throw new Error('--refresh-local is only allowed against a local development database.');
    }
    const { data: last } = await supabase.from('website_versions').select('version_number').eq('kind', 'snapshot').order('version_number', { ascending: false }).limit(1).maybeSingle();
    const next = (last?.version_number ?? 0) + 1;
    const { data: row, error: insErr } = await supabase
      .from('website_versions')
      .insert({ name: `Original website (refreshed from seed #${next})`, kind: 'snapshot', status: 'published', content, schema_version: CONTENT_SCHEMA_VERSION, version_number: next, published_at: new Date().toISOString() })
      .select('id')
      .single();
    if (insErr || !row) throw new Error(`Could not insert snapshot: ${insErr?.message}`);
    const { error: upErr } = await supabase.from('site_state').update({ active_version_id: row.id, updated_at: new Date().toISOString() }).eq('id', 1);
    if (upErr) throw new Error(`Could not activate snapshot: ${upErr.message}`);
    console.log(`Local site now serves the bundled seed (snapshot #${next}, id ${row.id}).`);
    return;
  }
  const { data: before } = await supabase.rpc('get_live_site');
  const { data, error } = await supabase.rpc('seed_initial_site', { p_content: content, p_schema_version: CONTENT_SCHEMA_VERSION });
  if (error) throw new Error(`seed_initial_site failed: ${error.message}`);
  if (before && typeof before === 'object' && 'id' in before) {
    console.log(`Website already has content — nothing changed (live version ${(before as { id: string }).id}).`);
  } else {
    console.log(`Imported the original website as version 1 (id ${data}).`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
