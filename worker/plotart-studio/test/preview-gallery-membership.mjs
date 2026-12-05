// Previews only (not a proof): Manage galleries on an artist's record in Studio Admin (founder brief 29 Nov 2026).
// Fictional artists; local Worker.   node test/preview-gallery-membership.mjs DIR
import { start, token, FOUNDER } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.MINIFLARE_FROM || '/opt/npm-tools/package.json');
const { chromium } = require('playwright');
const OUT = process.argv[2];
const { mf, url, db } = await start({ port: 8987 });
await seedPublished(db, { id: 'a0x', slug: 'sample-artist', email: 's@example.test', name: 'Sample Artist (fictional)', works: 2, number: 1 });
await seedPublished(db, { id: 'a1x', slug: 'example-painter', email: 'e@example.test', name: 'Example Painter (fictional)', works: 2, number: 2 });
await seedPublished(db, { id: 'a2x', slug: 'landscape-painter', email: 'l@example.test', name: 'Landscape Painter (fictional)', works: 1 });
await db.prepare("INSERT INTO gallery_positions (position, artist_id, reserved, note, updated_at) VALUES (1,'a0x',0,NULL,'2026-11-20T10:00:00.000Z')").run();
const call = async (m, p, b) => (await mf.dispatchFetch(url + p, { method: m, headers: { 'X-Studio': '1', 'Content-Type': 'application/json', 'Cf-Access-Jwt-Assertion': token(FOUNDER) }, body: b ? JSON.stringify(b) : undefined })).json();
// Landscape Painter: invited to Spaces only, as at onboarding; Example Painter: Contemporary and Being
await db.prepare("INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, updated_at) VALUES ('a2x','spaces','founder_approved','founder_invitation','f','2026-11-29T09:00:00.000Z','f','2026-11-29T09:00:00.000Z','2026-11-29T09:00:00.000Z')").run();
await call('POST', '/api/admin/artists/a1x/galleries/being/add');
await mf.dispatchFetch(url + '/api/galleries/being/accept', { method: 'POST', headers: { 'X-Studio': '1', 'Cf-Access-Jwt-Assertion': token('e@example.test') } });
const b = await chromium.launch();
for (const [n, w, h] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(FOUNDER) } });
  const pg = await ctx.newPage(); pg.on('dialog', d => d.accept());
  await pg.goto(url + '/admin', { waitUntil: 'networkidle' }); await pg.waitForTimeout(800);
  await pg.addStyleTag({ content: 'header, .st-top, .st-tabs { position: static !important; }' });
  const card = pg.locator('section.st-card', { hasText: 'Artists' }).filter({ has: pg.locator('table') }).first();
  await card.screenshot({ path: `${OUT}/G1-artists-membership-line-${n}.png` });
  await pg.locator('[data-gm="a2x"]').click(); await pg.waitForTimeout(600);
  await pg.locator('#gm-a2x').screenshot({ path: `${OUT}/G2-landscape-painter-invited-to-spaces-${n}.png` });
  await pg.locator('[data-gm="a1x"]').click(); await pg.waitForTimeout(600);
  await pg.locator('#gm-a1x').screenshot({ path: `${OUT}/G3-example-painter-two-galleries-${n}.png` });
  if (n === 'desktop') {
    await pg.selectOption('#gm-a1x [data-gmfrom]', 'being'); await pg.selectOption('#gm-a1x [data-gmto]', 'spaces');
    await pg.locator('#gm-a1x [data-gmmove]').click(); await pg.waitForTimeout(700);
    await pg.locator('#gm-a1x').screenshot({ path: `${OUT}/G4-after-move-being-to-spaces-${n}.png` });
    await pg.locator('#gm-a0x').evaluate(e => e.hidden = false); await pg.locator('[data-gm="a0x"]').click(); await pg.locator('[data-gm="a0x"]').click(); await pg.waitForTimeout(600);
    await pg.locator('#gm-a0x [data-gmact="remove"][data-gmg="contemporary"]').click(); await pg.waitForTimeout(700);
    await pg.locator('#gm-a0x').screenshot({ path: `${OUT}/G5-remove-refused-position-holder-${n}.png` });
  }
  await ctx.close();
}
await b.close(); await mf.dispose();
console.log('previews written to', OUT);
