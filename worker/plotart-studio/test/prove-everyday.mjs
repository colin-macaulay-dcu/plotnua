// PROVE · PlotArt Studio · Everyday, the fourth permanent gallery (development 15 Dec 2026; migrations 0041 and 0042).
// Synthetic artists only; the Worker runs locally (Miniflare/workerd) with a local D1. Nothing here touches Cloudflare.
//   node test/prove-everyday.mjs
// Covers: always open (never in preparation), zero / one / several artists, no false Review Desk or Curate tasks when empty,
// the agreement rule (artists on earlier terms are invited, never placed; R3 artists are placed at once), moves, bulk,
// ordering and exclusion, the three existing galleries unchanged, and the Studio before migration 0041.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';
import { snapshot } from '../src/lib.js';
import * as AG from '../src/agreement.js';
import * as G from '../src/galleries.js';

const HERE = new URL('..', import.meta.url).pathname;
const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };
const mkcall = (mf, url) => async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers };
  if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* html */ }
  return { s: r.status, j, t };
};
const runSql = async (db, file) => { for (const st of statements(readFileSync(HERE + file, 'utf8'))) await db.prepare(st).run(); };
console.log('PROVE · PlotArt Studio · Everyday (the fourth permanent gallery)');
check('E0 the Studio and the agreement code name the same agreement for Everyday', G.EVERYDAY_AGREEMENT === AG.GAA_R3 && AG.GALLERY_R3.join() === 'PA-GAA-2026-12-R3,PA-GPIL-2026-11-R2');

/* ---- P · the Studio that knows Everyday, on the production database BEFORE migration 0041 ---- */
{
  const base = execFileSync('git', ['-C', HERE, 'show', `${process.env.BASE_REF || 'origin/main'}:worker/plotart-studio/schema.sql`], { encoding: 'utf8' });
  const S = await start({ port: 8861, schemaSql: base });
  const call = mkcall(S.mf, S.url);
  await seedPublished(S.db, { id: 'apia', slug: 'pia-test', email: 'pia@example.test', name: 'Pia Test', works: 2 });
  const v = await call('GET', '/api/admin/galleries', FOUNDER), ov = await call('GET', '/api/admin/overview', FOUNDER);
  check('P1 before 0041 the founder view says Everyday is not installed; the other three galleries work as before',
    v.s === 200 && v.j.installed === true && v.j.everyday_installed === false && ov.j.everyday_installed === false && v.j.galleries.length === 4, JSON.stringify([v.s, v.j.everyday_installed, ov.j.everyday_installed]));
  const add = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: 'apia' });
  const put = await call('PUT', '/api/admin/artists/apia/galleries', FOUNDER, { galleries: { everyday: true } });
  const inv = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Quin Test', email: 'quin@example.test', founding: false, galleries: ['contemporary', 'everyday'] });
  const sp = await call('PUT', '/api/admin/artists/apia/galleries', FOUNDER, { galleries: { spaces: true } });
  check('P2 every Everyday write is refused cleanly (503, nothing half-written), while Spaces placement still works',
    add.s === 503 && put.s === 503 && inv.s === 503 && sp.s === 200 && (await S.db.prepare("SELECT COUNT(*) n FROM artists WHERE email = 'quin@example.test'").first()).n === 0, JSON.stringify([add.s, put.s, inv.s, sp.s]));
  const art = await call('GET', '/api/galleries', 'pia@example.test');
  check('P3 the artist is not offered Everyday before its records exist', art.s === 200 && !('everyday' in art.j.status), JSON.stringify(art.j.status));
  const pipe = await call('GET', '/api/pipeline/galleries', null, undefined, PIPE);
  check('P4 the pipeline reports Everyday open and empty (the public page shows its growing-gallery message)',
    pipe.j.galleries.find(x => x.gallery === 'everyday').status === 'open' && pipe.j.galleries.find(x => x.gallery === 'everyday').artists.length === 0);
  await S.mf.dispose();
}

/* ---- the Studio after migrations 0041 (schema.sql) and 0042 ---- */
const S = await start({ port: 8862 });
const call = mkcall(S.mf, S.url), db = S.db;
await runSql(db, 'migrations/0013_gallery_artist_agreement_text.sql');   // the original Gallery Artist Agreement text, as in production
await runSql(db, 'migrations/0030_artist_agreement_r2.sql');
const pipeline = async () => (await call('GET', '/api/pipeline/galleries', null, undefined, PIPE)).j;
const curation = async () => (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j;
const ev = async () => (await pipeline()).galleries.find(x => x.gallery === 'everyday');
const state = async (id, g) => ((await db.prepare('SELECT state FROM gallery_memberships WHERE artist_id = ? AND gallery_id = ?').bind(id, g).first()) || {}).state || 'none';
const audits = async id => (await db.prepare('SELECT action, detail FROM audit WHERE artist_id = ? ORDER BY rowid').bind(id).all()).results;
const three = async () => { const p = await pipeline(), c = await curation();
  return JSON.stringify(['contemporary', 'spaces', 'being'].map(g => [p.galleries.find(x => x.gallery === g), c.galleries.find(x => x.gallery === g)])); };
async function publishInvited(id, slug) {   // an invited artist completes their gallery and is published (synthetic)
  const t = '2026-12-10T10:00:00.000Z';
  await db.prepare("UPDATE artists SET slug=?, account_status='active', licence_version='PA-GPIL-2026-11-R2', licence_accepted_at=?, first_published_at=? WHERE id=?").bind(slug, t, t, id).run();
  for (const i of [1, 2]) {
    await db.prepare(`INSERT INTO artworks (id, artist_id, slug, title, year, medium, h_cm, w_cm, price_eur, availability, description, ord, ai_involvement, archived, created_at, updated_at)
      VALUES (?,?,?,?,2026,'Oil on board',30,40,450,'available','A synthetic test work.',?,'none',0,?,?)`).bind(`w${id}${i}`, id, `still-life-${i}`, `Still life ${i}`, i, t, t).run();
    await db.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, preview_key, sha256, bytes, width, height, format, alt, photographer, checks, ord, created_at)
      VALUES (?,?,?,'main','o/k','p/k','00',1000,2400,1800,'jpeg','A test painting','self','{"blocks":[],"warns":[]}',0,?)`).bind(`i${id}${i}`, id, `w${id}${i}`, t).run();
  }
  const a = await db.prepare('SELECT * FROM artists WHERE id=?').bind(id).first(), w = (await db.prepare('SELECT * FROM artworks WHERE artist_id=?').bind(id).all()).results;
  const im = (await db.prepare('SELECT * FROM images WHERE artist_id=?').bind(id).all()).results;
  await db.prepare("INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?, 1, ?, 'seed', ?)").bind(id, JSON.stringify(snapshot(a, w, im)), t).run();
  await db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?, ?, 1, 'reviewed', 'published', ?, ?)").bind('q' + id, id, t, t).run();
}

// existing artists (Founding, published), one already in Spaces and one in Being
for (const [id, slug] of [['aada', 'ada-test'], ['abeau', 'beau-test'], ['acass', 'cass-test']]) await seedPublished(db, { id, slug, email: slug.split('-')[0] + '@example.test', name: slug.replace('-test', '') + ' Test', works: 2 });
await call('PUT', '/api/admin/artists/abeau/galleries', FOUNDER, { galleries: { spaces: true } });
await call('PUT', '/api/admin/artists/acass/galleries', FOUNDER, { galleries: { being: true } });
// an R2 Gallery Artist invited before R3 exists
const r2 = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Rhea Two', email: 'rhea@example.test', programme: 'gallery_artist' });
const R2ID = r2.j.id;
const three0 = await three();

/* ---- A · always open ---- */
let v = (await call('GET', '/api/admin/galleries', FOUNDER)).j;
const evg = v.galleries.find(x => x.gallery_id === 'everyday');
check('A1 Everyday is open from the start (no founder act, no readiness target), with its records installed', v.everyday_installed === true && evg.status === 'open' && evg.always_open === true, JSON.stringify(evg));
const st1 = await call('POST', '/api/admin/galleries/everyday/status', FOUNDER, { status: 'in_preparation' });
const st2 = await call('POST', '/api/admin/galleries/everyday/status', FOUNDER, { status: 'paused' });
const st3 = await call('POST', '/api/admin/galleries/everyday/status', FOUNDER, { status: 'open', confirm: 'OPEN EVERYDAY' });
check('A2 it can never be put in preparation or paused (409), like Contemporary', st1.s === 409 && st2.s === 409 && st3.s === 409 && /always open/.test(st1.j.error), JSON.stringify([st1, st2].map(x => [x.s, x.j.error])));
const tg = await call('PUT', '/api/admin/galleries/everyday/targets', FOUNDER, { target_artists: 10, target_works: 40 });
const row = await db.prepare("SELECT * FROM gallery_settings WHERE gallery_id = 'everyday'").first();
check('A3 readiness figures are advisory only: recording them keeps Everyday open', tg.s === 200 && row.status === 'open' && tg.j.gallery.status === 'open' && tg.j.gallery.target_artists === 10, JSON.stringify([tg.s, row]));
check('A4 the pipeline and Curate report Everyday open', (await ev()).status === 'open' && (await curation()).galleries.find(x => x.gallery === 'everyday').status === 'open');

/* ---- Z · zero artists: honest, and never a task ---- */
let cu = (await call('GET', '/api/admin/curation', FOUNDER)).j;
let cx = cu.galleries.find(x => x.gallery_id === 'everyday');
check('Z1 empty Everyday: Curate shows state "empty" (not Publishing, not failed), no notices, no unpublished changes',
  cx.publication.state === 'empty' && cx.notices.length === 0 && cx.unpublished_changes === false && cx.draft.length === 0, JSON.stringify(cx.publication));
check('Z2 opening Curate for an empty Everyday requests no automatic publication retry', !(await audits(null)).length && (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'gallery_publish_requested'").first()).n === 0);
v = (await call('GET', '/api/admin/galleries', FOUNDER)).j;
check('Z3 no waiting count, member or request is shown for Everyday on the Galleries screen', v.memberships.filter(m => m.gallery_id === 'everyday').length === 0 && v.galleries.find(x => x.gallery_id === 'everyday').members.length === 0);
const rep = await call('POST', '/api/pipeline/gallery-order/result', null, { status: 'published', detail: 'commit test', live: { contemporary: null, spaces: null, being: null, everyday: null } }, PIPE);
check('Z4 the website may report an empty Everyday page; the report is accepted and raises no failure', rep.s === 200 && (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'everyday').publication.state === 'empty', rep.t);

/* ---- R · existing artists are invited, never placed ---- */
let r = await call('PUT', '/api/admin/artists/aada/galleries', FOUNDER, { galleries: { everyday: true } });
check('R1 the founder ticks Everyday for an existing (Founding) artist: an invitation, not a placement', r.s === 200 && r.j.changed.join() === '?everyday' && await state('aada', 'everyday') === 'founder_approved'
  && !(await ev()).artists.includes('ada-test'), JSON.stringify([r.s, r.j.changed, await state('aada', 'everyday')]));
check('R2 recorded as an invitation because the agreement predates Everyday', (await audits('aada')).some(a => a.action === 'gallery_membership_invited' && /agreement_predates_gallery/.test(a.detail)));
r = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: R2ID });
check('R3 an R2 Gallery Artist (whose agreement names exactly three galleries) is also invited, not placed', r.s === 200 && await state(R2ID, 'everyday') === 'founder_approved', JSON.stringify([r.s, r.j]));
r = await call('POST', '/api/admin/galleries/everyday/members', FOUNDER, { artist_id: R2ID });
check('R4 inviting twice is refused, nothing changes', r.s === 409 && await state(R2ID, 'everyday') === 'founder_approved');
let art = await call('GET', '/api/galleries', 'ada@example.test');
check('R5 the artist sees the invitation in their Studio, with Everyday open', art.j.status.everyday === 'open' && art.j.galleries.find(x => x.gallery_id === 'everyday').state === 'founder_approved');
r = await call('POST', '/api/galleries/everyday/accept', 'ada@example.test');
check('R6 only the artist’s own acceptance makes it live; then Everyday shows them (one artist)', r.s === 200 && await state('aada', 'everyday') === 'live' && JSON.stringify((await ev()).artists) === '["ada-test"]'
  && (await audits('aada')).some(a => a.action === 'gallery_membership_accept'), JSON.stringify([r.s, await ev()]));
cx = (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === 'everyday');
check('R7 with one member the empty state ends: Curate offers the automatic arrangement for Everyday', cx.publication.state !== 'empty' || cx.draft.length >= 1, JSON.stringify([cx.publication, cx.draft.length]));
r = await call('POST', '/api/galleries/everyday/request', 'cass@example.test');
const asked = await state('acass', 'everyday');
r = await call('POST', `/api/admin/galleries/everyday/members/acass/approve`, FOUNDER);
check('R8 an artist may ask to join; their request is their acceptance, and the founder’s approval places them', asked === 'artist_accepted' && r.s === 200 && await state('acass', 'everyday') === 'live', JSON.stringify([asked, r.s, r.j]));

/* ---- M · a move into Everyday never leaves an artist in neither gallery ---- */
r = await call('POST', '/api/admin/artists/abeau/galleries/move', FOUNDER, { from: 'spaces', to: 'everyday' });
check('M1 moving an existing artist Spaces → Everyday is an invitation that remembers the move: still live in Spaces',
  r.s === 200 && await state('abeau', 'everyday') === 'founder_approved' && await state('abeau', 'spaces') === 'live' && r.j.galleries.find(x => x.gallery_id === 'everyday').move_from === 'spaces', JSON.stringify([r.s, r.j.error]));
r = await call('POST', '/api/galleries/everyday/accept', 'beau@example.test');
check('M2 once they accept, they are in Everyday and leave Spaces (move completed)', r.s === 200 && await state('abeau', 'everyday') === 'live' && await state('abeau', 'spaces') === 'withdrawn'
  && (await audits('abeau')).some(a => a.action === 'gallery_move_completed'));

/* ---- N · new artists under R3 are placed at once ---- */
await runSql(db, 'migrations/0042_artist_agreement_r3.sql');
const ov = (await call('GET', '/api/admin/overview', FOUNDER)).j;
const n1 = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Nell Three', email: 'nell@example.test', programme: 'gallery_artist', galleries: ['everyday'] });
const N1 = n1.j.id;
const ver = await db.prepare('SELECT agreement_version, licence_version FROM artist_agreement_versions WHERE artist_id = ?').bind(N1).first();
check('N1 after 0042 a new Gallery Artist is fixed on R3 (with the unchanged R2 licence)', ov.agreement_r3_installed === true && n1.s === 200 && ver && ver.agreement_version === 'PA-GAA-2026-12-R3' && ver.licence_version === 'PA-GPIL-2026-11-R2', JSON.stringify([n1.s, n1.j, ver]));
check('N2 and Everyday chosen at invitation is live at once (R3 names Everyday); not in Contemporary unless chosen', await state(N1, 'everyday') === 'live' && await state(N1, 'contemporary') === 'none');
const agN = (await call('GET', '/api/agreement', 'nell@example.test')).j, agR = (await call('GET', '/api/agreement', 'rhea@example.test')).j;
check('N3 the R3 artist is asked for R3; the R2 artist still for R2, exactly as before (no automatic change)',
  JSON.stringify(agN.required) === '["PA-GAA-2026-12-R3","PA-GPIL-2026-11-R2"]' && /Artist Agreement PA-GAA-2026-12-R3/.test(agN.statement)
  && JSON.stringify(agR.required) === '["PA-GAA-2026-11-R2","PA-GPIL-2026-11-R2"]' && /PA-GAA-2026-11-R2/.test(agR.statement), JSON.stringify([agN.required, agR.required]));
const lock1 = await db.prepare("UPDATE artist_agreement_versions SET agreement_version = 'PA-GAA-2026-12-R3' WHERE artist_id = ?").bind(R2ID).run().then(() => 'changed', e => String(e.message));
const lock2 = await db.prepare("INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES ('aada', 'PA-GAA-2026-12-R3', 'PA-GPIL-2026-11-R2', 'x', '2026-12-15T00:00:00.000Z')").run().then(() => 'inserted', e => String(e.message));
check('N4 the version lock still refuses moving an existing artist onto R3, by update or by a late insert', /never changes/.test(lock1) && /only when the artist is invited/.test(lock2), JSON.stringify([lock1, lock2]));
const FP = JSON.parse(readFileSync(HERE + 'agreements/issued/fingerprints.json', 'utf8')).documents['PA-GAA-2026-12-R3'];
const doc = await S.mf.dispatchFetch(S.url + '/agreements/PA-GAA-2026-12-R3.html', { headers: { 'Cf-Access-Jwt-Assertion': token('nell@example.test') } });
const pdfR = await S.mf.dispatchFetch(S.url + '/agreements/PA-GAA-2026-12-R3.pdf', { headers: { 'Cf-Access-Jwt-Assertion': token('nell@example.test') } });
const docT = await doc.text(), pdfB = Buffer.from(await pdfR.arrayBuffer()), { createHash } = await import('node:crypto');
check('N5 the R3 artist can read and download the exact R3 text (both fingerprints match), which names the four galleries',
  doc.status === 200 && /four galleries: Contemporary, Spaces, Being and Everyday/.test(docT) && createHash('sha256').update(docT).digest('hex') === FP.html_sha256
  && pdfR.status === 200 && createHash('sha256').update(pdfB).digest('hex') === FP.pdf_sha256, JSON.stringify([doc.status, pdfR.status]));
r = await call('PUT', `/api/admin/artists/${R2ID}/galleries`, FOUNDER, { galleries: { everyday: true } });
check('N6 the R2 artist’s pending Everyday invitation is unchanged by R3 being installed (still theirs to accept)', await state(R2ID, 'everyday') === 'founder_approved' && r.j.changed.length === 0);

/* ---- S · several artists: order, exclusion, Artists in Focus, bulk ---- */
await publishInvited(N1, 'nell-three');
const several = (await ev()).artists.slice().sort().join();
check('S1 several artists: Everyday lists every live, published member (and only them)', several === 'ada-test,beau-test,cass-test,nell-three', several);
r = await call('POST', '/api/admin/galleries/everyday/artworks/waada2/withdraw', FOUNDER);
const works = (await ev()).works.filter(w => w.artist === 'ada-test').map(w => w.work).join();
check('S2 a work can be excluded from Everyday only (it stays in Contemporary)', r.s === 200 && works === 'work-1'
  && (await pipeline()).galleries.find(x => x.gallery === 'contemporary').works.some(w => w.artist === 'ada-test' && w.work === 'work-2'), JSON.stringify([r.s, works]));
r = await call('PUT', '/api/admin/curation/everyday', FOUNDER, { items: [{ artist_id: N1, artwork_id: `w${N1}2` }, { artist_id: 'acass', artwork_id: 'wacass1' }, { artist_id: 'aada', artwork_id: null }, { artist_id: 'abeau', artwork_id: null }] });
const pub = await call('POST', '/api/admin/curation/everyday/publish', FOUNDER);
const cev = (await curation()).galleries.find(x => x.gallery === 'everyday');
check('S3 the founder orders Everyday in Curate (opening row, then the rest) and publishes it',
  r.s === 200 && pub.s === 200 && cev.opening.map(o => o.artist).join() === 'nell-three,cass-test,ada-test' && cev.rest.map(o => o.artist).join() === 'beau-test', JSON.stringify([r.s, r.j.error, pub.s, cev]));
check('S4 an excluded work is never chosen for Everyday automatically', cev.opening.find(o => o.artist === 'ada-test').work === 'waada1');
r = await call('PUT', '/api/admin/galleries/everyday/features', FOUNDER, { items: [{ artist_id: 'acass', artwork_id: 'wacass2' }] });
check('S5 Everyday has its own Artists in Focus selection', r.s === 200 && r.j.features.length === 1 && r.j.features[0].artwork_id === 'wacass2', JSON.stringify([r.s, r.j]));
await seedPublished(db, { id: 'adot', slug: 'dot-test', email: 'dot@example.test', name: 'Dot Test', works: 1 });
const n2 = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Owen Three', email: 'owen@example.test', programme: 'gallery_artist' });
r = await call('POST', '/api/admin/galleries/everyday/placement', FOUNDER, { artist_ids: ['adot', n2.j.id], place: true });
check('S6 bulk placement: the R3 artist is placed, the existing artist is invited, each reported', r.s === 200 && r.j.results.find(x => x.artist_id === n2.j.id).changed === true && !r.j.results.find(x => x.artist_id === n2.j.id).invited
  && r.j.results.find(x => x.artist_id === 'adot').invited === true && await state('adot', 'everyday') === 'founder_approved' && await state(n2.j.id, 'everyday') === 'live', JSON.stringify(r.j));
r = await call('PUT', '/api/admin/artists/aada/galleries', FOUNDER, { galleries: { everyday: false } });
check('S7 the founder can remove an artist from Everyday; their other galleries are untouched', r.s === 200 && await state('aada', 'everyday') === 'withdrawn' && !(await ev()).artists.includes('ada-test')
  && (await pipeline()).galleries.find(x => x.gallery === 'contemporary').artists.includes('ada-test'));
r = await call('POST', '/api/galleries/everyday/withdraw', 'cass@example.test');
check('S8 an artist may leave Everyday in their Studio', r.s === 200 && await state('acass', 'everyday') === 'withdrawn');

/* ---- U · the three existing galleries are unchanged by everything above (except the one deliberate Spaces move) ---- */
const after = JSON.parse(await three()), before = JSON.parse(three0);
const strip = x => JSON.stringify(x, (k, val) => (k === 'artists' || k === 'works' || k === 'opening' || k === 'rest' || k === 'held' || k === 'order') && Array.isArray(val) ? val.filter(i => !JSON.stringify(i).includes('beau-test') && !JSON.stringify(i).includes('nell-three') && !JSON.stringify(i).includes('dot-test') && !JSON.stringify(i).includes('owen')) : val);
check('U1 Contemporary, Spaces and Being: same status, members, works, order and arrangement as before Everyday was used (apart from the artists Everyday actions moved or newly published)',
  strip(after) === strip(before), strip(after).slice(0, 300) + ' / ' + strip(before).slice(0, 300));
check('U2 Spaces and Being keep their own status controls', (await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'paused' })).s === 200
  && (await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING' })).s === 200);
check('U3 an unknown gallery is still refused', (await call('POST', '/api/admin/galleries/nature/members', FOUNDER, { artist_id: 'aada' })).s === 404);

await S.mf.dispose();
const pass = results.filter(Boolean).length;
console.log(`\nEVERYDAY · ${results.length} checks, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
