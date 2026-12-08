// Generates src/lib/cms/bundled-media.json listing the original website images in
// public/site-assets (with dimensions). Runs automatically before `next build`
// (package.json "prebuild"), because serverless functions can't read public/ at runtime.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('public/site-assets');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.mp4': 'video/mp4' };
const out = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'originals') walk(p); continue; }
    const ext = path.extname(e.name).toLowerCase();
    if (MIME[ext]) out.push(p);
  }
}
if (fs.existsSync(root)) walk(root);
const items = [];
for (const f of out.sort()) {
  const ext = path.extname(f).toLowerCase();
  let width = null, height = null;
  if (MIME[ext].startsWith('image/') && ext !== '.svg') {
    try { const m = await sharp(f).metadata(); width = m.width ?? null; height = m.height ?? null; } catch {}
  }
  const name = path.basename(f, ext).replace(/[-_]+/g, ' ');
  items.push({
    url: '/' + path.relative(path.resolve('public'), f).split(path.sep).join('/'),
    filename: path.basename(f), title: name.charAt(0).toUpperCase() + name.slice(1), mime: MIME[ext], size: fs.statSync(f).size, width, height,
  });
}
fs.writeFileSync('src/lib/cms/bundled-media.json', JSON.stringify(items, null, 0) + '\n');
console.log(`bundled-media.json: ${items.length} files`);
