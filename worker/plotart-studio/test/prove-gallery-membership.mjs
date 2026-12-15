// PROVE · PlotArt Studio · Gallery membership and Manage galleries (founder brief 29 Nov 2026). Synthetic artists only; the
// Worker runs locally (Miniflare/workerd) with a local D1. Nothing here touches Cloudflare.
//   node test/prove-gallery-membership.mjs
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished, artistRows } from './seed.mjs';

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };
console.log('PROVE · PlotArt Studio · Gallery membership and Manage galleries');

const { mf, url, db } = await start({ port: 8831 });
const call = async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers };
  if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* html */ }
  return { s: r.status, j, t };
};
const members = async g => ((await call('GET', '/api/pipeline/galleries', null, undefined, PIPE)).j.galleries || []).find(x => x.gallery === g).artists;
const rows = async id => (await db.prepare('SELECT gallery_id, state, source FROM gallery_memberships WHERE artist_id = ? ORDER BY gallery_id').bind(id).all()).results;
const gm = async id => (await call('GET', `/api/admin/artists/${id}/galleries`, FOUNDER)).j;
const st = (d, g) => d.galleries.find(x => x.gallery_id === g);
const act = (id, g, a) => call('POST', `/api/admin/artists/${id}/galleries/${g}/${a}`, FOUNDER);
const publishAs = async (id, slug, email, name) => seedPublished(db, { id, slug, email, name, works: 2 });

// Existing artists: published, no membership rows (Contemporary by default, as production holds them)
await publishAs('aaoife', 'aoife-test', 'aoife@example.test', 'Aoife Test');
await publishAs('abrian', 'brian-test', 'brian@example.test', 'Brian Test');
await db.prepare('INSERT INTO gallery_positions (position, artist_id, reserved, note, updated_at) VALUES (1, ?, 0, NULL, ?)').bind('aaoife', '2026-11-05T17:05:00.000Z').run();

/* ---- R · the root cause: an artist invited to Spaces only is not a Contemporary member, so the publisher must leave
   them out of Contemporary (the public page appended every published artist before this fix) ---- */
const inv = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Maeve Synthetic', email: 'maeve@example.test', founding: false, galleries: ['spaces'] });
const M = inv.j.id;
// she completes and is published (as Martina Furlong was): a published package exists, membership unchanged
const t = '2026-11-29T09:59:00.000Z';
await db.prepare("UPDATE artists SET slug='maeve-synthetic', account_status='active', licence_version='PA-GPIL-2026-10-29', licence_accepted_at=?, first_published_at=? WHERE id=?").bind(t, t, M).run();
await db.prepare(`INSERT INTO artworks (id, artist_id, slug, title, year, medium, h_cm, w_cm, price_eur, availability, description, ord, ai_involvement, archived, created_at, updated_at)
  VALUES (?,?,'my-perception','My Perception',2026,'Oil on canvas',100,70,1800,'available','A synthetic test work.',1,'none',0,?,?)`).bind('w' + M + '1', M, t, t).run();
await db.prepare(`INSERT INTO images (id, artist_id, artwork_id, role, r2_key, preview_key, sha256, bytes, width, height, format, alt, photographer, checks, ord, created_at)
  VALUES (?,?,?,'main','o/k','p/k','00',1000,2400,1800,'jpeg','A test painting','self','{"blocks":[],"warns":[]}',0,?)`).bind('i' + M + '1', M, 'w' + M + '1', t).run();
const { snapshot } = await import('../src/lib.js');
{ const a = await db.prepare('SELECT * FROM artists WHERE id=?').bind(M).first(); const w = (await db.prepare('SELECT * FROM artworks WHERE artist_id=?').bind(M).all()).results;
  const im = (await db.prepare('SELECT * FROM images WHERE artist_id=?').bind(M).all()).results;
  await db.prepare("INSERT INTO versions (artist_id, version, snapshot, source, created_at) VALUES (?, 1, ?, 'seed', ?)").bind(M, JSON.stringify(snapshot(a, w, im)), t).run();
  await db.prepare("INSERT INTO publish_queue (id, artist_id, version, kind, status, created_at, updated_at) VALUES (?, ?, 1, 'reviewed', 'published', ?, ?)").bind('q' + M, M, t, t).run(); }
let cm = await members('contemporary');
check('R1 an artist invited to Spaces only is NOT a Contemporary member, even once published (Studio side)', inv.s === 200 && !cm.includes('maeve-synthetic') && cm.includes('aoife-test') && cm.includes('brian-test'), cm);
check('R2 onboarding with Spaces only now places her in Spaces at once (founder-controlled curation, 29 Nov 2026); nothing for Contemporary',
  JSON.stringify(await rows(M)) === JSON.stringify([{ gallery_id: 'spaces', state: 'live', source: 'founder_invitation' }]), JSON.stringify(await rows(M)));
// production holds Martina's row as it was written before this change: an invitation still waiting for her. Recreate that.
await db.prepare("UPDATE gallery_memberships SET state = 'founder_approved', artist_accepted_at = NULL WHERE artist_id = ? AND gallery_id = 'spaces'").bind(M).run();
let d = await gm(M);
check('R3 an earlier pending invitation (as Martina’s) shows plainly: Spaces unticked with "invitation pending", Contemporary none, nothing shown publicly',
  st(d, 'contemporary').state === 'none' && st(d, 'spaces').awaiting_artist && st(d, 'spaces').gallery_status === 'in_preparation' && st(d, 'being').state === 'none'
  && !d.galleries.some(x => x.shown_publicly) && d.artist.published === true, JSON.stringify(d.galleries));

/* ---- O · onboarding: the founder's choice is the placement ---- */
const o1 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'One Contemporary', email: 'one@example.test', founding: false, galleries: ['contemporary'] })).j.id;
const o2 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Two Being', email: 'two@example.test', founding: false, galleries: ['being'] })).j.id;
const o3 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Three All', email: 'three@example.test', founding: false, galleries: ['contemporary', 'spaces', 'being'] })).j.id;
const o4 = (await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Four Default', email: 'four@example.test', founding: false })).j.id;
const L = async id => (await gm(id)).galleries.map(x => `${x.gallery_id}:${x.state}`).join(',');
check('O1 Contemporary only: the default membership, live, nothing else', await L(o1) === 'contemporary:live,spaces:none,being:none,everyday:none');
check('O2 Being only: in Being at once, not in Contemporary', await L(o2) === 'contemporary:none,spaces:none,being:live,everyday:none');
check('O3 all three: in all three at once (multiple galleries)', await L(o3) === 'contemporary:live,spaces:live,being:live,everyday:none');
check('O4 no choice: Contemporary by default, as before', await L(o4) === 'contemporary:live,spaces:none,being:none,everyday:none');

/* ---- S · Save gallery placement (three choices, one save), no artist involvement ---- */
const mail0 = (await db.prepare('SELECT COUNT(*) n FROM mail_capture').first()).n;
const put = (id, galleries, who = FOUNDER) => call('PUT', `/api/admin/artists/${id}/galleries`, who, { galleries });
let r = await put('abrian', { spaces: true });
check('S1 place an existing artist in Spaces: live at once; their Contemporary default is written down as it was',
  r.s === 200 && JSON.stringify(await rows('abrian')) === JSON.stringify([{ gallery_id: 'contemporary', state: 'live', source: 'existing_contemporary' }, { gallery_id: 'spaces', state: 'live', source: 'founder_curation' }]), r.t.slice(0, 300));
r = await put('abrian', { spaces: false, being: true });
check('S2 one save moves Spaces → Being; Contemporary untouched', r.s === 200 && await L('abrian') === 'contemporary:live,spaces:withdrawn,being:live,everyday:none' && r.j.changed.join() === '+being,-spaces');
const before = await artistRows(db, 'abrian');
const sd = await call('PUT', '/api/admin/curation/contemporary', FOUNDER, { items: [{ artist_id: 'aaoife', artwork_id: 'waaoife1' }, { artist_id: 'abrian', artwork_id: 'wabrian1' }] });
const inCur = async () => (await db.prepare("SELECT COUNT(*) n FROM (SELECT artist_id FROM gallery_curation WHERE gallery_id='contemporary' AND artist_id='abrian' UNION ALL SELECT artist_id FROM gallery_showcase WHERE gallery_id='contemporary' AND artist_id='abrian')").first()).n;
const had = await inCur();
r = await put('abrian', { contemporary: false });
check('S3 remove from Contemporary: withdrawn, gone from Contemporary’s Curate arrangement and from its public members',
  r.s === 200 && st(r.j, 'contemporary').state === 'withdrawn' && had > 0 && await inCur() === 0 && !(await members('contemporary')).includes('brian-test'), `${r.s} ${had} ${sd.s}`);
check('S4 still a Being member: removal from one gallery never touches another', st(r.j, 'being').state === 'live' && (await members('being')).includes('brian-test'));
r = await put('abrian', { contemporary: true });
check('S5 back into Contemporary at once (no invitation)', r.s === 200 && st(r.j, 'contemporary').state === 'live' && (await members('contemporary')).includes('brian-test'));
check('S6 nothing else about the artist changed: identifier, access, agreements, Founding status, artworks, images, versions, publication, address', JSON.stringify(before) === JSON.stringify(await artistRows(db, 'abrian')));
r = await put('aaoife', { contemporary: false, spaces: true });
const posA = async () => JSON.stringify(await db.prepare('SELECT position, artist_id, reserved FROM gallery_positions WHERE artist_id = ?').bind('aaoife').first()) + JSON.stringify(await db.prepare('SELECT founding, founding_number FROM artists WHERE id = ?').bind('aaoife').first());
check('S7 a Founding position holder moves Contemporary → Spaces in one save; their position 01 and Founding record are untouched (independent of curation)',
  r.s === 200 && await L('aaoife') === 'contemporary:withdrawn,spaces:live,being:none,everyday:none' && (await posA()).includes('"position":1'), r.t.slice(0, 300) + await posA());
const pos0 = await posA();
await put('aaoife', { contemporary: true });
r = await put('abrian', { contemporary: 'yes' });
check('S8 a malformed save is refused', r.s === 400);

/* ---- B · bulk placement from the Artists screen ---- */
r = await call('POST', '/api/admin/galleries/spaces/placement', FOUNDER, { artist_ids: [o1, o4, 'aaoife'], place: true });
check('B1 bulk place three artists in Spaces: each live at once (one already there is reported as such)', r.s === 200 && r.j.results.every(x => x.ok) && r.j.results.filter(x => x.changed).length === 2
  && (await L(o1)).includes('spaces:live') && (await L(o4)).includes('spaces:live') && (await L('aaoife')).includes('spaces:live'), r.t.slice(0, 300));
r = await call('POST', '/api/admin/galleries/contemporary/placement', FOUNDER, { artist_ids: [o1, 'aaoife'], place: false });
check('B2 bulk remove from Contemporary works for everyone, the Founding position holder included; their position is kept', r.s === 200 && r.j.results.every(x => x.ok)
  && (await L(o1)).startsWith('contemporary:withdrawn') && (await L('aaoife')).startsWith('contemporary:withdrawn') && await posA() === pos0);
await put('aaoife', { contemporary: true });
r = await call('POST', '/api/admin/galleries/spaces/placement', 'one@example.test', { artist_ids: [o1], place: false });
check('B3 only the founder can use bulk placement', r.s === 403 || r.s === 401);

/* ---- V · move: now immediate ---- */
const aud = async (id, action) => (await db.prepare('SELECT COUNT(*) n FROM audit WHERE artist_id = ? AND action = ?').bind(id, action).first()).n;
r = await call('POST', `/api/admin/artists/${o4}/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
check('V1 Move Contemporary → Being: immediate, in Being and out of Contemporary, recorded', r.s === 200 && await L(o4) === 'contemporary:withdrawn,spaces:live,being:live,everyday:none' && await aud(o4, 'gallery_move_completed') === 1);
r = await call('POST', `/api/admin/artists/aaoife/galleries/move`, FOUNDER, { from: 'contemporary', to: 'being' });
check('V2 a Founding position holder can be moved out of Contemporary; position and Founding record unchanged', r.s === 200 && st(await gm('aaoife'), 'being').state === 'live' && st(await gm('aaoife'), 'contemporary').state === 'withdrawn' && await posA() === pos0);
r = await call('POST', `/api/admin/artists/${o1}/galleries/move`, 'one@example.test', { from: 'spaces', to: 'being' });
check('V3 only the founder can move an artist', r.s === 403 || r.s === 401);

/* ---- A · the artist keeps their say, without being asked ---- */
r = await call('POST', '/api/galleries/being/withdraw', 'three@example.test');
check('A1 an artist may still leave a gallery in their Studio', r.s === 200 && await L(o3) === 'contemporary:live,spaces:live,being:withdrawn,everyday:none');
await call('POST', `/api/admin/artists/${o2}/galleries/being/remove`, FOUNDER);
await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING', below_target: true });
r = await call('POST', '/api/galleries/being/request', 'two@example.test');
d = await gm(o2);
check('A2 an artist may still ask for a gallery; the founder sees the request and placing them answers it', r.s === 200 && st(d, 'being').awaiting_founder
  && (await put(o2, { being: true })).s === 200 && await L(o2) === 'contemporary:none,spaces:none,being:live,everyday:none');
await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'in_preparation' });

/* ---- M · Martina’s correction: the founder confirms her Spaces placement directly ---- */
r = await put(M, { spaces: true });
d = await gm(M);
check('M1 the founder ticks Spaces and saves: live in Spaces now, no artist action; Contemporary still none; not public while Spaces is in preparation',
  r.s === 200 && st(d, 'spaces').state === 'live' && st(d, 'contemporary').state === 'none' && !st(d, 'spaces').shown_publicly && !(await members('contemporary')).includes('maeve-synthetic'));
check('M2 the pipeline lists her as a Spaces member, ready for curation when Spaces opens, and not in Contemporary', (await members('spaces')).includes('maeve-synthetic'));
const pw = await call('POST', `/api/admin/galleries/spaces/artworks/w${M}1/place`, FOUNDER);
check('M3a the founder places her work in Spaces: live at once, no acceptance', pw.s === 200 && (await db.prepare("SELECT state FROM artwork_placements WHERE artwork_id = ? AND gallery_id = 'spaces'").bind('w' + M + '1').first()).state === 'live', pw.t.slice(0, 200));
const cv = (await call('GET', '/api/admin/curation', FOUNDER)).j;
r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: [{ artist_id: M, artwork_id: 'w' + M + '1' }] });
check('M3 she can be curated within Spaces while it is in preparation', cv.installed && r.s === 200, r.t.slice(0, 300));
check('M4 no email was sent by any placement, move, bulk action or Martina’s confirmation', (await db.prepare('SELECT COUNT(*) n FROM mail_capture').first()).n === mail0);

/* ---- X · only the founder ---- */
check('X0 every placement is in the audit trail (founder placements and removals, artist actions)',
  await aud('abrian', 'gallery_membership_placed') >= 3 && await aud('abrian', 'gallery_membership_withdrawn') >= 2 && await aud(M, 'gallery_membership_placed') === 1
  && (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action = 'gallery_membership_withdraw' AND role = 'artist'").first()).n >= 1);
r = await call('POST', `/api/admin/artists/${M}/galleries/contemporary/add`, 'maeve@example.test');
check('X1 an artist can’t use the founder’s gallery controls', r.s === 403 || r.s === 401);
r = await act(M, 'sculpture', 'add');
check('X2 an unknown gallery is refused', r.s === 404);

await mf.dispose();
const bad = results.filter(x => !x).length;
console.log(`\nGALLERY MEMBERSHIP · ${results.length} checks, ${results.length - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
