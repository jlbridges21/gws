// Archive the existing Garrett Webb Solutions website.
// Usage: node crawl.mjs <outDir>
// Read-only: never submits forms.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const ORIGIN = 'https://garrettwebbsolutions.com';
const OUT = path.resolve(process.argv[2] ?? '../../website-reference');
const VIEWPORTS = { desktop: 1440, tablet: 768, mobile: 390 };
const SEED = [
  '/', '/commercial-services', '/contact-us', '/about-us', '/residential', '/gallery', '/articles',
  '/post/commercial-pressure-washing-schedule', '/post/storefront-cleaning-mistakes',
  '/post/commercial-concrete-cleaning-liability', '/post/tupelo-commercial-pressure-washing',
  '/post/hire-pressure-washing-company', '/post/dirty-exteriors-and-google-review',
  '/blog', '/blog/category/commercial', '/blog/author/67ed3e687cf6cc5057ac01f2',
  '/privacy-policy', '/terms-and-conditions', '/terms', '/privacy', '/free-quote', '/services',
];

const slug = (p) => (p === '/' ? 'home' : p.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '_'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ensure(d) { await fs.mkdir(d, { recursive: true }); }

const assets = new Map(); // url -> {url,type,status,bytes,file,pages:Set}
const pages = [];
const queue = [...SEED];
const seen = new Set();

function classify(url, ct = '') {
  const u = url.toLowerCase().split('?')[0];
  if (/\.(woff2?|ttf|otf|eot)$/.test(u) || ct.includes('font')) return 'fonts';
  if (/\.(mp4|webm|mov)$/.test(u) || ct.startsWith('video')) return 'videos';
  if (/\.svg$/.test(u) || ct.includes('svg')) return 'icons';
  if (/favicon|\.ico$/.test(u)) return 'icons';
  if (/logo/i.test(u)) return 'logos';
  if (/\.(png|jpe?g|gif|webp|avif)$/.test(u) || ct.startsWith('image')) return 'images';
  if (/\.css$/.test(u) || ct.includes('css')) return 'styles';
  if (/\.js$/.test(u) || ct.includes('javascript')) return 'scripts';
  return null;
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    const step = 400;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await sleep(800);
}

async function run() {
  for (const d of ['pages', 'rendered-html', 'assets/images', 'assets/videos', 'assets/fonts', 'assets/icons', 'assets/logos', 'styles', 'scripts', 'screenshots/desktop', 'screenshots/tablet', 'screenshots/mobile', 'screenshots/states', 'content'])
    await ensure(path.join(OUT, d));

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh) GWS-archiver/1.0 (site owner archive)' });
  // Block form submissions & analytics beacons to avoid triggering notifications.
  await ctx.route('**/*', async (route) => {
    const req = route.request();
    if (req.method() !== 'GET' && req.method() !== 'HEAD') return route.abort();
    return route.continue();
  });

  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    seen.add(p);
    const page = await ctx.newPage();
    const pageAssets = new Set();
    page.on('response', async (res) => {
      const url = res.url();
      const ct = res.headers()['content-type'] || '';
      const type = classify(url, ct);
      if (!type) return;
      if (/googletagmanager|google-analytics|facebook|doubleclick|hotjar/.test(url)) return;
      pageAssets.add(url);
      if (assets.has(url)) { assets.get(url).pages.add(p); return; }
      const rec = { url, type, status: res.status(), contentType: ct, pages: new Set([p]) };
      assets.set(url, rec);
      try {
        const body = await res.body();
        const h = crypto.createHash('sha1').update(url).digest('hex').slice(0, 10);
        const base = decodeURIComponent(url.split('?')[0].split('/').pop() || 'file').replace(/[^a-z0-9._-]/gi, '_').slice(-80);
        const dir = ['styles', 'scripts'].includes(type) ? type : `assets/${type}`;
        const file = `${dir}/${h}_${base}`;
        await fs.writeFile(path.join(OUT, file), body);
        rec.file = file; rec.bytes = body.length;
      } catch (e) { rec.error = String(e.message || e); }
    });
    let status = 0;
    try {
      const resp = await page.goto(ORIGIN + p, { waitUntil: 'networkidle', timeout: 60000 });
      status = resp?.status() ?? 0;
      const finalUrl = page.url();
      await autoScroll(page);
      const html = await page.content();
      const name = slug(p);
      await fs.writeFile(path.join(OUT, 'rendered-html', `${name}.html`), html);
      const info = await page.evaluate(() => {
        const meta = (sel) => document.querySelector(sel)?.getAttribute('content') ?? null;
        const links = [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.getAttribute('href'), text: a.innerText.trim().slice(0, 120) }));
        const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => ({ tag: h.tagName, text: h.innerText.trim() }));
        const imgs = [...document.querySelectorAll('img')].map((i) => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight }));
        const bgs = [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).backgroundImage).filter((b) => b && b !== 'none' && b.includes('url('));
        const forms = [...document.querySelectorAll('form')].map((f) => ({
          action: f.getAttribute('action'),
          fields: [...f.querySelectorAll('input,textarea,select')].map((i) => ({ tag: i.tagName, type: i.type, name: i.name, id: i.id, placeholder: i.placeholder, required: i.required, label: i.labels?.[0]?.innerText ?? null, options: i.tagName === 'SELECT' ? [...i.options].map((o) => o.text) : undefined })),
          buttons: [...f.querySelectorAll('button')].map((b) => b.innerText.trim()),
        }));
        const iframes = [...document.querySelectorAll('iframe')].map((f) => f.src);
        const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
        const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.src);
        const fontsUsed = [...new Set([...document.querySelectorAll('body *')].slice(0, 3000).map((el) => getComputedStyle(el).fontFamily))];
        const colors = {};
        for (const el of [...document.querySelectorAll('body *')].slice(0, 4000)) {
          const cs = getComputedStyle(el);
          for (const c of [cs.color, cs.backgroundColor]) if (c && c !== 'rgba(0, 0, 0, 0)') colors[c] = (colors[c] || 0) + 1;
        }
        const text = document.body.innerText;
        return {
          title: document.title,
          description: meta('meta[name="description"]'),
          canonical: document.querySelector('link[rel="canonical"]')?.href ?? null,
          robots: meta('meta[name="robots"]'),
          og: Object.fromEntries([...document.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]')].map((m) => [m.getAttribute('property') || m.getAttribute('name'), m.content])),
          verification: [...document.querySelectorAll('meta[name*="verification"]')].map((m) => ({ name: m.name, content: m.content })),
          favicon: [...document.querySelectorAll('link[rel*="icon"]')].map((l) => l.href),
          links, headings, imgs, bgs: [...new Set(bgs)], forms, iframes, ld, scripts, fontsUsed, colors, text,
          height: document.body.scrollHeight,
        };
      });
      await fs.writeFile(path.join(OUT, 'content', `${name}.json`), JSON.stringify(info, null, 2));
      await fs.writeFile(path.join(OUT, 'content', `${name}.txt`), info.text);
      // Discover internal links
      for (const l of info.links) {
        try {
          const u = new URL(l.href, ORIGIN);
          if (u.hostname.replace(/^www\./, '') !== 'garrettwebbsolutions.com') continue;
          if (/^(mailto|tel):/.test(l.href)) continue;
          const np = u.pathname.replace(/\/$/, '') || '/';
          if (!seen.has(np) && !queue.includes(np)) queue.push(np);
        } catch {}
      }
      // Background image URLs: fetch them too
      for (const b of info.bgs) for (const m of b.matchAll(/url\("?([^")]+)"?\)/g)) {
        const u = new URL(m[1], ORIGIN).href;
        if (!assets.has(u)) {
          try {
            const r = await ctx.request.get(u);
            const body = await r.body();
            const h = crypto.createHash('sha1').update(u).digest('hex').slice(0, 10);
            const base = u.split('?')[0].split('/').pop().replace(/[^a-z0-9._-]/gi, '_').slice(-80);
            const file = `assets/images/${h}_${base}`;
            await fs.writeFile(path.join(OUT, file), body);
            assets.set(u, { url: u, type: 'images', status: r.status(), file, bytes: body.length, pages: new Set([p]), via: 'css-background' });
          } catch (e) { assets.set(u, { url: u, type: 'images', error: String(e), pages: new Set([p]) }); }
        }
      }
      // Screenshots at each viewport
      for (const [vp, w] of Object.entries(VIEWPORTS)) {
        await page.setViewportSize({ width: w, height: 900 });
        await sleep(500);
        await autoScroll(page);
        await page.screenshot({ path: path.join(OUT, 'screenshots', vp, `${name}.png`), fullPage: true });
      }
      // Mobile nav open state
      await page.setViewportSize({ width: 390, height: 844 });
      await sleep(300);
      const burger = page.locator('.nav-menu-mobile, .hamburger, [class*="hamburger"], [class*="menu-toggle"], [aria-label*="menu" i]').first();
      if (p === '/' && (await burger.count())) {
        try { await burger.click({ timeout: 3000 }); await sleep(600); await page.screenshot({ path: path.join(OUT, 'screenshots/states/mobile-nav-open.png') }); } catch {}
      }
      pages.push({ path: p, finalUrl, status, title: info.title, description: info.description, canonical: info.canonical, height: info.height, forms: info.forms.length, assets: pageAssets.size });
      console.log('OK', status, p, '->', finalUrl);
    } catch (e) {
      pages.push({ path: p, status, error: String(e.message || e) });
      console.log('ERR', p, e.message);
    }
    await page.close();
    await sleep(500);
  }
  await browser.close();
  await fs.writeFile(path.join(OUT, 'sitemap.json'), JSON.stringify(pages, null, 2));
  await fs.writeFile(path.join(OUT, 'asset-inventory.json'), JSON.stringify([...assets.values()].map((a) => ({ ...a, pages: [...a.pages] })), null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
