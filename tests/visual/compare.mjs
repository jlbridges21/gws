/**
 * Visual comparison: recreated site (http://localhost:3000) vs. archived screenshots of the original.
 *
 *   node tests/visual/compare.mjs [--pages=home,about_us] [--viewports=desktop,mobile] [--base=http://localhost:3000]
 *
 * Writes website-reference/comparison/<viewport>/<page>.png (new screenshot),
 * website-reference/comparison/<viewport>/<page>.side.png (original | recreation, side by side, scaled)
 * and website-reference/comparison/summary.{json,md} (heights + per-band pixel difference).
 * Uses Playwright from tools/archive and Pillow from $PYTHON (a Python with Pillow; defaults to python3).
 */
import { chromium } from '../../tools/archive/node_modules/playwright/index.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REF = path.join(ROOT, 'website-reference');
const OUT = path.join(REF, 'comparison');
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const BASE = args.base ?? 'http://localhost:3000';
const PY = process.env.PYTHON ?? 'python3';

export const PAGES = {
  home: '/',
  about_us: '/about-us',
  residential: '/residential',
  commercial_services: '/commercial-services',
  gallery: '/gallery',
  contact_us: '/contact-us',
  service_area: '/service-area',
  articles: '/articles',
  blog: '/blog',
  blog_category_commercial: '/blog/category/commercial',
  blog_author_67ed3e687cf6cc5057ac01f2: '/blog/author/67ed3e687cf6cc5057ac01f2',
  blog_tag_roof_20cleaning: '/blog/tag/roof%20cleaning',
  blog_tag_commercial_20pressure_20washing_20schedule: '/blog/tag/commercial%20pressure%20washing%20schedule',
  pressure_washing_tupelo_ms: '/pressure-washing-tupelo-ms',
  pressure_washing_oxford_ms: '/pressure-washing-oxford-ms',
  pressure_washing_saltillo_ms: '/pressure-washing-saltillo-ms',
  pressure_washing_pontotoc_ms: '/pressure-washing-pontotoc-ms',
  pressure_washing_amory_ms: '/pressure-washing-amory-ms',
  pressure_washing_fulton_ms: '/pressure-washing-fulton-ms',
  pressure_washing_baldwyn_ms: '/pressure-washing-baldwyn-ms',
  pressure_washing_new_albany_ms: '/pressure-washing-new-albany-ms',
  post_commercial_pressure_washing_schedule: '/post/commercial-pressure-washing-schedule',
  post_storefront_cleaning_mistakes: '/post/storefront-cleaning-mistakes',
  post_commercial_concrete_cleaning_liability: '/post/commercial-concrete-cleaning-liability',
  post_tupelo_commercial_pressure_washing: '/post/tupelo-commercial-pressure-washing',
  post_hire_pressure_washing_company: '/post/hire-pressure-washing-company',
  post_dirty_exteriors_and_google_review: '/post/dirty-exteriors-and-google-review',
};
const VIEWPORTS = { desktop: 1440, tablet: 768, mobile: 390 };

const pageNames = args.pages ? args.pages.split(',') : Object.keys(PAGES);
const vps = args.viewports ? args.viewports.split(',') : Object.keys(VIEWPORTS);

const browser = await chromium.launch();
const results = [];
for (const vp of vps) {
  const width = VIEWPORTS[vp];
  fs.mkdirSync(path.join(OUT, vp), { recursive: true });
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const name of pageNames) {
    const url = BASE + PAGES[name];
    const file = path.join(OUT, vp, `${name}.png`);
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 90000 });
      await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
      // Trigger lazy images, then return to top.
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState('load');
      await page.waitForTimeout(1200);
      await page.screenshot({ path: file, fullPage: true });
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      results.push({ page: name, viewport: vp, url, height, screenshot: path.relative(ROOT, file) });
      process.stdout.write(`✓ ${vp} ${name} (${height}px)\n`);
    } catch (e) {
      results.push({ page: name, viewport: vp, url, error: String(e) });
      process.stdout.write(`✗ ${vp} ${name}: ${e}\n`);
    }
  }
  await ctx.close();
}
await browser.close();

// Diff with Pillow: side-by-side images and per-band difference scores.
const py = `
import json,sys,os
from PIL import Image, ImageChops, ImageStat
res=json.loads(sys.stdin.read()); REF=sys.argv[1]; ROOT=sys.argv[2]
for r in res:
    if 'error' in r: continue
    orig=os.path.join(REF,'screenshots',r['viewport'],r['page']+'.png')
    new=os.path.join(ROOT,r['screenshot'])
    if not os.path.exists(orig): r['note']='no original screenshot'; continue
    a=Image.open(orig).convert('RGB'); b=Image.open(new).convert('RGB')
    r['originalHeight']=a.height; r['heightDelta']=b.height-a.height
    w=min(a.width,b.width)
    a=a.crop((0,0,w,a.height)); b=b.crop((0,0,w,b.height))
    H=max(a.height,b.height)
    side=Image.new('RGB',(w*2+20,H),'white'); side.paste(a,(0,0)); side.paste(b,(w+20,0))
    scale=min(1.0, 900/(w*2+20))
    side=side.resize((int(side.width*scale),int(side.height*scale)))
    side.save(new.replace('.png','.side.png'))
    # difference over the common height, in 3 bands (top/middle/bottom)
    h=min(a.height,b.height); bands=[]
    for i in range(3):
        box=(0,int(h*i/3),w,int(h*(i+1)/3))
        d=ImageChops.difference(a.crop(box),b.crop(box)).convert('L')
        bands.append(round(ImageStat.Stat(d).mean[0]/255*100,2))
    r['diffPercentByBand']=bands
print(json.dumps(res))
`;
const out = execFileSync(PY, ['-c', py, REF, ROOT], { input: JSON.stringify(results), maxBuffer: 1 << 26 }).toString();
const final = JSON.parse(out);
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(final, null, 2));
const md = ['| page | viewport | original h | new h | Δh | mean diff % (top/mid/bottom) |', '|---|---|---|---|---|---|'];
for (const r of final) md.push(`| ${r.page} | ${r.viewport} | ${r.originalHeight ?? '–'} | ${r.height ?? '–'} | ${r.heightDelta ?? r.error ?? ''} | ${(r.diffPercentByBand ?? []).join(' / ')} |`);
fs.writeFileSync(path.join(OUT, 'summary.md'), md.join('\n') + '\n');
console.log(md.join('\n'));
