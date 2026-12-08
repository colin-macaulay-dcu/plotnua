// PROVE · PlotArt Studio · operational corrections (founder, 1 Dec 2026): artist statistics, View Studio for every artist,
// compact gallery status panels, display-only representative artwork. Synthetic artists only; local Miniflare.
//   node test/prove-studio-operational.mjs        (SHOTS=dir to keep screenshots)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished, artistRows } from './seed.mjs';
import { statements } from './sql.mjs';
const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { chromium } = require('playwright');

const HERE = new URL('..', import.meta.url).pathname;
const OUT = process.env.SHOTS || null;
const results = []; const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
console.log('PROVE · PlotArt Studio · operational corrections (1 Dec 2026)');
const TEST = 'atestacct', T = '2026-11-20T10:00:00.000Z';
const { mf, url, db } = await start({ port: 8891, env: { TEST_ARTIST_IDS: TEST } });
const call = async (method, path, email, body, headers = {}) => {
  const h = { 'X-Studio': '1', 'Content-Type': 'application/json', ...headers }; if (email) h['Cf-Access-Jwt-Assertion'] = token(email);
  const r = await mf.dispatchFetch(url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* */ } return { s: r.status, j, t };
};
const PIPE = { Authorization: 'Bearer ' + PIPELINE_TOKEN };

// Published: ann, ben, cai (available works); dex: every work sold (display-only); rex: every work reserved (never used).
for (const [i, n] of ['ann', 'ben', 'cai', 'dex', 'rex'].entries())
  await seedPublished(db, { id: 'a' + n, slug: n + '-test', email: n + '@example.test', name: n[0].toUpperCase() + n.slice(1) + ' Test', works: 2, number: i + 1 });
await seedPublished(db, { id: TEST, slug: 'test-account', email: 'test@example.test', name: 'Test Account', works: 1, number: 9 });
await db.prepare("UPDATE artists SET account_status='suspended' WHERE id=?").bind(TEST).run();
const setAvail = async (id, a) => {
  await db.prepare('UPDATE artworks SET availability = ? WHERE artist_id = ?').bind(a, id).run();
  const v = await db.prepare('SELECT snapshot FROM versions WHERE artist_id = ? AND version = 1').bind(id).first(), s = JSON.parse(v.snapshot);
  s.works.forEach(w => { w.availability = a; w.price_eur = null; });
  await db.prepare('UPDATE versions SET snapshot = ? WHERE artist_id = ? AND version = 1').bind(JSON.stringify(s), id).run();
};
await setAvail('adex', 'sold'); await setAvail('arex', 'reserved');
// Not yet published: Sue is setting up (signed in, one work saved, nothing submitted); Ivy was invited and hasn't signed in.
await db.prepare(`INSERT INTO artists (id, slug, email, display_name, founding, founding_number, practice, bio, account_status, created_at, updated_at)
  VALUES ('asue','sue-test','sue@example.test','Sue Test',1,7,'Painter','Sue Test is a synthetic artist still setting up.','active',?,?)`).bind(T, T).run();
await db.prepare(`INSERT INTO artworks (id, artist_id, slug, title, year, medium, h_cm, w_cm, price_eur, availability, description, ord, ai_involvement, archived, created_at, updated_at)
  VALUES ('wasue1','asue','draft-work','Draft Work',2026,'Oil on board',30,40,450,'available','A synthetic draft work.',1,'none',0,?,?)`).bind(T, T).run();
await db.prepare(`INSERT INTO artists (id, slug, email, display_name, founding, practice, account_status, created_at, updated_at)
  VALUES ('aivy','ivy-test','ivy@example.test','Ivy Test',0,'Printmaker','invited',?,?)`).bind(T, T).run();
for (const st of statements(readFileSync(HERE + 'migrations/0029_gallery_curation.sql', 'utf8'))) await db.prepare(st).run();

// Spaces: ann, ben, cai (available), dex (sold only), rex (reserved only); open it
for (const a of ['aann', 'aben', 'acai', 'adex', 'arex']) { const r = await call('POST', '/api/admin/galleries/spaces/members', FOUNDER, { artist_id: a }); if (r.s !== 200) console.log('  note: place', a, r.s, r.t.slice(0, 200)); }
const op = await call('POST', '/api/admin/galleries/spaces/status', FOUNDER, { status: 'open', confirm: 'OPEN SPACES', below_target: true });
check('S0 Spaces opens with a member who has an available work (the existing safeguard is unchanged)', op.s === 200, op.t);

// ---- 4. display-only representative artwork (API) ----
const view = async () => (await call('GET', '/api/admin/curation', FOUNDER)).j;
const SP = v => v.galleries.find(x => x.gallery_id === 'spaces');
let v = await view();
const row = (v_, id) => SP(v_).draft.find(r => r.artist_id === id);
check('D1 an artist with no available work (all sold) is shown with their first display-only work automatically, with no notice and no empty tile',
  row(v, 'adex') && row(v, 'adex').shown && row(v, 'adex').shown.artwork_id === 'wadex1' && !row(v, 'adex').notice && !row(v, 'adex').opening, JSON.stringify(row(v, 'adex')));
check('D2 reserved works are never used: an artist with only reserved works is listed by name only (no image), and the founder is told why',
  row(v, 'arex') && !row(v, 'arex').shown && /name only/.test(row(v, 'arex').notice || ''), JSON.stringify(row(v, 'arex')));
const pipe = async () => (await call('GET', '/api/pipeline/gallery-curation', null, undefined, PIPE)).j;
let p = await pipe(); const pS = p.galleries.find(x => x.gallery === 'spaces');
check('D3 the website is told the display-only work itself for that artist; availability is not changed anywhere',
  pS.rest.some(x => x.artist === 'dex-test' && x.work === 'wadex1') && (await db.prepare("SELECT COUNT(*) n FROM artworks WHERE artist_id='adex' AND availability='sold'").first()).n === 2,
  JSON.stringify(pS));
const order = SP(v).draft.filter(r => !r.hidden).map(r => r.artist_id);
const items = (over = {}) => order.map(id => ({ artist_id: id, artwork_id: id in over ? over[id] : (row(v, id).opening ? row(v, id).artwork_id : null) }));
const before = JSON.stringify(await artistRows(db, 'adex'));
let r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: items({ adex: 'wadex2' }) });
v = r.j && r.j.galleries ? r.j : await view();
check('D4 the founder can choose a display-only work (places 4+) for an artist with no available work; saved as a private draft only',
  r.s === 200 && row(v, 'adex').artwork_id === 'wadex2' && row(v, 'adex').shown && row(v, 'adex').shown.artwork_id === 'wadex2', r.t);
// ann: one available work (waann1) and one sold (waann2): an artist WITH available work
await db.prepare("UPDATE artworks SET availability='sold' WHERE id='waann2'").run();
const s2 = await db.prepare("SELECT snapshot FROM versions WHERE artist_id='aann'").first(), j2 = JSON.parse(s2.snapshot); j2.works.find(w => w.id === 'waann2').availability = 'sold';
await db.prepare("UPDATE versions SET snapshot=? WHERE artist_id='aann'").bind(JSON.stringify(j2)).run();
// the founder's own arrangement: opening dex (sold), ann (sold choice), cai; then ben, rex
const ARR = (o = {}) => [['adex', 'wadex1'], ['aann', 'waann2'], ['acai', 'wacai1'], ['aben', 'waben1'], ['arex', null]]
  .map(([a, w]) => ({ artist_id: a, artwork_id: a in o ? o[a].w : w, ...(o[a] && o[a].d ? { display: true } : {}) }));
await db.prepare('DROP TABLE IF EXISTS gallery_display_choices').run();   // as in production before migration 0037 runs
r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: ARR({ adex: { w: 'wadex1', d: true }, aann: { w: 'waann2', d: true } }) });
check('D5 before the Studio update that records display choices (migration 0037) a deliberate display choice is refused plainly, never saved as something else',
  r.s === 503 && /0037/.test(r.t), `${r.s} ${r.t.slice(0, 200)}`);
for (const st of statements(readFileSync(HERE + 'migrations/0037_gallery_display_choices.sql', 'utf8'))) await db.prepare(st).run();
r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: ARR() });
check('D6 AUTOMATIC / non-deliberate: a sold work sent without the founder’s display choice is still refused in the opening row (available first, unchanged)',
  r.s === 409 && /opening row/.test(r.t), `${r.s} ${r.t.slice(0, 200)}`);
const r6b = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: [['aann', 'waann1'], ['acai', 'wacai1'], ['aben', 'waben1'], ['adex', null], ['arex', null]]
  .map(([a, w]) => ({ artist_id: a, artwork_id: w })) });
const r6d = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: [['acai', 'wacai1'], ['aben', 'waben1'], ['adex', 'wadex1', 1], ['aann', 'waann2'], ['arex', null]]
  .map(([a, w, d]) => ({ artist_id: a, artwork_id: w, ...(d ? { display: true } : {}) })) });
check('D6b places 4+: a sold work for an artist WITH available work, sent without the founder’s display choice, is still refused (automatic rule unchanged)',
  r6b.s === 200 && r6d.s === 409 && /isn’t available/.test(r6d.t), `${r6b.s} ${r6d.s} ${r6d.t.slice(0, 200)}`);
// DELIBERATE founder curation: any display-only work, any place, whatever else the artist has
const sold0 = JSON.stringify((await db.prepare("SELECT id, availability, price_eur FROM artworks ORDER BY id").all()).results);
r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: ARR({ adex: { w: 'wadex1', d: true }, aann: { w: 'waann2', d: true } }) });
v = r.j && r.j.galleries ? r.j : await view();
check('D8 DELIBERATE: the founder chooses sold works for the opening row (one for an artist who HAS available work); saved as her display choices, shown, no notice',
  r.s === 200 && row(v, 'adex').opening && row(v, 'adex').display_choice && row(v, 'adex').shown && row(v, 'adex').shown.artwork_id === 'wadex1'
  && row(v, 'aann').opening && row(v, 'aann').display_choice && row(v, 'aann').shown && row(v, 'aann').shown.artwork_id === 'waann2' && !row(v, 'aann').notice, r.t.slice(0, 300));
const r9 = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: [['acai', 'wacai1'], ['aben', 'waben1'], ['adex', 'wadex1', 1], ['aann', 'waann2', 1], ['arex', null]]
  .map(([a, w, d]) => ({ artist_id: a, artwork_id: w, ...(d ? { display: true } : {}) })) });
const v9 = r9.j && r9.j.galleries ? r9.j : await view();
check('D9 DELIBERATE in places 4+: a sold work chosen for an artist who has available work is shown (not replaced by their available work)',
  r9.s === 200 && row(v9, 'aann').display_choice && row(v9, 'aann').shown && row(v9, 'aann').shown.artwork_id === 'waann2' && !row(v9, 'aann').notice, r9.t.slice(0, 300));
r = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: ARR({ adex: { w: 'wadex1', d: true }, aann: { w: 'waann2', d: true } }) });
const pub = await call('POST', '/api/admin/curation/spaces/publish', FOUNDER, {});
p = await pipe(); const pS2 = p.galleries.find(x => x.gallery === 'spaces');
check('D10 published: the website is told the deliberate display choices (opening row included) and marks them as such; the available choice is unmarked',
  pub.s === 200 && JSON.stringify(pS2.opening.map(o => [o.artist, o.work, !!o.display])) === JSON.stringify([['dex-test', 'wadex1', true], ['ann-test', 'waann2', true], ['cai-test', 'wacai1', false]])
  && pS2.rest.some(x => x.artist === 'ben-test' && x.work === 'waben1' && !x.display), `${pub.s} ${JSON.stringify(pS2)}`);
// an AVAILABLE choice that later sells is not deliberate: the existing automatic fallback applies
await db.prepare("UPDATE artworks SET availability='sold' WHERE id='waben1'").run();
const s3 = await db.prepare("SELECT snapshot FROM versions WHERE artist_id='aben'").first(), j3 = JSON.parse(s3.snapshot); j3.works.find(w => w.id === 'waben1').availability = 'sold';
await db.prepare("UPDATE versions SET snapshot=? WHERE artist_id='aben'").bind(JSON.stringify(j3)).run();
p = await pipe(); const pS3 = p.galleries.find(x => x.gallery === 'spaces');
const pubRow = (await view()).galleries.find(x => x.gallery_id === 'spaces').published.find(x => x.artist_id === 'aben');
check('D11 a work chosen while available that then sells falls back automatically to the artist’s first available work, and the founder is told; deliberate choices stay',
  pS3.rest.some(x => x.artist === 'ben-test' && x.work === 'waben2' && !x.display) && /showing/.test(pubRow.notice || '')
  && pS3.opening.some(o => o.artist === 'ann-test' && o.work === 'waann2' && o.display), `${JSON.stringify(pS3)} ${JSON.stringify(pubRow)}`);
await db.prepare("UPDATE artworks SET availability='available' WHERE id='waben1'").run();
j3.works.find(w => w.id === 'waben1').availability = 'available';
await db.prepare("UPDATE versions SET snapshot=? WHERE artist_id='aben'").bind(JSON.stringify(j3)).run();
const sold1 = JSON.stringify((await db.prepare("SELECT id, availability, price_eur FROM artworks ORDER BY id").all()).results);
check('D12 curation never changes availability or price: the sold works stay sold, without price; the available work stays available',
  sold0 === sold1 && (await db.prepare("SELECT availability a, price_eur p FROM artworks WHERE id='waann2'").first()).a === 'sold'
  && (await db.prepare("SELECT availability a FROM artworks WHERE id='waann1'").first()).a === 'available', `${sold0.length} ${sold1.length}`);
check('D7 nothing about the display-only artist changed (artworks, images, versions, queue)', JSON.stringify(await artistRows(db, 'adex')) === before);

// ---- 2. View Studio (founder read-only preview of the saved draft) ----
const mail0 = (await db.prepare('SELECT COUNT(*) n FROM mail_capture').first()).n;
const sue0 = JSON.stringify(await artistRows(db, 'asue'));
const pv = await call('GET', '/admin/preview/d-asue/index.html', FOUNDER);
check('V1 View Studio opens an unpublished artist’s saved Studio before anything is submitted: marked unpublished and read-only, with progress and every saved work (title, price, availability, photos), even one without a photograph yet',
  pv.s === 200 && /Unpublished draft, not live/.test(pv.t) && /read-only, founder only/.test(pv.t) && /Setting up/.test(pv.t) && /1 work saved/.test(pv.t)
  && /Sue Test/.test(pv.t) && /Works saved: Draft Work \(€450, available, 0 photos\)/.test(pv.t), pv.t.slice(0, 600));
check('V2 viewing changes nothing: no publication, no email, no change to the artist’s content; only an audit line',
  JSON.stringify(await artistRows(db, 'asue')) === sue0 && (await db.prepare('SELECT COUNT(*) n FROM mail_capture').first()).n === mail0
  && (await db.prepare("SELECT COUNT(*) n FROM audit WHERE artist_id='asue' AND action='draft_preview_viewed'").first()).n === 1
  && (await db.prepare("SELECT COUNT(*) n FROM submissions WHERE artist_id='asue'").first()).n === 0);
const post = await call('POST', '/admin/preview/d-asue/index.html', FOUNDER);
const art = await call('GET', '/admin/preview/d-asue/index.html', 'sue@example.test');
check('V3 founder only and GET only: an artist cannot open it, and nothing can be posted to it', post.s === 404 && art.s !== 200, `${post.s} ${art.s}`);

// ---- 1 & 3 in the founder's browser ----
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': token(FOUNDER) } });
const pg = await ctx.newPage(); pg.on('dialog', d => d.accept());
const errs = []; pg.on('pageerror', e => errs.push(String(e)));
await pg.goto(url + '/admin', { waitUntil: 'networkidle' }); await pg.waitForSelector('.st-kpis--pop');
const kpi = async lab => Number(await pg.locator('.st-kpis--pop .st-kpi', { hasText: lab }).locator('b').first().innerText());
const kp = { total: await kpi('Total artists'), pub: await kpi('Published artists'), un: await kpi('Not yet published'), f: await kpi('Founding Artists') };
const body = await pg.locator('main').innerText();
check('A1 artist counters from live data, test account excluded: 7 total, 5 published, 2 not yet published (1 setting up, 1 not signed in), 6 Founding Artists',
  kp.total === 7 && kp.pub === 5 && kp.un === 2 && kp.f === 6 && /1 setting up · 1 not signed in yet/.test(body), JSON.stringify(kp));
check('A2 “galleries live” is renamed “Published artists”; the workflow counters stay separate', !/galleries live/i.test(body) && /Published artists/.test(body)
  && await pg.locator('.st-kpis').first().locator('.st-kpi').count() === 3 && /to review/.test(await pg.locator('.st-kpis').first().innerText()));
const shown = async () => pg.locator('tr[data-ar]:not([hidden])').count();
await pg.locator('[data-arset="unpub"]').click(); const nUn = await shown();
await pg.locator('[data-arset="founding"]').click(); const nF = await shown();
await pg.locator('[data-arset="pub"]').click(); const nP = await shown();
await pg.locator('[data-arset="all"]').click(); const nA = await shown();
check('A3 each counter filters the artist list to exactly that population', nUn === 2 && nF === 6 && nP === 5 && nA === 8, JSON.stringify({ nUn, nF, nP, nA }));
const views = await pg.locator('tr[data-ar] a.st-ar-view').count();
const visible = await pg.locator('tr[data-ar="asue"] a.st-ar-view').isVisible();
const href = await pg.locator('tr[data-ar="asue"] a.st-ar-view').getAttribute('href');
check('A4 a visible View Studio button on every artist row (not inside Actions), including artists still setting up',
  views === 8 && visible && href === '/admin/preview/d-asue/index.html' && await pg.locator('details.st-ar-more a.st-ar-view').count() === 0, `${views} ${visible} ${href}`);
const remove = pg.locator(`tr[data-ar="${TEST}"] button.st-ar-remove[data-act="unpublish"]`);
check('A5 a suspended artist who is still live has a visible “Remove from website” button outside Actions, with an explicit explanation that the Studio stays suspended',
  await remove.isVisible() && await remove.innerText() === 'Remove from website' && /account will stay suspended/i.test(await remove.getAttribute('data-confirm') || '')
  && await pg.locator(`tr[data-ar="${TEST}"] details.st-ar-more button[data-act="unpublish"]`).count() === 0
  && /Click a gallery name.*add or remove/i.test(await pg.locator('.st-ar-help').innerText()));
const activeArchive = await call('POST', '/api/admin/artists/asue/archive', FOUNDER);
await call('POST', '/api/admin/artists/asue/suspend', FOUNDER);
await pg.reload({ waitUntil: 'networkidle' });
const sueActions = pg.locator('tr[data-ar="asue"] details.st-ar-more');
await sueActions.locator('summary').click();
const archive = sueActions.locator('button[data-act="archive"]');
const archiveSafe = await archive.isVisible() && /account, Studio, artworks, agreements and history will be kept/i.test(await archive.getAttribute('data-confirm') || '');
await archive.click();
await pg.waitForFunction(() => document.querySelector('tr[data-ar="asue"]')?.hidden === true);
const archivedValue = (await db.prepare("SELECT COUNT(*) n FROM review_desk_archives WHERE artist_id='asue'").first()).n;
const archivedKpi = pg.locator('[data-arset="archived"]');
await archivedKpi.click();
const archivedVisible = await pg.locator('tr[data-ar="asue"]').isVisible();
await pg.locator('tr[data-ar="asue"] details.st-ar-more summary').click();
const restore = pg.locator('tr[data-ar="asue"] button[data-act="restore"]');
const restoreVisible = await restore.isVisible();
await restore.click();
await pg.waitForFunction(() => document.querySelector('tr[data-ar="asue"]')?.hidden === false);
const restoredValue = (await db.prepare("SELECT COUNT(*) n FROM review_desk_archives WHERE artist_id='asue'").first()).n;
check('A6 an active artist cannot be archived; an inactive, unpublished artist can be hidden from the Review Desk without deletion and restored from Archived artists',
  activeArchive.s === 409 && /Suspend this artist/.test(activeArchive.t) && archiveSafe && archivedValue === 1 && archivedVisible && restoreVisible && restoredValue === 0,
  JSON.stringify({ activeArchive: activeArchive.s, archiveSafe, archivedValue, archivedVisible, restoreVisible, restoredValue }));
if (OUT) await pg.screenshot({ path: `${OUT}/desk.png`, fullPage: false });

await pg.goto(url + '/admin/galleries', { waitUntil: 'networkidle' });
await pg.locator('.st-gm-tabs button[data-g="spaces"]').click(); await pg.waitForTimeout(600);
const card = pg.locator('.st-gm-status'), ct = await card.innerText();
check('G1 the Spaces panel is compact: no targets, progress bars, target fields or Save targets; actual counts instead',
  !/target/i.test(ct) && await card.locator('input, .st-gm-meter, form').count() === 0 && /5\s*members/.test(ct) && /5\s*published artists/.test(ct)
  && /0\s*not yet published/.test(ct) && /published works/.test(ct), ct);
check('G2 the existing status controls are kept (Pause, Back to preparation)', /Pause/.test(ct) && /Back to preparation/.test(ct), ct);
const cu = await pg.locator('.st-cu').innerText();
check('G3 Curate names the display-only work plainly and never draws an empty tile (name only for the artist with no usable photograph)',
  /Sold · display only/.test(cu) && /Name only/.test(cu) && await pg.locator('.st-cu .st-gm-noimg').count() === 0, cu.slice(0, 800));
// the founder's own workflow in Curate: Ann (opening place 2) has an available and a sold work; choose, switch, save
const reset = await call('PUT', '/api/admin/curation/spaces', FOUNDER, { items: ARR({ aann: { w: 'waann1' }, adex: { w: 'wadex1', d: true } }) });
await pg.reload({ waitUntil: 'networkidle' }); await pg.locator('.st-gm-tabs button[data-g="spaces"]').click(); await pg.waitForTimeout(600);
const annRow = pg.locator('.st-cu-list > li').nth(1);
const annNote0 = await annRow.innerText();
await annRow.locator('button.st-btn[data-cu="pick"]').click(); await pg.waitForTimeout(300);
const pickTxt = await pg.locator('.st-cu-pick').innerText();
await pg.locator('.st-cu-pick button[data-w="waann1"]').click(); await pg.waitForTimeout(200);
const annNote1 = await pg.locator('.st-cu-list > li').nth(1).innerText();
await pg.locator('.st-cu-list > li').nth(1).locator('button.st-btn[data-cu="pick"]').click(); await pg.waitForTimeout(300);
await pg.locator('.st-cu-pick button[data-w="waann2"]').click(); await pg.waitForTimeout(200);
const annNote2 = await pg.locator('.st-cu-list > li').nth(1).innerText();
await pg.locator('[data-cu-save]').click(); await pg.waitForTimeout(1200);
const saveTxt = await pg.locator('.st-cu-save').innerText();
const vG = await view(), annD = SP(vG).draft.find(r => r.artist_id === 'aann');
check('G3b Curate: in the opening row the founder is offered the artist’s sold work beside the available one, labelled display only; choosing it saves her display choice, choosing the available work clears it',
  reset.s === 200 && !/Your curatorial choice/.test(annNote0) && /Sold · display only/.test(pickTxt) && !/Your curatorial choice/.test(annNote1) && /Your curatorial choice/.test(annNote2)
  && /matches the published|differs from the published/.test(saveTxt)
  && annD.position === 2 && annD.artwork_id === 'waann2' && annD.display_choice === true, JSON.stringify({ reset: reset.s, saveTxt, annNote0: annNote0.slice(0, 200), pickTxt: pickTxt.slice(0, 200), annNote1: annNote1.slice(0, 200), annD }));
if (OUT) { await card.screenshot({ path: `${OUT}/spaces-status.png` }); await pg.locator('.st-cu').screenshot({ path: `${OUT}/spaces-curate.png` }); }
await pg.locator('.st-gm-tabs button[data-g="contemporary"]').click(); await pg.waitForTimeout(500);
const cc = await pg.locator('.st-gm-status').innerText();
check('G4 Contemporary shows the same actual counts', /members/.test(cc) && /published artists/.test(cc) && /published works/.test(cc) && !/target/i.test(cc), cc);
check('G5 no script errors on the Review desk or Galleries', !errs.length, errs.join(' | '));
await b.close(); await mf.dispose();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
