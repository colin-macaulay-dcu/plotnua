// Regression proof · Galleries tabs count only membership requests the founder can act on.
// Reproduces the production symptom from 14 Dec 2026: a stale artwork invitation existed for an artist who was no longer
// a member, so Spaces said "1 waiting" even though no waiting item appeared anywhere on the page.
import { createRequire } from 'node:module';
import { start, token, FOUNDER } from './local.mjs';
import { seedPublished } from './seed.mjs';

const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { chromium } = require('playwright');
const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  [${String(detail).slice(0, 400)}]` : ''}`);
};
console.log('PROVE · Galleries waiting badge matches visible founder actions');

const { mf, url, db } = await start({ port: 8897 });
await seedPublished(db, { id: 'astale', slug: 'stale-example', email: 'stale@example.test', name: 'Stale Example (fictional)', works: 1 });
await seedPublished(db, { id: 'arequest', slug: 'request-example', email: 'request@example.test', name: 'Request Example (fictional)', works: 1 });
const at = '2026-11-29T19:38:00.000Z';
await db.prepare(`INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, artist_accepted_at, updated_at)
  VALUES ('wastale1','astale','spaces','artist_accepted','astale',?,?,?)`).bind(at, at, at).run();

const browser = await chromium.launch();
const context = await browser.newContext({ extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(FOUNDER) } });
const page = await context.newPage();
await page.goto(url + '/admin/galleries');
await page.waitForLoadState('networkidle');
let spaces = (await page.textContent('.st-gm-tabs button[data-g="spaces"]')).replace(/\s+/g, ' ').trim();
check('a stale artwork invitation with no visible action is not counted', /^Spaces\s*In preparation$/.test(spaces), spaces);
check('the page has no Asked to join task', !/Asked to join/.test(await page.textContent('#app')), await page.textContent('#app'));

await db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, updated_at)
  VALUES ('arequest','spaces','proposed','artist_request','arequest',?,?)`).bind(at, at).run();
await page.reload();
await page.waitForLoadState('networkidle');
spaces = (await page.textContent('.st-gm-tabs button[data-g="spaces"]')).replace(/\s+/g, ' ').trim();
check('a real membership request is counted as waiting', /^Spaces\s*In preparation · 1 waiting$/.test(spaces), spaces);
check('the counted request is visible and actionable below', /Asked to join \(1\)/.test(await page.textContent('#app'))
  && await page.locator('[data-m="approve"][data-a="arequest"]').count() === 1, await page.textContent('#app'));

await context.close();
await browser.close();
await mf.dispose();
const failed = results.filter(x => !x).length;
console.log(`\nGALLERIES WAITING BADGE · ${results.length} checks, ${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
