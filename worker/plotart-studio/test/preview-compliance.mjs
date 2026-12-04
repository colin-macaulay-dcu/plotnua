// PREVIEW · AML Compliance Desk screenshots (synthetic cases only; local Miniflare; nothing leaves this machine).
//   node test/preview-compliance.mjs <out-dir>
import { createRequire } from 'node:module';
import { start, token, FOUNDER } from './local.mjs';
import * as AML from '../src/aml.js';

const OUT = process.argv[2] || '/tmp/aml-shots';
const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { chromium } = require('playwright');
const S = await start({ port: 8897 });
const env = { DB: S.db, ENVIRONMENT: 'local' };
const tx = (ref, cents, b, extra = {}) => ({ source: 'online_basket', source_ref: ref, artist_ids: ['a1'], artwork_cents: cents, delivery_cents: 0, buyer: b, ...extra });
await AML.gate(env, tx('b1', 980_000, { name: 'Aoife Example', email: 'aoife@example.test', eircode: 'D04 X1Y2', town: 'Dublin' }, { delivery_cents: 30_000 })).catch(() => {});
await AML.gate(env, tx('b2', 600_000, { name: 'Ciarán Sample', email: 'ciaran@example.test', eircode: 'H91 A2B3', town: 'Galway' })).catch(() => {});
await AML.gate(env, tx('b3', 550_000, { name: 'C. Sample', email: 'cs.other@example.test', eircode: 'H91 A2B3', town: 'Galway' }, { artist_ids: ['a2'] })).catch(() => {});
await AML.recordOfflineSale(env, FOUNDER, { artist_name: 'Example Artist', artwork_title: 'Harbour Light', route: 'enquiry', artwork_eur: '3200', delivery_eur: '120', buyer_name: 'Niamh Test', buyer_email: 'niamh@example.test' });
const linked = (await S.db.prepare("SELECT id FROM aml_cases WHERE trigger = 'linked'").first()).id;
await AML.addNote(env, FOUNDER, linked, { note: 'Emailed the buyer to begin verification (synthetic example).' });
await AML.updateCase(env, FOUNDER, linked, { status: 'cdd_in_progress', risk_rating: 'medium', cdd_status: 'requested' });
const br = await chromium.launch();
for (const [w, h, n] of [[1280, 1400, 'desktop'], [390, 1800, 'phone']]) {
  const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }), pg = await c.newPage();
  await pg.setExtraHTTPHeaders({ 'Cf-Access-Jwt-Assertion': token(FOUNDER) });
  await pg.goto(S.url + '/admin/compliance', { waitUntil: 'load' }); await pg.waitForSelector('#off', { timeout: 20000 });
  await pg.screenshot({ path: `${OUT}/compliance-desk-${n}.png`, fullPage: true });
  await pg.goto(S.url + `/admin/compliance#/case/${linked}`, { waitUntil: 'load' }); await pg.waitForSelector('#upd', { timeout: 20000 });
  await pg.screenshot({ path: `${OUT}/compliance-case-${n}.png`, fullPage: true });
  await c.close();
}
await br.close(); await S.mf.dispose();
console.log('screenshots written to', OUT);
