// PROVE · Opportunities recorded by the founder on an artist's behalf are hidden until the artist confirms (decision D6,
// 5 Dec 2026). Local only: an in-memory SQLite database (node:sqlite) built from schema.sql stands in for D1, with
// synthetic artists, and the Worker's own fetch handler is called directly (W1-W6). Nothing here touches Cloudflare or
// any real record. Needs no Miniflare or browser:
//   node test/prove-opportunities-founder-recorded.mjs
// The browser-level Review Desk and Studio checks live in prove-opportunities-public.mjs (F1-F7).
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPairSync, createSign, randomUUID } from 'node:crypto';
import { statements } from './sql.mjs';
import { seedPublished } from './seed.mjs';
import Worker from '../src/index.js';
import * as L from '../src/lib.js';
import * as R from '../src/opportunities-rules.js';
import * as O from '../src/opportunities.js';

const results = [];
const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 600)}]` : ''}`); };
const HERE = new URL('..', import.meta.url).pathname;

/* A minimal D1 stand-in: prepare(sql).bind(...).first() / .all() / .run(), as the Studio modules use them. */
const sq = new DatabaseSync(':memory:');
for (const s of statements(readFileSync(HERE + 'schema.sql', 'utf8'))) sq.exec(s);
const stmt = (sql, b = []) => ({
  bind: (...v) => stmt(sql, v),
  first: async () => sq.prepare(sql).get(...b) ?? null,
  all: async () => ({ results: sq.prepare(sql).all(...b) }),
  run: async () => { const r = sq.prepare(sql).run(...b); return { meta: { changes: Number(r.changes) } }; },
});
const DB = { prepare: sql => stmt(sql), batch: async list => { const out = []; for (const x of list) out.push(await x.run()); return out; } };
const env = { DB };
const q1 = (sql, ...b) => sq.prepare(sql).get(...b);

const T0 = '2026-11-14T10:00:00.000Z', T1 = '2026-11-16T21:58:30.000Z';
const artist = (id, name) => sq.prepare(`INSERT INTO artists (id, slug, email, display_name, founding, account_status, created_at, updated_at) VALUES (?,?,?,?,0,'active',?,?)`)
  .run(id, `${id}-test`, `${id}@example.test`, name, T0, T0);
const answer = (id, interests, pub = null, notice = null) => sq.prepare(`INSERT INTO artist_opportunities (artist_id, interests, artwork_county, transport, coverage_mode, coverage_counties,
  practical_note, care_condition, created_at, updated_at, updated_by, public_display, public_decided_at, public_notice) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
  .run(id, JSON.stringify(interests), 'Cork', '["courier"]', 'anywhere', '[]', 'Private practical note', 1, T0, T0, `${id}@example.test`, pub, pub === null ? null : T1, notice);
const raw = id => q1('SELECT * FROM artist_opportunities WHERE artist_id = ?', id);
const me = id => ({ id, email: `${id}@example.test` });

try {
console.log('PROVE · founder-recorded opportunities hidden until the artist confirms (D6)');
artist('afr', 'Fiona Recorded'); artist('ash', 'Sean Shown'); artist('apr', 'Paula Private'); artist('aun', 'Una Undecided'); artist('afr2', 'Frank Recorded');
answer('afr', ['exhibitions', 'living_gallery', 'commissions', 'talks'], 1, R.FOUNDER_NOTICE);   // recorded by the founder, 16 Nov
answer('afr2', ['art_for_hire', 'venues'], 1, R.FOUNDER_NOTICE);
answer('ash', ['exhibitions', 'art_for_hire'], 1, R.PUBLIC_NOTICE);                              // the artist's own tick
answer('apr', ['living_gallery'], 0, R.PUBLIC_NOTICE);                                           // the artist kept it private
answer('aun', ['mobile_gallery']);                                                               // answered before 0015, not decided
const before = raw('afr');

/* ---- rules */
check('R1 a founder-recorded display shows nothing; the artist’s own choice still shows exactly as before',
  R.publicKeys({ interests: ['exhibitions'], public_display: true, public_notice: R.FOUNDER_NOTICE }).length === 0
  && JSON.stringify(R.publicKeys({ interests: ['exhibitions', 'talks'], public_display: true, public_notice: R.PUBLIC_NOTICE })) === '["exhibitions","talks"]'
  && R.publicKeys({ interests: ['exhibitions'], public_display: false, public_notice: R.PUBLIC_NOTICE }).length === 0);
check('R2 its state reads "undecided" (never "shown"); a raw database row (1) and a parsed record are both recognised',
  R.publicState({ interests: ['talks'], public_display: true, public_notice: R.FOUNDER_NOTICE }) === 'undecided'
  && R.founderRecorded({ public_display: 1, public_notice: R.FOUNDER_NOTICE }) && !R.founderRecorded({ public_display: 1, public_notice: R.PUBLIC_NOTICE })
  && !R.founderRecorded({ public_display: 0, public_notice: R.FOUNDER_NOTICE }) && !R.founderRecorded(null));

/* ---- what leaves the Studio */
check('P1 publicFor (the only Opportunities data a gallery snapshot carries) is empty for founder-recorded artists',
  (await O.publicFor(env, 'afr')).length === 0 && (await O.publicFor(env, 'afr2')).length === 0);
check('P2 unchanged for everyone else: the artist’s own "show" still shows, "private" and "not decided" show nothing',
  JSON.stringify(await O.publicFor(env, 'ash')) === '["exhibitions","art_for_hire"]' && (await O.publicFor(env, 'apr')).length === 0 && (await O.publicFor(env, 'aun')).length === 0);
const snapLive = { artist: { slug: 'afr-test', display_name: 'Fiona Recorded', open_to: ['exhibitions', 'living_gallery', 'commissions', 'talks'] }, works: [] };
const snapNow = { artist: { slug: 'afr-test', display_name: 'Fiona Recorded', open_to: await O.publicFor(env, 'afr') }, works: [] };
const next = L.applyInstant(snapLive, snapNow);
check('P3 the instant update built from the live gallery drops open_to and nothing else', !('open_to' in next.artist) && next.artist.display_name === 'Fiona Recorded'
  && JSON.stringify({ ...snapLive.artist, open_to: undefined }) === JSON.stringify({ ...next.artist, open_to: undefined }), JSON.stringify(next.artist));

/* ---- the stored record is never rewritten */
check('K1 reading it changes nothing: every column of the founder-recorded row is exactly as stored (audit evidence kept)',
  JSON.stringify(raw('afr')) === JSON.stringify(before));
check('K2 founderRecordedIds lists exactly the founder-recorded artists (the Review Desk withdrawal)', JSON.stringify(await O.founderRecordedIds(env)) === '["afr","afr2"]');

/* ---- the artist is asked in Studio, one click, answers preserved */
check('A1 the dashboard asks the founder-recorded artist to confirm (status "confirm"), like any answer saved before 0015',
  (await O.status(env, me('afr'))) === 'confirm' && (await O.status(env, me('aun'))) === 'confirm' && (await O.status(env, me('ash'))) === 'answered' && (await O.status(env, me('apr'))) === 'answered');
const av = await O.artistView(env, me('afr'));
check('A2 the Studio sees "not decided" (public_display null), so its one-click card appears, and nothing is listed as shown',
  av.saved.public_display === null && av.saved.founder_recorded === true && av.shown.length === 0 && av.options.public && av.options.public.yes === 'Yes, show them');
check('A3 the confirmation offers no preselected choice: two buttons, and the commissions box (unticked) is separate',
  !/checked/.test(JSON.stringify(av.options.public)) && av.options.public.no === 'Keep them private');
let r = await O.setVisibility(env, me('afr'), true);
const aud = q1("SELECT * FROM audit WHERE action='opportunities_shown' AND artist_id='afr'");
const after = raw('afr');
check('A4 one click "Yes, show them" records the artist’s own choice under the Studio notice; answers kept exactly',
  after.public_display === 1 && after.public_notice === R.PUBLIC_NOTICE && after.interests === before.interests && after.practical_note === before.practical_note
  && after.care_condition === before.care_condition && JSON.stringify(r.shown) === '["exhibitions","living_gallery","commissions","talks"]' && r.changed === true
  && aud && JSON.parse(aud.detail).before === null && JSON.parse(aud.detail).founder_recorded_before === true, JSON.stringify([after, aud]));
check('A5 once the artist has chosen, it shows again and is no longer founder-recorded', (await O.publicFor(env, 'afr')).length === 4 && JSON.stringify(await O.founderRecordedIds(env)) === '["afr2"]');
r = await O.setVisibility(env, me('afr2'), false);
check('A6 "Keep them private" works the same way (0, Studio notice, nothing shown)', raw('afr2').public_display === 0 && raw('afr2').public_notice === R.PUBLIC_NOTICE
  && (await O.publicFor(env, 'afr2')).length === 0 && (await O.founderRecordedIds(env)).length === 0);
const oc = q1("SELECT open_for_commissions FROM artists WHERE id='afr'").open_for_commissions;
check('A7 "Open for commissions" is never switched on by any of this', oc === 0);

/* ---- the founder can no longer record agreement */
artist('aun2', 'Ula Undecided'); answer('aun2', ['talks']);
let st = 0, msg = ''; try { await O.founderConfirm(env, 'founder@example.test', { artist_id: 'aun', interests: ['mobile_gallery'], confirm: true }); } catch (e) { st = e.status; msg = e.message; }
check('F1 the founder confirmation is refused (410) and changes nothing', st === 410 && /PlotArt Studio/.test(msg) && raw('aun').public_display === null
  && !q1("SELECT 1 AS x FROM audit WHERE action='opportunities_shown_founder_confirmed'"));

/* ---- adminView */
artist('afr3', 'Fern Recorded'); answer('afr3', ['exhibitions'], 1, R.FOUNDER_NOTICE);
const v = await O.adminView(env);
const it = v.items.find(i => i.id === 'afr3');
check('D1 the Review Desk counts it as "not confirmed yet", flags it as founder-recorded, and never as shown',
  v.totals.founder_recorded === 1 && it.prefs.public_display === null && it.prefs.founder_recorded === true && v.totals.shown === 2 && v.totals.undecided >= 2, JSON.stringify(v.totals));

/* ---- the Worker itself (its fetch handler, signed-in founder and artist, local Access keys) */
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const TEAM = 'https://plotnua-test.cloudflareaccess.com', AUD = 'test-aud', FOUNDER = 'founder@plotnua.invalid';
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
const b64u = x => Buffer.from(x).toString('base64url');
const token = email => { const t = Math.floor(Date.now() / 1000), h = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' }));
  const p = b64u(JSON.stringify({ aud: [AUD], iss: TEAM, email, sub: randomUUID(), iat: t, exp: t + 3600, type: 'app' }));
  const sg = createSign('RSA-SHA256'); sg.update(h + '.' + p); return `${h}.${p}.${b64u(sg.sign(privateKey))}`; };
const wenv = { DB, ENVIRONMENT: 'local', MAILER: 'capture', ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, ACCESS_JWKS_JSON: JSON.stringify({ keys: [jwk] }),
  FOUNDER_EMAILS: FOUNDER, INSTANT_AUTOPUBLISH: 'false', PIPELINE_TOKEN: 'test-pipeline' };
const call = async (method, path, email, body) => {
  const res = await Worker.fetch(new Request('http://studio.local' + path, { method, headers: { 'Cf-Access-Jwt-Assertion': token(email), 'X-Studio': '1', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body) }), wenv, { waitUntil() {}, passThroughOnException() {} });
  const t = await res.text(); let j = null; try { j = JSON.parse(t); } catch { /* html */ } return { s: res.status, j, t };
};
const FW = 'fw-test@example.test';
await seedPublished(DB, { id: 'afw', slug: 'fw-test', email: FW, name: 'Fran Website', works: 2, number: 9 });
answer('afw', ['exhibitions', 'living_gallery', 'commissions']);
await call('PUT', '/api/opportunities/visibility', FW, { show: true });                        // on the website once (an instant version with open_to) ...
sq.prepare('UPDATE artist_opportunities SET public_notice = ? WHERE artist_id = ?').run(R.FOUNDER_NOTICE, 'afw');   // ... as the founder's record of 16 Nov
const versions = () => sq.prepare('SELECT * FROM versions WHERE artist_id = ? ORDER BY version').all('afw');
const lastSnap = () => { const v = versions(); return JSON.parse(v[v.length - 1].snapshot); };
const wBefore = raw('afw'), nBefore = versions().length;
check('W0 set-up: the gallery’s newest version carries open_to (as the website does today)', JSON.stringify(lastSnap().artist.open_to) === '["exhibitions","living_gallery","commissions"]');
check('W1 the artist’s dashboard asks them to confirm; the Studio shows nothing as public', (await call('GET', '/api/me', FW)).j.opportunities === 'confirm'
  && (await call('GET', '/api/opportunities', FW)).j.shown.length === 0);
r = await call('POST', '/api/admin/opportunities/confirm', FOUNDER, { artist_id: 'aun2', interests: ['talks'], confirm: true });
const rA = await call('POST', '/api/admin/opportunities/confirm', FW, { artist_id: 'afw', interests: [], confirm: true });
check('W2 the founder confirmation route is refused (410; the artist 403) and changes nothing', r.s === 410 && rA.s === 403 && raw('aun2').public_display === null, JSON.stringify([r.s, rA.s]));
const wA = await call('POST', '/api/admin/opportunities/withdraw-founder-recorded', FW, {});
const wF = await call('POST', '/api/admin/opportunities/withdraw-founder-recorded', FOUNDER, {});
const snap = lastSnap();
check('W3 only the founder can send the withdrawal; it adds ONE instant version for the founder-recorded gallery, without open_to, works unchanged',
  wA.s === 403 && wF.s === 200 && wF.j.items.some(x => x.artist_id === 'afw' && x.instant_version === nBefore + 1) && versions().length === nBefore + 1
  && !('open_to' in snap.artist) && snap.works.length === 2 && versions()[versions().length - 1].source === 'instant', JSON.stringify([wA.s, wF.s, wF.j, snap.artist]));
check('W4 the stored record is untouched and the withdrawal is audited (counts only)', JSON.stringify(raw('afw')) === JSON.stringify(wBefore)
  && q1("SELECT 1 AS x FROM audit WHERE action = 'opportunities_founder_recorded_withdrawn'"));
const wF2 = await call('POST', '/api/admin/opportunities/withdraw-founder-recorded', FOUNDER, {});
check('W5 repeating it changes nothing (no further version)', wF2.s === 200 && wF2.j.items.find(x => x.artist_id === 'afw').instant_version === null && versions().length === nBefore + 1);
r = await call('PUT', '/api/opportunities/visibility', FW, { show: true });
check('W6 the artist’s own one click puts open_to back (Studio notice), and "Open for commissions" is not switched on without its own tick',
  r.s === 200 && raw('afw').public_notice === R.PUBLIC_NOTICE && JSON.stringify(lastSnap().artist.open_to) === '["exhibitions","living_gallery","commissions"]'
  && r.j.commissions_switched_on === false && q1("SELECT open_for_commissions AS c FROM artists WHERE id = 'afw'").c === 0, JSON.stringify(r.j));

/* ---- source guards (the Worker route and the Review Desk) */
const IDX = readFileSync(HERE + 'src/index.js', 'utf8'), ADM = readFileSync(HERE + 'ui/admin.js', 'utf8'), ASSETS = readFileSync(HERE + 'src/assets.js', 'utf8');
check('G1 the confirm route only refuses; the withdrawal route sends instant updates for founder-recorded artists only',
  /opportunities\/confirm' && m === 'POST'\) await O\.founderConfirm\(\);/.test(IDX) && /withdraw-founder-recorded[\s\S]{0,300}O\.founderRecordedIds\(env\)[\s\S]{0,300}instant\(env, artist, me\.email, 'opportunities_hidden_until_artist_confirms'\)/.test(IDX));
check('G2 the Review Desk no longer offers "I personally obtained …" and labels these as waiting for the artist',
  !/I personally obtained/.test(ADM) && !/data-fcgo/.test(ADM) && /waiting for the artist to confirm in Studio/.test(ADM) && /withdraw-founder-recorded/.test(ADM));
check('G3 the served Review Desk bundle (src/assets.js) carries the same change', !/I personally obtained/.test(ASSETS) && /waiting for the artist to confirm in Studio/.test(ASSETS));
} catch (e) { console.error(e); results.push(false); }
const fail = results.filter(x => !x).length;
console.log(`\n${results.length - fail}/${results.length} checks passed`);
process.exit(fail ? 1 : 0);
