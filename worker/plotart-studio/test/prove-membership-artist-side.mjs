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
// (written as the code before founder-controlled curation wrote them: pending invitations, Being carrying a move marker)
{ const at = '2026-11-29T13:26:08.608Z', ins = (g, ref) => db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at,
    founder_approved_by, founder_approved_at, updated_at) VALUES (?,?,'founder_approved','founder_curation',?,?,?,?,?,?)`).bind(TEST, g, ref, FOUNDER, at, FOUNDER, at, at).run();
  await db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at)
    VALUES (?, 'contemporary', 'live', 'existing_contemporary', ?, ?, 'existing', ?, ?, ?)`).bind(TEST, FOUNDER, at, T0, T0, at).run();
  await ins('spaces', null); await ins('being', 'MOVE-FROM-contemporary'); }
check('the test account mirrors production: Contemporary live, Spaces invited, Being invited as a move from Contemporary',
  await states(TEST) === 'contemporary:live spaces:founder_approved being:founder_approved<contemporary everyday:none', await states(TEST));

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
  await states(TEST) === 'contemporary:live spaces:live being:founder_approved<contemporary everyday:none' && /member of Spaces/.test(await txt()), await states(TEST));
check('B2 audit: the artist’s own acceptance, recorded as the artist', (await audits(TEST, a0)).some(x => x.action === 'gallery_membership_accept' && x.role === 'artist' && x.actor === TEST_EMAIL), JSON.stringify(await audits(TEST, a0)));
a0 = await lastAudit();
await card.locator('[data-ga="decline"][data-g="being"]').click(); await pg.waitForTimeout(700); card = await page();
check('B3 declining the pending move to Being: Being declined, Contemporary kept (the move never completes)',
  await states(TEST) === 'contemporary:live spaces:live being:declined everyday:none', await states(TEST));
check('B3 audit: decline recorded; no move completed', (await audits(TEST, a0)).some(x => x.action === 'gallery_membership_decline')
  && !(await audits(TEST, a0)).some(x => x.action === 'gallery_move_completed'), JSON.stringify(await audits(TEST, a0)));
check('B4 while Being is in preparation the page offers no "Ask to join" for it (as in production)', await card.locator('[data-ga="request"][data-g="being"]').count() === 0, await txt());
check('B4b without migration 0042 the artist is not offered Everyday: no "Ask to join", no Everyday acceptance link (Everyday needs the identified acceptance records first)',
  await card.locator('[data-ga="request"][data-g="everyday"]').count() === 0 && await card.locator('a[href^="#/everyday"]').count() === 0, await txt());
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
await fp.locator(`[data-gt="${TEST}"] [data-gtg="being"]`).click(); await fp.waitForTimeout(900);
const chips = await fp.locator(`[data-gt="${TEST}"] .st-gt-b.is-on`).count(), tmsg = await fp.locator(`[data-gtmsg="${TEST}"]`).innerText();
check('B7 founder answers the artist’s request with one toggle in the artist’s row: three galleries at once, with feedback', await states(TEST) === 'contemporary:live spaces:live being:live everyday:none'
  && chips === 3 && /Placed in Being/.test(tmsg), await states(TEST) + ' | ' + chips + ' | ' + tmsg);
check('B7 audit: the request (artist) and the founder’s placement answering it', (await audits(TEST, a0)).some(x => x.action === 'gallery_membership_request' && x.role === 'artist')
  && (await audits(TEST, a0)).some(x => x.role === 'founder' && /approve|live|placed/.test(x.action)), JSON.stringify(await audits(TEST, a0)));
check('B8 the internal test account is never shown publicly, in any gallery', !(await Promise.all(['contemporary', 'spaces', 'being'].map(members))).flat().includes('test-artist'));
await call('POST', '/api/admin/galleries/being/status', FOUNDER, { status: 'in_preparation' });   // back to the production configuration

/* ---- M · founder-controlled curation: a move takes effect at once; Curate cleanup and visibility follow ---- */
a0 = await lastAudit();
r = await move('athree', 'contemporary', 'spaces');
let c = await curated('contemporary', 'athree');
check('M1 founder moves a published, curated artist Contemporary → Spaces: immediate, no artist step',
  r.s === 200 && await states('athree') === 'contemporary:withdrawn spaces:live being:none everyday:none', r.t.slice(0, 200));
check('M2 Curate cleanup: gone from the Contemporary arrangement, draft AND published', !c.draft && !c.published, JSON.stringify(c));
check('M2 visibility: no longer a public Contemporary member; a Spaces member', !(await members('contemporary')).includes('three-synthetic') && (await members('spaces')).includes('three-synthetic'));
check('M2 the other four keep their Contemporary places', (await Promise.all(['aone', 'atwo', 'afour', 'afive'].map(id => curated('contemporary', id)))).every(x => x.draft && x.published));
{ const seq = (await audits('athree', a0)).map(x => `${x.role}:${x.action}`);
  check('M2 audit: placement, removal and move, all by the founder', ['founder:gallery_membership_placed', 'founder:gallery_membership_withdrawn', 'founder:gallery_move_completed'].every(x => seq.includes(x)) && !seq.some(x => x.startsWith('artist:')), seq.join(', ')); }
// Save gallery placement in the founder’s panel (browser): tick Being, untick Contemporary, one save
await fp.goto(url + '/admin', { waitUntil: 'networkidle' }); await fp.waitForTimeout(500);
await fp.locator('[data-gt="afive"]').scrollIntoViewIfNeeded(); const y0 = await fp.evaluate(() => window.scrollY);
await fp.locator('[data-gt="afive"] [data-gtg="being"]').click(); await fp.waitForTimeout(800);
await fp.locator('[data-gt="afive"] [data-gtg="contemporary"]').click(); await fp.waitForTimeout(800);
c = await curated('contemporary', 'afive');
check('M3b no pop-up and no reload: the page stays where it was', await fp.evaluate(() => window.scrollY) === y0, `${y0} → ${await fp.evaluate(() => window.scrollY)}`);
check('M3 two toggles in Five’s row move them Contemporary → Being at once, with Curate cleanup', await states('afive') === 'contemporary:withdrawn spaces:none being:live everyday:none' && !c.draft && !c.published, await states('afive'));
// bulk placement from the Artists screen (browser)
await fp.goto(url + '/admin', { waitUntil: 'networkidle' }); await fp.waitForTimeout(500);
await fp.fill('#ar-q', 'five'); await fp.waitForTimeout(200);
const shownQ = await fp.locator('tr[data-ar]:not([hidden])').count();
await fp.fill('#ar-q', ''); await fp.selectOption('#ar-g', 'being'); await fp.waitForTimeout(200);
const shownG = await fp.locator('tr[data-ar]:not([hidden])').evaluateAll(t => t.map(x => x.dataset.ar).sort().join());
await fp.selectOption('#ar-g', ''); await fp.selectOption('#ar-p', '0'); await fp.waitForTimeout(200);
const shownP = await fp.locator('tr[data-ar]:not([hidden])').evaluateAll(t => t.map(x => x.dataset.ar).join());
await fp.selectOption('#ar-p', '');
check('U1 search, gallery filter and publication filter narrow the list at once', shownQ === 1 && shownG === 'afive,atestacct' && shownP === 'atestacct', `${shownQ} | ${shownG} | ${shownP}`);
check('U2 no bulk bar until an artist is selected', await fp.locator('#gm-bulk').isHidden());
await fp.locator('input[data-gmpick="atwo"]').check(); await fp.locator('input[data-gmpick="afour"]').check();
await fp.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await fp.waitForTimeout(200);
{ const bb = await fp.locator('#gm-bulk').boundingBox(), vh = fp.viewportSize().height;
  check('U3 with artists selected, the bulk bar shows the count and stays on screen wherever the list is scrolled', !!bb && bb.y >= 0 && bb.y + bb.height <= vh && /2 selected/.test(await fp.locator('#gm-bulk-n').innerText()), JSON.stringify(bb)); }
await fp.selectOption('#gm-bulk-g', 'spaces'); await fp.locator('[data-gmbulk="place"]').click(); await fp.waitForTimeout(800);
check('M4 bulk: two artists placed in Spaces from the Artists screen, each keeping Contemporary', await states('atwo') === 'contemporary:live spaces:live being:none everyday:none'
  && await states('afour') === 'contemporary:live spaces:live being:none everyday:none' && /2 placed in Spaces/.test(await fp.locator('#gm-bulk-out').innerText()), await fp.locator('#gm-bulk-out').innerText());
await fp.locator('[data-gmclear]').click(); await fp.waitForTimeout(200); await fp.locator('input[data-gmpick="aone"]').check(); await fp.selectOption('#gm-bulk-g', 'contemporary'); await fp.locator('[data-gmbulk="remove"]').click(); await fp.waitForTimeout(800);
check('M5 bulk removal works for the Founding position 01 holder too, with no pop-up; position 01 stays theirs', await states('aone') === 'contemporary:withdrawn spaces:none being:none everyday:none'
  && /1 removed from Contemporary/.test(await fp.locator('#gm-bulk-out').innerText()) && (await db.prepare("SELECT artist_id FROM gallery_positions WHERE position = 1").first()).artist_id === 'aone', await fp.locator('#gm-bulk-out').innerText());

/* ---- G · the Galleries screen: direct placement, no invitation wording ---- */
await db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, updated_at)
  VALUES ('atwo','being','founder_approved','founder_invitation','f','2026-11-28T10:00:00.000Z','f','2026-11-28T10:00:00.000Z','2026-11-28T10:00:00.000Z')`).run();
await fp.goto(url + '/admin/galleries', { waitUntil: 'networkidle' }); await fp.waitForTimeout(600);
await fp.locator('.st-gm-tabs [data-g="being"]').click(); await fp.waitForTimeout(500);
const gtxt = (await fp.locator('#app').innerText()).replace(/\s+/g, ' ');
{ const hit = gtxt.match(/.{60}(Invite an artist|waiting for the artist|chooses whether to accept|artist’s acceptance|Offer for).{60}/i); if (hit) console.log('  HIT', hit[0]); }
check('G1 the Galleries screen no longer speaks of invitations or artist acceptance', !/Invite an artist|waiting for the artist|chooses whether to accept|artist’s acceptance|Offer for/i.test(gtxt) && /Add an artist to Being/i.test(gtxt) && /Placed at once/i.test(gtxt), gtxt.slice(0, 600));
await fp.locator('[data-m="place"][data-a="atwo"]').click(); await fp.waitForTimeout(800);
check('G2 an earlier pending invitation has a direct "Place now": live at once', (await states('atwo')).includes('being:live'), await states('atwo'));
await fp.selectOption('#gm-who', 'afour'); await fp.locator('[data-invite] button[type="submit"]').click(); await fp.waitForTimeout(800);
check('G3 "Add to Being" places the artist at once', (await states('afour')).includes('being:live'), await states('afour'));

/* ---- P · permissions and preservation ---- */
check('P1 an artist cannot use any founder control', [await call('POST', '/api/admin/artists/atwo/galleries/spaces/remove', 'two-synthetic@example.test'),
  await call('POST', '/api/admin/artists/afive/galleries/move', 'two-synthetic@example.test', { from: 'contemporary', to: 'spaces' }),
  await call('GET', '/api/admin/artists/atwo/galleries', 'two-synthetic@example.test')].every(x => x.s === 403));
check('P2 an artist cannot act on someone else’s record (accept refused: nothing to accept on their own)', (await artist('five-synthetic@example.test', 'spaces', 'accept')).s === 409);
check('P3 no email was sent by any membership action (artist or founder)', await mail() === mail0, `${mail0} → ${await mail()}`);
for (const [id] of [...ARTISTS, [TEST]]) check(`P4 ${id}: every record outside the gallery tables unchanged (account, agreement, Founding, works, images, enquiries, position…)`, await outsideGalleries(id) === keep[id]);

await ctx.close(); await fctx.close(); await browser.close(); await mf.dispose();
const ok = results.filter(Boolean).length;
console.log(`\nMEMBERSHIP ARTIST SIDE · ${results.length} checks, ${ok} passed, ${results.length - ok} failed`);
process.exit(ok === results.length ? 0 : 1);
