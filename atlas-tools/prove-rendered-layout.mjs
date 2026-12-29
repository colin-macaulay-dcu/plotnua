// PROVE · rendered layout of the key public pages (visual regression safeguard, 1 Dec 2026).
//
// The PlotArt homepage regression of 30 Nov 2026 (two-gallery panels: artwork stretched out of proportion, unbalanced grid)
// passed every source-level check. This check renders the key public pages in a real browser at desktop, tablet and mobile
// widths and refuses a release when the page is visibly broken. It is deliberately about BREAKAGE, not taste: it never
// compares against a stored screenshot, so ordinary content changes (new artworks, new text) never trip it.
//
//   V1  no horizontal overflow: the page is never wider than the screen
//   V2  no photograph is stretched or squashed: a picture drawn with object-fit fill keeps its own proportions (±3%), and a
//       picture shown whole (object-fit contain) is never squeezed into a box more than 3× out of its proportions
//   V3  no broken photograph: every picture that loads has pixels
//   V4  nothing with content collapses: no photograph drawn smaller than 24px, no card or heading narrower than 24px or shorter than 8px
//   V5  nothing is pushed off the side of the screen (content right of the viewport)
//   V6  no script error on the page
//
//   node atlas-tools/prove-rendered-layout.mjs [ROOT] [--pages a,b] [--shots DIR]
// ROOT (default: the repository) is served as the site root, exactly as the files are published. Playwright is installed for
// the run only, as in the PlotArt site workflow (npm install --no-save playwright; npx playwright install chromium).
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = k => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const ROOT = path.resolve(args.find(a => !a.startsWith('--') && a !== opt('--pages') && a !== opt('--shots')) || path.join(here, '..'));
const SHOTS = opt('--shots');

// The key public pages: both homepages, the galleries, the collections, and one artist gallery and artwork page (the
// first published artist, so the check follows the content rather than a fixed name).
function firstArtist() {
  const dir = path.join(ROOT, 'plotart', 'artists');
  try {
    const { readdirSync } = createRequire(import.meta.url)('node:fs');
    for (const s of readdirSync(dir).sort()) {
      const g = path.join(dir, s, 'gallery.json');
      if (!existsSync(g)) continue;
      const w = JSON.parse(createRequire(import.meta.url)('node:fs').readFileSync(g, 'utf8')).works.find(x => existsSync(path.join(dir, s, x.slug + '.html')));
      if (w) return [`plotart/artists/${s}/index.html`, `plotart/artists/${s}/${w.slug}.html`];
    }
  } catch { /* no PlotArt galleries in this tree */ }
  return [];
}
const PAGES = (opt('--pages') ? opt('--pages').split(',') : ['index.html', 'plotart/index.html', 'plotart/gallery/index.html', 'plotart/artworks/index.html',
  'plotart/spaces/index.html', 'discoveries.html',
  'discovery-natural-swimming-garden.html',
  'discovery-natural-swimming-garden-plant-led.html',
  'discovery-natural-swimming-garden-hybrid.html',
  'discovery-natural-swimming-garden-compact.html',
  'discovery-natural-swimming-garden-before-you-dig.html',
  'discovery-underground-swimming-pool.html',
  'discovery-underground-swimming-pool-before-you-build.html',
  'discovery-the-home-you-build.html',
  'discovery-the-home-you-build-before-you-build.html',
  'discovery-hidden-cars.html',
  'discovery-hidden-cars-before-you-build.html',
  'discovery-natural-swimming-garden-examples.html',
  ...firstArtist()]).filter(p => existsSync(path.join(ROOT, p)));
const VIEWPORTS = [['desktop', 1440, 900], ['tablet', 820, 1180], ['mobile', 390, 844]];

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.xml': 'application/xml', '.txt': 'text/plain' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (p.endsWith('/')) f = path.join(f, 'index.html');
    else if (existsSync(f) && (await stat(f)).isDirectory()) f = path.join(f, 'index.html');
    else if (!path.extname(f) && existsSync(f + '.html')) f += '.html';
    const b = await readFile(f);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }).end(b);
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

let chromium;
const tryReq = [import.meta.url, path.join(here, 'package.json'), '/usr/lib/node_modules/', '/opt/npm-tools/node_modules/'];
for (const t of tryReq) { try { ({ chromium } = createRequire(t)('playwright')); break; } catch { /* next */ } }
if (!chromium) { console.log('RENDERED LAYOUT · FAILED — Playwright is not installed (npm install --no-save playwright; npx playwright install chromium)'); process.exit(1); }

const results = [];
const check = (name, ok, detail = '') => { results.push(!!ok); if (!ok) console.log(`  FAIL  ${name}${detail ? `  [${String(detail).slice(0, 500)}]` : ''}`); };
const browser = await chromium.launch();
if (SHOTS) await mkdir(SHOTS, { recursive: true });
console.log(`RENDERED LAYOUT · ${PAGES.length} pages × ${VIEWPORTS.length} widths`);
for (const [vname, w, h] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  // only the site itself is loaded: analytics, fonts and anything else from elsewhere are left out (and never contacted)
  await ctx.route('**/*', r => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  for (const p of PAGES) {
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(BASE + p, { waitUntil: 'load' });
    // bring every lazy picture in, then back to the top
    await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
    await pg.waitForLoadState('networkidle').catch(() => {});
    await pg.waitForTimeout(250);
    const m = await pg.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const vis = el => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 || r.height > 0; };
      const hidden = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return true; if (e.closest('[hidden],[aria-hidden="true"] dialog:not([open])')) return true; } return false; };
      const name = el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (el.getAttribute('src') ? ` ${el.getAttribute('src').split('/').pop()}` : ''));
      const out = { overflow: document.documentElement.scrollWidth - W, stretched: [], squeezed: [], broken: [], collapsed: [], offside: [] };
      for (const img of document.images) {
        if (hidden(img) || !vis(img)) continue;
        const r = img.getBoundingClientRect(), s = getComputedStyle(img);
        if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) out.broken.push(name(img));
        if (img.naturalWidth && img.naturalHeight && r.width >= 24 && r.height >= 24 && (s.objectFit === 'fill' || !s.objectFit)) {
          const cw = r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth);
          const ch = r.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) - parseFloat(s.borderTopWidth) - parseFloat(s.borderBottomWidth);
          const drawn = cw / ch, own = img.naturalWidth / img.naturalHeight;
          if (Math.abs(drawn / own - 1) > 0.03) out.stretched.push(`${name(img)} drawn ${cw.toFixed(0)}×${ch.toFixed(0)} (own ${img.naturalWidth}×${img.naturalHeight})`);
        }
        // a picture shown whole (object-fit contain) inside a box squeezed far out of its proportions is drawn as a sliver of
        // its space: the PlotArt homepage panels of 30 Nov 2026 drew a square painting 85px wide in an 85×440 box
        if (img.naturalWidth && img.naturalHeight && r.width >= 24 && r.height >= 24 && (s.objectFit === 'contain' || s.objectFit === 'scale-down')) {
          const k = (r.width / r.height) / (img.naturalWidth / img.naturalHeight);
          if (k > 3 || k < 1 / 3) out.squeezed.push(`${name(img)} box ${r.width.toFixed(0)}×${r.height.toFixed(0)} for a ${img.naturalWidth}×${img.naturalHeight} picture`);
        }
        // a photograph (not an icon) drawn too small to see: the layout around it has collapsed
        if (img.naturalWidth >= 200 && img.naturalHeight >= 200 && (r.width < 24 || r.height < 24)) out.collapsed.push(`${name(img)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
      }
      for (const el of document.querySelectorAll('main h1, main h2, main h3, main li, main article, main section, main a > img, main figure')) {
        if (hidden(el) || !vis(el) || !el.textContent.trim() && !el.querySelector('img')) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 && r.height <= 1) continue;   // visually hidden on purpose (screen-reader text)
        if (r.width < 24 || r.height < 8) out.collapsed.push(`${name(el)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
        if (r.left > W - 4 || r.right > W + 2) {
          // inside a deliberately scrolling row (overflow-x auto/scroll) is fine: the row scrolls, the page does not
          let scroller = false; for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { scroller = true; break; } }
          if (!scroller) out.offside.push(`${name(el)} right ${r.right.toFixed(0)} > ${W}`);
        }
      }
      for (const k of ['stretched', 'squeezed', 'broken', 'collapsed', 'offside']) out[k] = [...new Set(out[k])];
      return out;
    });
    const at = `${p} @ ${vname} ${w}px`;
    check(`V1 ${at}: not wider than the screen`, m.overflow <= 1, `${m.overflow}px too wide`);
    check(`V2 ${at}: no photograph stretched or squashed`, !m.stretched.length, m.stretched.slice(0, 4).join(' | '));
    check(`V2 ${at}: no picture squeezed into a box far out of its proportions`, !m.squeezed.length, m.squeezed.slice(0, 4).join(' | '));
    check(`V3 ${at}: no broken photograph`, !m.broken.length, m.broken.slice(0, 4).join(' | '));
    check(`V4 ${at}: nothing with content collapsed`, !m.collapsed.length, m.collapsed.slice(0, 4).join(' | '));
    check(`V5 ${at}: nothing pushed off the side`, !m.offside.length, m.offside.slice(0, 4).join(' | '));
    check(`V6 ${at}: no script error`, !errs.length, errs.slice(0, 2).join(' | '));
    if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, `${p.replace(/[\/.]/g, '_')}-${vname}.png`), fullPage: false });
    if (p === 'discovery-the-home-you-build.html') {
      const images = await pg.locator('.self-build .card img').evaluateAll(imgs =>
        Promise.all(imgs.map(img => img.decode().then(() => img.naturalWidth > 0).catch(() => false))));
      check(`DISC-040 ${at}: all eight gallery images decode`, images.length === 8 && images.every(Boolean));
      const compact = await pg.locator('.self-build .card figure').evaluateAll(figures =>
        figures.every(figure => figure.getBoundingClientRect().height <= 219));
      check(`DISC-040 ${at}: gallery crops stay compact`, compact);
      const slider = pg.locator('#hyHeroCompare input[type="range"]');
      for (const [value, image] of [['0', 'possible'], ['100', 'before']]) {
        await slider.press(value === '0' ? 'Home' : 'End');
        await pg.waitForFunction(value =>
          document.getElementById('hyHeroCompare').style.getPropertyValue('--pos') === value + '%', value);
        const photo = pg.locator(`#hyHeroCompare .pn-compare__${image} img`);
        check(`DISC-040 ${at}: slider reveals ${image}`,
          await photo.evaluate(img => img.decode().then(() => img.naturalWidth > 0).catch(() => false)));
      }
      await pg.getByRole('link', {name: /Before You Build/}).first().click();
      await pg.waitForURL('**/discovery-the-home-you-build-before-you-build.html');
      check(`DISC-040 ${at}: information opens its own page`,
        await pg.locator('#pn-main h1').textContent() === 'Before You Build' &&
        await pg.locator('#pn-main details').count() === 5);
    }
    if (p === 'discovery-hidden-cars.html') {
      const images = await pg.locator('.driveway-parking .card img').evaluateAll(imgs =>
        Promise.all(imgs.map(img => img.decode().then(() => img.naturalWidth > 0).catch(() => false))));
      check(`DISC-022 ${at}: all seven gallery images decode`, images.length === 7 && images.every(Boolean));
      const compact = await pg.locator('.driveway-parking .card figure').evaluateAll(figures =>
        figures.every(figure => figure.getBoundingClientRect().height <= 219));
      check(`DISC-022 ${at}: gallery crops stay compact`, compact);
      const slider = pg.locator('#hcHeroCompare input[type="range"]');
      for (const [value, image] of [['0', 'possible'], ['100', 'before']]) {
        await slider.press(value === '0' ? 'Home' : 'End');
        await pg.waitForFunction(value =>
          document.getElementById('hcHeroCompare').style.getPropertyValue('--pos') === value + '%', value);
        const photo = pg.locator(`#hcHeroCompare .pn-compare__${image} img`);
        check(`DISC-022 ${at}: slider reveals ${image}`,
          await photo.evaluate(img => img.decode().then(() => img.naturalWidth > 0).catch(() => false)));
      }
      await pg.getByRole('link', {name: /Before You Build/}).first().click();
      await pg.waitForURL('**/discovery-hidden-cars-before-you-build.html');
      check(`DISC-022 ${at}: information opens its own page`,
        await pg.locator('#pn-main h1').textContent() === 'Before You Build' &&
        await pg.locator('#pn-main details').count() === 5);
    }
    if (p === 'discovery-underground-swimming-pool.html') {
      const images = await pg.locator('[data-pool-project] img').evaluateAll(imgs =>
        Promise.all(imgs.map(img => img.decode().then(() => img.naturalWidth > 0).catch(() => false))));
      check(`DISC-015 ${at}: all 13 gallery images decode`, images.length === 13 && images.every(Boolean));
      const slider = pg.locator('#upHeroCompare input[type="range"]');
      const possible = await slider.evaluate(range => {
        range.value = '0';
        range.dispatchEvent(new Event('input'));
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
          const figure = range.closest('figure');
          const photo = figure.querySelector('.pn-compare__possible img');
          resolve(figure.style.getPropertyValue('--pos') === '0%' && photo.naturalWidth > 0);
        })));
      });
      check(`DISC-015 ${at}: slider reveals the renovated garden`, possible);
      await pg.locator('.up-revamp .actions a').last().click();
      await pg.waitForURL('**/discovery-underground-swimming-pool-before-you-build.html');
      check(`DISC-015 ${at}: information opens its own page`,
        await pg.locator('#pn-main h1').textContent() === 'Before you build' &&
        await pg.locator('[data-pool-project]').count() === 0);
    }
    await pg.close();
  }
  await ctx.close();
}
await browser.close(); server.close();
const pass = results.filter(Boolean).length;
console.log(`RENDERED LAYOUT · ${pass === results.length ? 'OK' : 'FAILED'} — ${results.length} checks, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
