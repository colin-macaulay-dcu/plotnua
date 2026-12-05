// PROVE · PlotArt Studio · business rental, standing per-work permission and one-tap placement answers (Option A,
// founder approval 29 Nov 2026; migration 0034). Local only; synthetic artists and a synthetic business.
//   node test/prove-rental-permission.mjs
import { start, token, FOUNDER } from './local.mjs';
import { seedPublished, artistRows } from './seed.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.env.MINIFLARE_FROM || '/opt/npm-tools/package.json')('playwright');

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
console.log('PROVE · PlotArt Studio · business rental permission (0034)');
const { mf, url, db } = await start({ port: 8871, env: { TEST_ARTIST_IDS: 'atest' } });
const call = async (method, path, email, body) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json' }; if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* */ } return { s: r.status, j, t };
};
const AE = 'ann@example.test', BE = 'bob@example.test';
await seedPublished(db, { id: 'aann', slug: 'ann-test', email: AE, name: 'Ann Test', works: 3, number: 1 });
await seedPublished(db, { id: 'abob', slug: 'bob-test', email: BE, name: 'Bob Test', works: 1, number: 2 });
await db.prepare("UPDATE artworks SET availability = 'sold' WHERE id = 'waann3'").run();   // a sold work is never offered
await db.prepare(`INSERT INTO artists (id, email, display_name, slug, founding, account_status, created_at, updated_at) VALUES ('atest','t@example.test','Test','test-artist',1,'active','2026-11-26T09:10:00.000Z','2026-11-26T09:10:00.000Z')`).run();
const ann0 = JSON.stringify(await artistRows(db, 'aann')), bob0 = JSON.stringify(await artistRows(db, 'abob'));
const mail0 = (await db.prepare('SELECT COUNT(*) n FROM mail_capture').first()).n;

/* ---- the artist: one standing permission ---- */
let r = await call('GET', '/api/rental', AE);
check('R1 the artist sees only their own published, available, priced works, with their monthly 3% already calculated (€600 → €18.00)',
  r.s === 200 && r.j.works.map(w => w.id).join() === 'waann1,waann2' && r.j.works.every(w => w.artist_monthly_cents === 1800 && !w.approved) && r.j.terms === 'PA-BHR-2026-11 v1.1', r.t.slice(0, 300));
r = await call('PUT', '/api/rental', AE, { approve: ['waann1', 'waann2'] });
check('R2 "Approve all" is one save: both works approved, recorded once with the terms version', r.s === 200 && r.j.works.every(w => w.approved)
  && (await db.prepare("SELECT COUNT(*) n FROM rental_permissions WHERE artist_id='aann' AND status='approved' AND terms_version='PA-BHR-2026-11 v1.1'").first()).n === 2);
r = await call('PUT', '/api/rental', AE, { withdraw: ['waann2'] });
check('R3 withdrawing a work stops future offers of it', r.s === 200 && !r.j.works.find(w => w.id === 'waann2').approved && r.j.works.find(w => w.id === 'waann1').approved);
check('R4 refused: another artist’s work, a sold work, and the internal test account', (await call('PUT', '/api/rental', AE, { approve: ['wabob1'] })).s === 400
  && (await call('PUT', '/api/rental', AE, { approve: ['waann3'] })).s === 400 && (await call('PUT', '/api/rental', 't@example.test', { approve: [] })).s >= 400);
check('R5 only artists use this route; the founder uses Commercial Studio', (await call('GET', '/api/rental', FOUNDER)).s === 403);

/* ---- the founder: Commercial Studio brings it together ---- */
const cat = (await call('GET', '/api/admin/commercial/catalogue', FOUNDER)).j.works;
const c1 = cat.find(w => w.id === 'waann1'), c2 = cat.find(w => w.id === 'waann2'), cb = cat.find(w => w.id === 'wabob1');
check('F1 the catalogue marks rental-approved works and carries the 4% / 3% / 1% amounts (€24 / €18 / €6 a month)',
  c1.rental_approved && !c2.rental_approved && !cb.rental_approved && c1.monthly_cents === 2400 && c1.artist_monthly_cents === 1800 && c1.plotart_monthly_cents === 600, JSON.stringify(c1));
const lead = await call('POST', '/api/admin/commercial/leads', FOUNDER, { business: 'Synthetic Hotel', contact_name: 'Pat Example', contact_email: 'pat@example.test', location: 'Kildare', interest: 'rental', source: 'outreach_reply' });
const L = lead.j.lead.id;
r = await call('POST', `/api/admin/commercial/leads/${L}/selections`, FOUNDER, { artwork_id: 'waann1', arrangement: 'rental' });
const S = r.j.selections.find(s => s.artwork_id === 'waann1');
check('F2 a selection is priced automatically from the work (no retyping)', r.s === 200 && S.monthly_cents === 2400 && S.artist_monthly_cents === 1800 && S.plotart_monthly_cents === 600);
await call('PATCH', `/api/admin/commercial/selections/${S.id}`, FOUNDER, { status: 'artist_asked' });

/* ---- the artist: one tap per placement, in a real browser ---- */
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(AE) } });
const pg = await ctx.newPage(); await pg.goto(url + '/?r=1#/', { waitUntil: 'networkidle' }); await pg.waitForTimeout(600);
const card = (await pg.locator('#rn-card').innerText()).replace(/\s+/g, ' ');
check('A1 the artist’s Studio shows the request with its essentials: work, business, place, six months, their monthly amount', /Work 1 · Synthetic Hotel, Kildare/.test(card) && /Six months · €18\.00 a month to you/.test(card), card.slice(0, 400));
await pg.locator('#rn-card [data-rq="approve"]').click(); await pg.waitForTimeout(700);
const s1 = await db.prepare('SELECT status, artist_decision_evidence FROM commercial_selections WHERE id = ?').bind(S.id).first();
check('A2 one tap approves the placement, recorded as the artist’s own Studio decision', s1.status === 'artist_approved' && /Artist in PlotArt Studio/.test(s1.artist_decision_evidence), JSON.stringify(s1));
const ev = (await db.prepare("SELECT kind, actor FROM commercial_events WHERE lead_id = ? AND kind = 'artist_approval'").bind(L).all()).results;
check('A3 the lead’s timeline shows the artist’s approval', ev.some(e => e.actor === AE));
check('A4 answering again is refused', (await call('POST', `/api/rental/requests/${S.id}/decline`, AE)).s === 409);
check('A5 another artist cannot answer it', (await call('POST', `/api/rental/requests/${S.id}/approve`, BE)).s === 404);
await ctx.close(); await b.close();

/* ---- nothing else changes; nobody is emailed ---- */
const annRows = await artistRows(db, 'aann');
check('P1 the artists’ own records are unchanged: account, agreements, Founding status, works, prices, images, versions, publication',
  JSON.stringify(annRows) === ann0 && JSON.stringify(await artistRows(db, 'abob')) === bob0);
check('P2 no email was sent', (await db.prepare('SELECT COUNT(*) n FROM mail_capture').first()).n === mail0);
check('P3 every decision is in the audit log', (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action IN ('rental_permission','rental_placement_approve') AND role = 'artist'").first()).n === 3);

await mf.dispose();
const bad = results.filter(x => !x).length;
console.log(`\nBUSINESS RENTAL PERMISSION · ${results.length} checks, ${results.length - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
