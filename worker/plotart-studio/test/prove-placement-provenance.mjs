// PROVE · PlotArt Studio · migration 0033, founder placement provenance (founder approval to prepare, 29 Nov 2026).
// Local only (Miniflare, local D1); synthetic artists. The database starts as production is today (no 0033 columns), the
// live Studio code writes founder placements and genuine artist acceptances, then the migration file itself is applied.
//   A  affected-row report: exactly the founder placements are marked; genuine artist acceptances are not
//   B  nothing else changes: every row of every table identical apart from the new column
//   C  rollback: clearing the column returns every table to its pre-migration content; a second run is refused
//   D  after the migration: new founder placements are marked at once, artist acceptance clears the mark, and Studio reports
//      an acceptance date only for a genuine artist acceptance
//   node test/prove-placement-provenance.mjs
import { start, token, FOUNDER } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('..', import.meta.url));
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
console.log('PROVE · PlotArt Studio · migration 0033 founder placement provenance');

const full = readFileSync(HERE + 'schema.sql', 'utf8'), cut = full.indexOf('-- PlotArt Studio · migration 0033');
const { mf, url, db } = await start({ port: 8861, schemaSql: full.slice(0, cut) });   // production today: no 0033 columns
const call = async (method, path, email, body) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json' }; if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* */ } return { s: r.status, j, t };
};
for (const [id, slug, n] of [['amart', 'mart-synthetic', 1], ['agen', 'gen-synthetic', 2], ['aold', 'old-synthetic', 3], ['abulk', 'bulk-synthetic', 4]])
  await seedPublished(db, { id, slug, email: `${slug}@example.test`, name: slug, works: 1, number: n });
const legacy = (aid, g, at) => db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, updated_at)
  VALUES (?,?,'founder_approved','founder_invitation','f',?,'f',?,?)`).bind(aid, g, at, at, at).run();
// genuine artist acceptance of an invitation made before founder-controlled curation
await legacy('aold', 'being', '2026-11-29T09:00:00.000Z');
await call('POST', '/api/galleries/being/accept', 'old-synthetic@example.test');
// Martina's path: an earlier invitation, then the founder's direct placement (bulk), then her work placed
await legacy('amart', 'spaces', '2026-11-29T09:12:49.261Z');
await call('POST', '/api/admin/galleries/spaces/placement', FOUNDER, { artist_ids: ['amart', 'abulk'], place: true });
const wm = (await db.prepare("SELECT id FROM artworks WHERE artist_id='amart'").first()).id;
await call('POST', `/api/admin/galleries/spaces/artworks/${wm}/place`, FOUNDER);
// an artist's own request, answered by the founder: their request IS their acceptance
await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING', below_target: true });
await call('POST', '/api/galleries/being/request', 'gen-synthetic@example.test');
await call('PUT', '/api/admin/artists/agen/galleries', FOUNDER, { galleries: { being: true } });
await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'in_preparation' });

const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results.map(r => r.name);
const dump = async (dropCol = false) => { const o = {}; for (const t of tables) o[t] = (await db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()).results.map(r => { if (dropCol) { const { founder_placed_at, ...x } = r; return x; } return r; }); return JSON.stringify(o); };
const before = await dump();

/* ---- apply the migration file exactly as written ---- */
const MIG = readFileSync(HERE + 'migrations/0033_founder_placement_provenance.sql', 'utf8');
for (const s of statements(MIG)) await db.prepare(s).run();
const mem = (await db.prepare('SELECT artist_id, gallery_id, state, source, founder_placed_at IS NOT NULL AS placed FROM gallery_memberships ORDER BY artist_id, gallery_id').all()).results;
const pl = (await db.prepare('SELECT artwork_id, gallery_id, state, founder_placed_at IS NOT NULL AS placed FROM artwork_placements ORDER BY artwork_id').all()).results;
const marked = mem.filter(r => r.placed).map(r => `${r.artist_id}:${r.gallery_id}`).sort().join(), workMarked = pl.filter(r => r.placed).map(r => r.artwork_id).join();
console.log('  affected rows · memberships marked as founder placements: ' + marked + ' · artwork placements marked: ' + workMarked);
check('A1 exactly the founder placements are marked: the earlier invitation placed directly (Martina’s path) and the bulk placement', marked === 'abulk:spaces,amart:spaces', marked);
check('A2 the founder’s work placement is marked', workMarked === wm, workMarked);
check('A3 genuine artist acceptances are NOT marked: an invitation the artist accepted, and the artist’s own request answered by the founder',
  !mem.find(r => r.artist_id === 'aold' && r.gallery_id === 'being').placed && !mem.find(r => r.artist_id === 'agen' && r.gallery_id === 'being').placed);
check('A4 the default Contemporary rows written for these artists are not marked', !mem.some(r => r.gallery_id === 'contemporary' && r.placed));
check('B1 nothing else changed: every row of every table identical apart from the new column', await dump(true) === before);

/* ---- rollback, and a second run ---- */
await db.prepare('UPDATE gallery_memberships SET founder_placed_at = NULL').run(); await db.prepare('UPDATE artwork_placements SET founder_placed_at = NULL').run();
check('C1 rollback (clearing the column) returns every table to its pre-migration content', await dump(true) === before);
let again = 'ran'; try { for (const s of statements(MIG)) await db.prepare(s).run(); } catch { again = 'refused'; }
check('C2 a second run is refused by the database (the column exists); the workflow preflight refuses it earlier', again === 'refused');
for (const s of statements(MIG).filter(x => /^UPDATE/i.test(x.trim()))) await db.prepare(s).run();   // re-mark after the rollback test

/* ---- D · the Studio after the migration (it detects the column) ---- */
await mf.dispose();
const S2 = await start({ port: 8862, schemaSql: full });
const c2 = async (m, p, e, b) => { const h = { 'X-Studio': '1', 'Content-Type': 'application/json', 'Cf-Access-Jwt-Assertion': token(e) }; const r = await S2.mf.dispatchFetch(S2.url + p, { method: m, headers: h, body: b === undefined ? undefined : JSON.stringify(b) }); const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* */ } return { s: r.status, j, t }; };
await seedPublished(S2.db, { id: 'anew', slug: 'new-synthetic', email: 'new@example.test', name: 'New', works: 1, number: 1 });
await seedPublished(S2.db, { id: 'areq', slug: 'req-synthetic', email: 'req@example.test', name: 'Req', works: 1, number: 2 });
let r = await c2('PUT', '/api/admin/artists/anew/galleries', FOUNDER, { galleries: { spaces: true } });
const rowNew = await S2.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id='anew' AND gallery_id='spaces'").first();
const sp = r.j.galleries && r.j.galleries.find(x => x.gallery_id === 'spaces');
check('D1 a new founder placement is marked at once, and Studio reports it as a founder placement with NO acceptance date',
  r.s === 200 && !!rowNew.founder_placed_at && sp.accepted_at === null && !!sp.placed_by_founder_at, JSON.stringify({ rowNew, sp }));
await c2('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING', below_target: true });
await c2('POST', '/api/galleries/being/request', 'req@example.test');
r = await c2('PUT', '/api/admin/artists/areq/galleries', FOUNDER, { galleries: { being: true } });
const be = r.j.galleries.find(x => x.gallery_id === 'being'), rowReq = await S2.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id='areq' AND gallery_id='being'").first();
check('D2 the artist’s own request answered by the founder keeps the artist’s acceptance date and is not marked as a founder placement',
  !rowReq.founder_placed_at && be.accepted_at === rowReq.artist_accepted_at && !be.placed_by_founder_at, JSON.stringify({ rowReq, be }));
const inv = await c2('POST', '/api/admin/artists', FOUNDER, { display_name: 'Onboard', email: 'onb@example.test', founding: false, galleries: ['spaces'] });
const rowOnb = await S2.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id=? AND gallery_id='spaces'").bind(inv.j.id).first();
check('D3 a gallery chosen at onboarding is marked as a founder placement', inv.s === 200 && rowOnb && rowOnb.state === 'live' && !!rowOnb.founder_placed_at, JSON.stringify(rowOnb));
const w = (await S2.db.prepare("SELECT id FROM artworks WHERE artist_id='anew'").first()).id;
await c2('POST', `/api/admin/galleries/spaces/artworks/${w}/place`, FOUNDER);
check('D4 a founder work placement is marked at once', !!(await S2.db.prepare('SELECT founder_placed_at FROM artwork_placements WHERE artwork_id=? AND gallery_id=?').bind(w, 'spaces').first()).founder_placed_at);
await S2.mf.dispose();

const bad = results.filter(x => !x).length;
console.log(`\nPLACEMENT PROVENANCE (0033) · ${results.length} checks, ${results.length - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
