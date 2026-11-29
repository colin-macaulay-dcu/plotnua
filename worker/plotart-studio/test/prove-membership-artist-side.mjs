// PROVE · PlotArt Studio · gallery membership, the ARTIST side (founder instruction 29 Nov 2026, 13:28).
// The artist-side scenarios the founder asked to be proved away from production: the same Worker code as the live Studio,
// run locally (Miniflare/workerd, local D1), with the production membership configuration (Contemporary open, Spaces and
// Being in preparation, existing artists Contemporary by default, a curated Contemporary arrangement, one internal test
// account named in TEST_ARTIST_IDS) and the internal test account brought to EXACTLY the state the founder-side production
// check left it in. Synthetic artists only. Nothing here touches Cloudflare, production data or anyone's email.
// Artist actions are taken twice over: in the artist's own Studio page with a real browser (Playwright: the Accept, Decline
// and Ask to join buttons), and through the API for the remaining artists. No manual account switching.
//   node test/prove-membership-artist-side.mjs
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished, artistRows } from './seed.mjs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.MINIFLARE_FROM || '/opt/npm-tools/package.json');
const { chromium } = require('playwright');

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };
const TEST = 'atestacct', TEST_EMAIL = 'test-artist@example.test';
console.log('PROVE · PlotArt Studio · gallery membership, artist side (production-equivalent configuration)');

const { mf, url, db } = await start({ port: 8851, env: { TEST_ARTIST_IDS: TEST } });
const call = async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers };
  if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* html */ }
  return { s: r.status, j, t };
};
const gm = async id => (await call('GET', `/api/admin/artists/${id}/galleries`, FOUNDER)).j;
const st = (d, g) => d.galleries.find(x => x.gallery_id === g);
const states = async id => { const d = await gm(id); return d.galleries.map(x => `${x.gallery_id}:${x.state}${x.move_from ? '<' + x.move_from : ''}`).join(' '); };
const act = (id, g, a) => call('POST', `/api/admin/artists/${id}/galleries/${g}/${a}`, FOUNDER);
const move = (id, from, to) => call('POST', `/api/admin/artists/${id}/galleries/move`, FOUNDER, { from, to });
const artist = (email, g, a) => call('POST', `/api/galleries/${g}/${a}`, email);
const members = async g => ((await call('GET', '/api/pipeline/galleries', null, undefined, PIPE)).j.galleries || []).find(x => x.gallery === g).artists;
const curated = async (g, artistId) => {
  const v = (await call('GET', '/api/admin/curation', FOUNDER)).j.galleries.find(x => x.gallery_id === g);
  return { draft: (v.draft || []).some(x => x.artist_id === artistId), published: (v.published || []).some(x => x.artist_id === artistId) };
};
const audits = async (id, since) => (await db.prepare('SELECT actor, role, action, detail FROM audit WHERE artist_id = ? AND id > ? ORDER BY id').bind(id, since).all()).results;
const lastAudit = async () => (await db.prepare('SELECT COALESCE(MAX(id), 0) AS n FROM audit').first()).n;
const mail = async () => (await db.prepare('SELECT COUNT(*) AS n FROM mail_capture').first()).n;
const outsideGalleries = async id => { const o = await artistRows(db, id); return JSON.stringify(o); };

/* ---- the production configuration ---- */
const ARTISTS = [['aone', 'one-synthetic', 'One Synthetic'], ['atwo', 'two-synthetic', 'Two Synthetic'], ['athree', 'three-synthetic', 'Three Synthetic'],
  ['afour', 'four-synthetic', 'Four Synthetic'], ['afive', 'five-synthetic', 'Five Synthetic']];
for (const [i, [id, slug, name]] of ARTISTS.entries()) await seedPublished(db, { id, slug, email: `${slug}@example.test`, name, works: 2, number: i + 1 });
await db.prepare('INSERT INTO gallery_positions (position, artist_id, reserved, note, updated_at) VALUES (1, ?, 0, NULL, ?)').bind('aone', '2026-11-05T17:05:00.000Z').run();
// the internal test account, as in production: Founding programme, never published, no agreement, no membership rows
const T0 = '2026-11-26T09:10:00.261Z';
await db.prepare(`INSERT INTO artists (id, email, display_name, slug, founding, account_status, created_at, updated_at) VALUES (?,?,?,?,1,'active',?,?)`).bind(TEST, TEST_EMAIL, 'Test Artist (internal)', 'test-artist', T0, T0).run();
const g0 = (await call('GET', '/api/admin/galleries', FOUNDER)).j;
check('configuration: Contemporary open, Spaces and Being in preparation, as in production',
  g0.installed && ['contemporary:open', 'spaces:in_preparation', 'being:in_preparation'].every(s => g0.galleries.some(x => `${x.gallery_id}:${x.status}` === s)), JSON.stringify(g0.galleries && g0.galleries.map(x => x.gallery_id + ':' + x.status)));
// Curate: all five in the Contemporary arrangement, draft and published (the founder's arrangement, as live)
const items = ARTISTS.map(([id]) => ({ artist_id: id, artwork_id: null }));
const works = id => db.prepare('SELECT id FROM artworks WHERE artist_id = ? ORDER BY ord').bind(id).first();
for (const it of items.slice(0, 3)) it.artwork_id = (await works(it.artist_id)).id;   // the opening three carry an artwork
let r = await call('PUT', '/api/admin/curation/contemporary', FOUNDER, { items });
const pub = await call('POST', '/api/admin/curation/contemporary/publish', FOUNDER);
check('configuration: the five artists curated in Contemporary, draft and published', r.s === 200 && pub.s === 200
  && (await Promise.all(ARTISTS.map(([id]) => curated('contemporary', id)))).every(c => c.draft && c.published), r.t.slice(0, 200) + ' | ' + pub.t.slice(0, 200));

// the test account brought to the exact state the production founder-side check left it in (29 Nov 2026, 13:26)
await act(TEST, 'spaces', 'add'); await act(TEST, 'spaces', 'cancel'); await act(TEST, 'spaces', 'add'); await move(TEST, 'contemporary', 'being');
check('the test account mirrors production: Contemporary live, Spaces invited, Being invited as a move from Contemporary',
  await states(TEST) === 'contemporary:live spaces:founder_approved being:founder_approved<contemporary', await states(TEST));

const keep = {}; for (const [id] of [...ARTISTS, [TEST]]) keep[id] = await outsideGalleries(id);
const mail0 = await mail();

/* ---- B · the test account's own Studio page, in a real browser ---- */
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(TEST_EMAIL) } });
const pg = await ctx.newPage(); pg.on('dialog', d => d.accept());
const page = async () => { await pg.goto(url + '/?load=' + Date.now() + '#/', { waitUntil: 'networkidle' }); await pg.waitForTimeout(500); return pg.locator('#yg-card'); };
let card = await page();
const txt = async () => (await card.innerText()).replace(/\s+/g, ' ');
check('B1 the test artist sees both invitations, each with Accept and Decline', await card.locator('[data-ga="accept"][data-g="spaces"]').count() === 1
  && await card.locator('[data-ga="decline"][data-g="being"]').count() === 1, await txt());
let a0 = await lastAudit();
await card.locator('[data-ga="accept"][data-g="spaces"]').click(); await pg.waitForTimeout(700); card = await page();
check('B2 accepting Spaces in the Studio page: Spaces live AND Contemporary still live (two galleries at once)',
  await states(TEST) === 'contemporary:live spaces:live being:founder_approved<contemporary' && /member of Spaces/.test(await txt()), await states(TEST));
check('B2 audit: the artist’s own acceptance, recorded as the artist', (await audits(TEST, a0)).some(x => x.action === 'gallery_membership_accept' && x.role === 'artist' && x.actor === TEST_EMAIL), JSON.stringify(await audits(TEST, a0)));
a0 = await lastAudit();
await card.locator('[data-ga="decline"][data-g="being"]').click(); await pg.waitForTimeout(700); card = await page();
check('B3 declining the pending move to Being: Being declined, Contemporary kept (the move never completes)',
  await states(TEST) === 'contemporary:live spaces:live being:declined', await states(TEST));
check('B3 audit: decline recorded; no move completed', (await audits(TEST, a0)).some(x => x.action === 'gallery_membership_decline')
  && !(await audits(TEST, a0)).some(x => x.action === 'gallery_move_completed'), JSON.stringify(await audits(TEST, a0)));
check('B4 while Being is in preparation the page offers no "Ask to join" (as in production)', await card.locator('[data-ga="request"]').count() === 0, await txt());
// Being opens (configuration step of this local copy only; production Being stays in preparation)
const opened = await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'open', confirm: 'OPEN BEING', below_target: true });
card = await page();
check('B5 once Being is open the artist can ask to join it', opened.s === 200 && await card.locator('[data-ga="request"][data-g="being"]').count() === 1, opened.t.slice(0, 200) + ' | ' + await txt());
a0 = await lastAudit();
await card.locator('[data-ga="request"][data-g="being"]').click(); await pg.waitForTimeout(700);
let d = await gm(TEST);
check('B6 the request reaches the founder: Being "requested by the artist", with Approve and Decline request', st(d, 'being').state === 'artist_accepted'
  && st(d, 'being').awaiting_founder && st(d, 'being').actions.includes('approve') && st(d, 'being').actions.includes('refuse'), JSON.stringify(st(d, 'being')));
// the founder approves it in the Manage galleries panel (browser, founder session)
const fctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(FOUNDER) } });
const fp = await fctx.newPage(); fp.on('dialog', x => x.accept());
await fp.goto(url + '/admin', { waitUntil: 'networkidle' }); await fp.waitForTimeout(600);
await fp.locator(`[data-gm="${TEST}"]`).click(); await fp.waitForTimeout(600);
await fp.locator(`#gm-${TEST} [data-gmact="approve"][data-gmg="being"]`).click(); await fp.waitForTimeout(800);
const panel = (await fp.locator(`#gm-${TEST}`).innerText()).replace(/\s+/g, ' ');
check('B7 founder approves the artist’s request in Manage galleries: three galleries at once', await states(TEST) === 'contemporary:live spaces:live being:live'
  && (panel.match(/In this gallery/g) || []).length === 3, await states(TEST) + ' | ' + panel.slice(0, 300));
check('B7 audit: the request (artist) and the approval (founder)', (await audits(TEST, a0)).some(x => x.action === 'gallery_membership_request' && x.role === 'artist')
  && (await audits(TEST, a0)).some(x => x.role === 'founder' && /approve|live/.test(x.action)), JSON.stringify(await audits(TEST, a0)));
check('B8 the internal test account is never shown publicly, in any gallery', !(await Promise.all(['contemporary', 'spaces', 'being'].map(members))).flat().includes('test-artist'));
await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'in_preparation' });   // back to the production configuration

/* ---- M · a move completes ONLY after the artist accepts; Curate cleanup and visibility follow ---- */
a0 = await lastAudit();
r = await move('athree', 'contemporary', 'spaces');
check('M1 founder moves a published, curated artist Contemporary → Spaces: still live in Contemporary until they accept',
  r.s === 200 && await states('athree') === 'contemporary:live spaces:founder_approved<contemporary being:none', r.t.slice(0, 200));
let c = await curated('contemporary', 'athree');
check('M1 still in the Contemporary arrangement (draft and published) and still shown publicly in Contemporary', c.draft && c.published && (await members('contemporary')).includes('three-synthetic'), JSON.stringify(c));
const actx = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token('three-synthetic@example.test') } });
const ap = await actx.newPage(); ap.on('dialog', x => x.accept());
await ap.goto(url + '/#/', { waitUntil: 'networkidle' }); await ap.waitForTimeout(500);
await ap.locator('#yg-card [data-ga="accept"][data-g="spaces"]').click(); await ap.waitForTimeout(800);
check('M2 the artist accepts in their Studio (phone width): Spaces live, Contemporary ended — the move completes now',
  await states('athree') === 'contemporary:withdrawn spaces:live being:none', await states('athree'));
c = await curated('contemporary', 'athree');
check('M2 Curate cleanup: gone from the Contemporary arrangement, draft AND published', !c.draft && !c.published, JSON.stringify(c));
check('M2 visibility: no longer a public Contemporary member; a Spaces member', !(await members('contemporary')).includes('three-synthetic') && (await members('spaces')).includes('three-synthetic'));
check('M2 the other four keep their Contemporary places', (await Promise.all(['aone', 'atwo', 'afour', 'afive'].map(id => curated('contemporary', id)))).every(x => x.draft && x.published));
{ const seq = (await audits('athree', a0)).map(x => `${x.role}:${x.action}`);
  check('M2 audit: move requested (founder) before; acceptance (artist) and move completed after', seq.indexOf('founder:gallery_move_requested') === 1
    && seq.includes('artist:gallery_membership_accept') && seq.includes('artist:gallery_move_completed') && seq.indexOf('artist:gallery_move_completed') > seq.indexOf('founder:gallery_move_requested'), seq.join(', ')); }

// a declined move leaves everything as it was, Curate included
r = await move('afive', 'contemporary', 'being');
await artist('five-synthetic@example.test', 'being', 'decline');
c = await curated('contemporary', 'afive');
check('M3 a declined move: Contemporary kept, Curate place kept, still shown', await states('afive') === 'contemporary:live spaces:none being:declined'
  && c.draft && c.published && (await members('contemporary')).includes('five-synthetic'), await states('afive') + JSON.stringify(c));

// an artist's own earlier request is their acceptance: the founder's move then completes at once
await call('POST', '/api/admin/galleries/spaces/status', FOUNDER, { status: 'open', confirm: 'OPEN SPACES', below_target: true });
r = await artist('four-synthetic@example.test', 'spaces', 'request');
const before4 = await states('afour');
r = await move('afour', 'contemporary', 'spaces');
c = await curated('contemporary', 'afour');
check('M4 founder approval of an artist’s request (by move): the request counts as acceptance, so the move completes and Curate is cleaned',
  before4 === 'contemporary:live spaces:artist_accepted being:none' && await states('afour') === 'contemporary:withdrawn spaces:live being:none' && !c.draft && !c.published,
  before4 + ' → ' + await states('afour') + JSON.stringify(c));
await call('POST', '/api/admin/galleries/spaces/status', FOUNDER, { status: 'in_preparation' });

// the Contemporary position holder cannot be moved out; nothing changes
r = await move('aone', 'contemporary', 'spaces');
check('M5 safeguard: the artist holding Contemporary position 01 cannot be moved out', r.s === 409 && await states('aone') === 'contemporary:live spaces:none being:none', r.t.slice(0, 200));

/* ---- P · permissions and preservation ---- */
await act('atwo', 'spaces', 'add');   // an open invitation for Two, used by P2
check('P1 an artist cannot use any founder control', [await call('POST', '/api/admin/artists/atwo/galleries/spaces/remove', 'two-synthetic@example.test'),
  await call('POST', '/api/admin/artists/afive/galleries/move', 'two-synthetic@example.test', { from: 'contemporary', to: 'spaces' }),
  await call('GET', '/api/admin/artists/atwo/galleries', 'two-synthetic@example.test')].every(x => x.s === 403));
check('P2 an artist cannot accept an invitation meant for someone else (each acts only on their own record)',
  (await artist('five-synthetic@example.test', 'spaces', 'accept')).s === 409 && await states('atwo') === 'contemporary:live spaces:founder_approved being:none');
check('P3 no email was sent by any membership action (artist or founder)', await mail() === mail0, `${mail0} → ${await mail()}`);
for (const [id] of [...ARTISTS, [TEST]]) check(`P4 ${id}: every record outside the gallery tables unchanged (account, agreement, Founding, works, images, enquiries, position…)`, await outsideGalleries(id) === keep[id]);

await ctx.close(); await fctx.close(); await actx.close(); await browser.close(); await mf.dispose();
const ok = results.filter(Boolean).length;
console.log(`\nMEMBERSHIP ARTIST SIDE · ${results.length} checks, ${ok} passed, ${results.length - ok} failed`);
process.exit(ok === results.length ? 0 : 1);
