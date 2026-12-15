// PREVIEW · PlotArt Studio · Everyday on the founder's Galleries screen and the artist's "Your galleries" card (15 Dec 2026).
// Local Miniflare only, clearly fictional artists. Writes screenshots to DIR.   node test/preview-everyday.mjs DIR
import { createRequire } from 'node:module';
import { start, token, FOUNDER } from './local.mjs';
import { seedPublished } from './seed.mjs';
const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { chromium } = require('playwright');
const DIR = process.argv[2] || '/tmp';
const { mf, url, db } = await start({ port: 8871 });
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
await b.close(); await mf.dispose();
console.log('written to', DIR);
