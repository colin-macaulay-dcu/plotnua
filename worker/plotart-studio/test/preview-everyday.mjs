// PREVIEW · PlotArt Studio · Everyday on the founder's Galleries screen, the artist's "Your galleries" card and the Everyday
// acceptance page (15 Dec 2026; revision 2: 0042 applied, identified Everyday acceptance).
// Local Miniflare only, clearly fictional artists. Writes screenshots to DIR.   node test/preview-everyday.mjs DIR
import { createRequire } from 'node:module';
import { start, token, FOUNDER } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';
import { readFileSync } from 'node:fs';
const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { chromium } = require('playwright');
const DIR = process.argv[2] || '/tmp';
const { mf, url, db } = await start({ port: 8871 });
const HERE = new URL('..', import.meta.url).pathname;
for (const f of ['0013_gallery_artist_agreement_text', '0030_artist_agreement_r2', '0042_artist_agreement_r3']) for (const st of statements(readFileSync(HERE + `migrations/${f}.sql`, 'utf8'))) await db.prepare(st).run();
const call = async (method, path, email, body) => (await mf.dispatchFetch(url + path, { method, headers: { 'X-Studio': '1', 'Content-Type': 'application/json', 'Cf-Access-Jwt-Assertion': token(email) }, body: body === undefined ? undefined : JSON.stringify(body) })).json();
for (const [id, name] of [['amara', 'Amara Sample (fictional)'], ['bram', 'Bram Example (fictional)']]) await seedPublished(db, { id: 'a' + id, slug: id + '-sample', email: `${id}@example.test`, name, works: 2 });
const b = await chromium.launch();
const page = async (email, w, h) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(email) } }); return ctx.newPage(); };
const go = async (pg, path) => { await pg.goto(url + path); await pg.waitForLoadState('networkidle'); await pg.waitForTimeout(400); };
let f = await page(FOUNDER, 1440, 1100);
await f.evaluate(() => sessionStorage.setItem('pa-gal', 'everyday')).catch(() => {});
await go(f, '/admin/galleries'); await f.evaluate(() => sessionStorage.setItem('pa-gal', 'everyday')); await go(f, '/admin/galleries');
await f.screenshot({ path: `${DIR}/studio-everyday-empty-desktop.png`, fullPage: true });
await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: 'abram' });   // an existing artist: invited, not placed
await go(f, '/admin/galleries');
await f.screenshot({ path: `${DIR}/studio-everyday-invited-desktop.png`, fullPage: true });
const a = await page('bram@example.test', 390, 844);
await go(a, '/#/');
const card = a.locator('#yg-card'); await card.scrollIntoViewIfNeeded().catch(() => {});
await card.screenshot({ path: `${DIR}/studio-artist-everyday-invitation-mobile.png` }).catch(async () => a.screenshot({ path: `${DIR}/studio-artist-everyday-invitation-mobile.png`, fullPage: true }));
// the Everyday acceptance page (Everyday Placement Consent PA-EVC-2026-12), mobile and desktop, before and after accepting
await go(a, '/#/everyday'); await a.waitForTimeout(600);
await a.screenshot({ path: `${DIR}/studio-artist-everyday-acceptance-mobile.png`, fullPage: true });
const d = await page('bram@example.test', 1280, 900);
await go(d, '/#/everyday'); await d.waitForTimeout(600);
await d.screenshot({ path: `${DIR}/studio-artist-everyday-acceptance-desktop.png`, fullPage: true });
await d.locator('#ev-agree').check(); await d.waitForTimeout(200);
await d.locator('.st-accept').screenshot({ path: `${DIR}/studio-artist-everyday-acceptance-ticked-desktop.png` });
await d.locator('#ev-accept').click(); await d.waitForTimeout(900);
await go(d, '/#/everyday'); await d.waitForTimeout(600);
await d.screenshot({ path: `${DIR}/studio-artist-everyday-accepted-desktop.png`, fullPage: true });
await go(f, '/admin/galleries');
await f.screenshot({ path: `${DIR}/studio-everyday-accepted-founder-desktop.png`, fullPage: true });
const rec = await db.prepare("SELECT doc_id, doc_sha256, pdf_sha256, statement, account_email, display_name, method, recorded_at FROM everyday_consents").all();
console.log('acceptance record:', JSON.stringify(rec.results));
console.log('membership:', JSON.stringify(await db.prepare("SELECT state FROM gallery_memberships WHERE artist_id='abram' AND gallery_id='everyday'").first()));
await b.close(); await mf.dispose();
console.log('written to', DIR);
