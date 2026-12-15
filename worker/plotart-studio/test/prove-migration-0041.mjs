// PROVE · PlotArt Studio · migration 0041 (Everyday, the fourth permanent gallery) on the production schema (everything up to
// 0040) with synthetic artists and records in all ten gallery tables. Local Miniflare (workerd's SQLite) only.
//   node test/prove-migration-0041.mjs
// The migration runs as ONE batch (a transaction), as D1's import API runs a --file migration in production.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';
const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { Miniflare } = require('miniflare');

const HERE = new URL('..', import.meta.url).pathname;
const results = []; const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
const FILE = HERE + 'migrations/0041_everyday_gallery.sql', MIG = readFileSync(FILE, 'utf8');
console.log('PROVE · migration 0041 · SHA-256 ' + createHash('sha256').update(readFileSync(FILE)).digest('hex'));
const BASE_REF = process.env.BASE_REF || 'origin/main';
const base = execFileSync('git', ['-C', HERE, 'show', `${BASE_REF}:worker/plotart-studio/schema.sql`], { encoding: 'utf8' });
check('M0 the baseline schema has the three galleries and not Everyday', /gallery_display_choices/.test(base) && !/'everyday'/.test(base));

const TEN = ['gallery_settings', 'gallery_memberships', 'artwork_placements', 'gallery_order', 'gallery_features', 'image_use_requests',
  'image_use_consents', 'gallery_showcase', 'gallery_curation', 'gallery_display_choices'];
const TRIGGERS = ['gallery_curation_artist_insert', 'gallery_curation_artist_update', 'gallery_curation_once', 'gallery_showcase_artist_insert', 'gallery_showcase_artist_update'];
const T = '2026-11-20T10:00:00.000Z', T2 = '2026-12-01T09:30:00.000Z', F = 'founder@plotnua.invalid';
let port = 0;
async function fresh() {
  const mf = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("") } }', d1Databases: { DB: 'm41-' + (port++) } });
  const db = await mf.getD1Database('DB');
  for (const st of statements(base)) await db.prepare(st).run();
  return { mf, db };
}
const q = (db, sql, ...b) => db.prepare(sql).bind(...b);
async function seed(db) {
  const A = ['cora', 'dara', 'eoin', 'fia', 'gus', 'hal'];
  for (const [i, a] of A.entries()) await seedPublished(db, { id: 'a' + a, slug: a, email: a + '@example.test', name: 'Artist ' + a, works: 3, number: i < 2 ? i + 1 : null });
  const s = [];
  // settings: Spaces and Being opened by the founder (Contemporary has no row: open by default)
  for (const g of ['spaces', 'being']) s.push(q(db, "INSERT INTO gallery_settings VALUES (?, 'open', 6, 30, ?, ?, ?, ?)", g, T, F, T, F));
  // memberships: default Contemporary rows, live Spaces/Being placements (one with founder provenance), a withdrawn and a declined row
  for (const a of ['cora', 'dara', 'eoin']) s.push(q(db, `INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at)
    VALUES (?, 'contemporary', 'live', 'existing_contemporary', ?, ?, 'existing', ?, ?, ?)`, 'a' + a, F, T, T, T, T));
  s.push(q(db, `INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at, founder_placed_at)
    VALUES ('acora', 'spaces', 'live', 'application', 'PA-AP-261201-ABC123', ?, ?, ?, ?, ?, ?, ?)`, F, T2, F, T2, T2, T2, T2));
  s.push(q(db, `INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at)
    VALUES ('adara', 'being', 'live', 'artist_request', 'dara@example.test', ?, ?, ?, ?, ?)`, T, F, T2, T, T2));
  s.push(q(db, `INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, closed_by, closed_at, updated_at)
    VALUES ('aeoin', 'spaces', 'withdrawn', 'founder_curation', ?, ?, ?, ?, ?)`, F, T, F, T2, T2));
  s.push(q(db, `INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, closed_by, closed_at, updated_at)
    VALUES ('afia', 'being', 'declined', 'founder_invitation', ?, ?, ?, ?, 'fia@example.test', ?, ?)`, F, T, F, T, T2, T2));
  // placements: a work taken out of Contemporary, a live Spaces placement with provenance, an excluded Being work
  s.push(q(db, `INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, closed_by, closed_at, updated_at) VALUES ('wacora3', 'acora', 'contemporary', 'withdrawn', ?, ?, ?, ?, ?)`, F, T, F, T, T));
  s.push(q(db, `INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at, founder_placed_at) VALUES ('wacora1', 'acora', 'spaces', 'live', ?, ?, ?, ?, ?, ?, ?)`, F, T2, F, T2, T2, T2, T2));
  s.push(q(db, `INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, closed_by, closed_at, updated_at) VALUES ('wadara2', 'adara', 'being', 'withdrawn', ?, ?, ?, ?, ?)`, F, T2, F, T2, T2));
  // order: Contemporary from 26, Spaces and Being from 1
  s.push(q(db, "INSERT INTO gallery_order VALUES ('contemporary', 26, 'aeoin', ?, ?)", T, F), q(db, "INSERT INTO gallery_order VALUES ('spaces', 1, 'acora', ?, ?)", T2, F),
    q(db, "INSERT INTO gallery_order VALUES ('being', 1, 'adara', ?, ?)", T2, F));
  s.push(q(db, "INSERT INTO gallery_features VALUES ('spaces', 1, 'acora', 'wacora1', ?, ?)", T2, F));
  // image use: an answered request with its consent, a later withdrawal (no request), an open request with no gallery
  const sha = 'a'.repeat(64);
  s.push(q(db, `INSERT INTO image_use_requests VALUES ('ureq1', 'acora', 'homepage_feature', 'spaces', '["wacora1"]', 'Homepage entrance for Spaces', 'plotart.ie homepage', NULL, ?, 'answered', ?, ?, ?)`, sha, F, T, T2));
  s.push(q(db, `INSERT INTO image_use_requests VALUES ('ureq2', 'adara', 'social_media', NULL, '["wadara1"]', 'Instagram post introducing Being', 'Instagram', '2027-01-31', ?, 'open', ?, ?, NULL)`, sha, F, T2));
  s.push(q(db, `INSERT INTO image_use_consents VALUES ('ccon1', 'ureq1', 'acora', 'homepage_feature', 'spaces', '["wacora1"]', 'Homepage entrance for Spaces', 'plotart.ie homepage', NULL, 'yes', 'studio', ?, 'cora@example.test', ?)`, sha, T2));
  s.push(q(db, `INSERT INTO image_use_consents VALUES ('ccon2', 'ureq1', 'acora', 'homepage_feature', 'spaces', '["wacora1"]', 'Homepage entrance for Spaces', 'plotart.ie homepage', NULL, 'no', 'studio', ?, 'cora@example.test', ?)`, sha, '2026-12-02T09:30:00.000Z'));
  // Curate: published and draft opening rows and lists, one place with no chosen work
  for (const st of ['draft', 'published']) {
    s.push(q(db, "INSERT INTO gallery_showcase VALUES ('contemporary', ?, 1, 'acora', 'wacora1', ?, ?)", st, T, F),
      q(db, "INSERT INTO gallery_showcase VALUES ('spaces', ?, 1, 'acora', 'wacora2', ?, ?)", st, T2, F),
      q(db, "INSERT INTO gallery_curation VALUES ('contemporary', ?, 4, 'adara', 'wadara1', ?, ?)", st, T, F),
      q(db, "INSERT INTO gallery_curation VALUES ('contemporary', ?, 5, 'aeoin', NULL, ?, ?)", st, T, F),
      q(db, "INSERT INTO gallery_curation VALUES ('being', ?, 4, 'adara', 'wadara3', ?, ?)", st, T2, F),
      q(db, "INSERT INTO gallery_display_choices VALUES ('being', ?, 'adara', 'wadara3', ?, ?)", st, T2, F));
  }
  await db.batch(s);
}
const objects = async db => (await db.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type, name").all()).results;
const dump = async (db, names) => { const o = {}; for (const t of names) o[t] = (await db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()).results; return JSON.stringify(o); };
const batchRun = async (db, sql) => db.batch(statements(sql).map(st => db.prepare(st)));
const refused = async (p) => { try { await p; return false; } catch { return true; } };

/* ---- the migration on populated tables ---- */
{
  const { mf, db } = await fresh();
  await seed(db);
  const o0 = await objects(db), tables = o0.filter(o => o.type === 'table').map(o => o.name);
  const others = tables.filter(t => !TEN.includes(t));
  const ten0 = await dump(db, TEN), oth0 = await dump(db, others);
  const counts0 = Object.fromEntries(await Promise.all(TEN.map(async t => [t, (await db.prepare(`SELECT COUNT(*) n FROM ${t}`).first()).n])));
  check('M1 the synthetic records fill all ten gallery tables', Object.values(counts0).every(n => n > 0), JSON.stringify(counts0));
  let err = '';
  try { await batchRun(db, MIG); } catch (e) { err = e.message; }
  check('M2 the migration runs as one transaction without error', !err, err);
  const o1 = await objects(db);
  check('M3 every row of the ten gallery tables is unchanged (values, column order and row order)', (await dump(db, TEN)) === ten0);
  check('M4 every other table, row and value is unchanged (artists, artworks, agreements, audit, positions …)', (await dump(db, others)) === oth0);
  const strip = l => l.filter(o => !TEN.includes(o.tbl_name)).map(o => JSON.stringify(o)).join('\n');
  check('M5 no other table, index or trigger changed', strip(o0) === strip(o1));
  const sqlOf = n => (o1.find(o => o.name === n) || {}).sql || '';
  check('M6 all ten tables now accept Everyday in their gallery CHECK', TEN.every(t => /'everyday'/.test(sqlOf(t))));
  check('M7 no working copy (<name>_new) is left, and nothing points at one', !o1.some(o => /_new\b/.test(o.name) || /_new\b/.test(o.sql || '')), o1.filter(o => /_new/.test(o.name + (o.sql || ''))).map(o => o.name).join());
  check('M8 the same indexes and the five refusal-only guards are back under their original names, on the original tables',
    JSON.stringify(o0.filter(o => TEN.includes(o.tbl_name) && o.type !== 'table').map(o => [o.type, o.name, o.tbl_name])) === JSON.stringify(o1.filter(o => TEN.includes(o.tbl_name) && o.type !== 'table').map(o => [o.type, o.name, o.tbl_name]))
    && TRIGGERS.every(n => o1.some(o => o.type === 'trigger' && o.name === n)));
  check('M9 each guard keeps its original message and still reads gallery_showcase', TRIGGERS.every(n => sqlOf(n) && !/_new/.test(sqlOf(n)))
    && /FROM "?gallery_showcase"? s/.test(sqlOf('gallery_curation_once')) && /'gallery_showcase: the artwork does not belong to that artist'/.test(sqlOf('gallery_showcase_artist_insert')));
  check('M10 the guards still refuse: another artist\'s work in an opening row; a list place for an artist already in the opening row',
    await refused(db.prepare("INSERT INTO gallery_showcase VALUES ('contemporary', 'draft', 2, 'adara', 'wacora2', ?, ?)").bind(T2, F).run())
    && await refused(db.prepare("INSERT INTO gallery_curation VALUES ('spaces', 'draft', 4, 'acora', NULL, ?, ?)").bind(T2, F).run())
    && await refused(db.prepare("UPDATE gallery_curation SET artwork_id = 'wacora1' WHERE gallery_id = 'being' AND stage = 'draft' AND artist_id = 'adara'").run()));
  // Everyday is accepted everywhere a gallery is named
  const E = [
    q(db, `INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at, founder_placed_at) VALUES ('agus', 'everyday', 'live', 'founder_curation', ?, ?, ?, ?, ?, ?, ?)`, F, T2, F, T2, T2, T2, T2),
    q(db, `INSERT INTO artwork_placements (artwork_id, artist_id, gallery_id, state, proposed_by, proposed_at, closed_by, closed_at, updated_at) VALUES ('wagus2', 'agus', 'everyday', 'withdrawn', ?, ?, ?, ?, ?)`, F, T2, F, T2, T2),
    q(db, "INSERT INTO gallery_order VALUES ('everyday', 1, 'agus', ?, ?)", T2, F),
    q(db, "INSERT INTO gallery_features VALUES ('everyday', 1, 'agus', 'wagus1', ?, ?)", T2, F),
    q(db, "INSERT INTO gallery_showcase VALUES ('everyday', 'draft', 1, 'agus', 'wagus1', ?, ?)", T2, F),
    q(db, "INSERT INTO gallery_curation VALUES ('everyday', 'draft', 4, 'ahal', NULL, ?, ?)", T2, F),
    q(db, "INSERT INTO gallery_display_choices VALUES ('everyday', 'draft', 'agus', 'wagus1', ?, ?)", T2, F),
    q(db, `INSERT INTO image_use_requests VALUES ('ureq3', 'agus', 'social_media', 'everyday', '["wagus1"]', 'Instagram post introducing Everyday', 'Instagram', NULL, ?, 'open', ?, ?, NULL)`, 'b'.repeat(64), F, T2),
    q(db, `INSERT INTO image_use_consents VALUES ('ccon3', NULL, 'agus', 'social_media', 'everyday', '["wagus1"]', 'Instagram post introducing Everyday', 'Instagram', NULL, 'yes', 'email_logged_by_founder', ?, ?, ?)`, 'b'.repeat(64), F, T2),
    q(db, "INSERT INTO gallery_settings VALUES ('everyday', 'open', 4, 20, ?, ?, ?, ?)", T2, F, T2, F)];
  err = ''; try { await db.batch(E); } catch (e) { err = e.message; }
  check('M11 Everyday is accepted in every gallery table (membership, placement, order, Artists in Focus, Curate, display choice, image use, settings)', !err, err);
  check('M12 Everyday can never be recorded as in preparation or paused (database constraint, as Contemporary)',
    await refused(db.prepare("UPDATE gallery_settings SET status = 'in_preparation', opened_at = NULL, opened_by = NULL WHERE gallery_id = 'everyday'").run())
    && await refused(db.prepare("UPDATE gallery_settings SET status = 'paused' WHERE gallery_id = 'everyday'").run())
    && (await db.prepare("UPDATE gallery_settings SET status = 'paused' WHERE gallery_id = 'being'").run()).meta.changes === 1);
  check('M13 an unknown gallery is still refused', await refused(db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at) VALUES ('ahal', 'nature', 'live', 'founder_curation', ?, ?, ?, ?, ?, ?)`).bind(F, T2, F, T2, T2, T2).run()));
  await db.prepare('PRAGMA foreign_keys = ON').run().catch(() => {});
  await db.prepare("DELETE FROM image_use_requests WHERE id = 'ureq1'").run();
  check('M14 the image-use foreign key points at the rebuilt requests table (a deleted request takes its answers with it)',
    (await db.prepare("SELECT COUNT(*) n FROM image_use_consents WHERE request_id = 'ureq1'").first()).n === 0 && (await db.prepare("SELECT COUNT(*) n FROM image_use_consents").first()).n === 1);
  await mf.dispose();
}

/* ---- it stops before anything is dropped, and leaves the database exactly as it was ---- */
{
  const { mf, db } = await fresh();
  await seed(db);
  const all = async () => dump(db, (await objects(db)).filter(o => o.type === 'table').map(o => o.name));
  const d0 = await all(), o0 = JSON.stringify(await objects(db));
  // an incomplete copy (one table's INSERT removed): the copy guard must refuse
  const broken = MIG.replace(/INSERT INTO gallery_order_new \([^;]*;/, '');
  let err = ''; try { await batchRun(db, broken); } catch (e) { err = e.message; }
  check('M15 an incomplete copy is refused by the copy guard, before anything is dropped', /REFUSED|malformed/i.test(err) && broken !== MIG, err);
  check('M16 after the refusal every table, row and object is exactly as before (one transaction)', (await all()) === d0 && JSON.stringify(await objects(db)) === o0);
  await mf.dispose();
}

/* ---- a new install (schema.sql) ends with exactly the same ten tables, indexes and guards ---- */
{
  const mf = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("") } }', d1Databases: { DB: 'm41-new' } });
  const db = await mf.getD1Database('DB');
  for (const st of statements(readFileSync(HERE + 'schema.sql', 'utf8'))) await db.prepare(st).run();
  const { mf: mf2, db: db2 } = await fresh();
  await batchRun(db2, MIG);
  const pick = async d => JSON.stringify((await objects(d)).filter(o => TEN.includes(o.tbl_name)));
  check('M17 schema.sql (new installs, local tests) matches production after the migration', (await pick(db)) === (await pick(db2)));
  await mf.dispose(); await mf2.dispose();
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
