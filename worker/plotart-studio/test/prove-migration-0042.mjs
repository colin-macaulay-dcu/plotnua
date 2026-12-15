// PROVE · PlotArt Studio · migration 0042 (Artist Agreement R3 for new invitations; the identified Everyday acceptance records
// for existing artists), revision 2 after the founder's review of PR 222. Run on the production schema as it will be when 0042
// is dispatched (main's schema.sql, then 0013, 0030 and 0041) with synthetic Founding, earlier, licence-only and R2 artists and
// their historical agreement records. Local Miniflare (workerd's SQLite) only; nothing here touches Cloudflare.
//   node test/prove-migration-0042.mjs
// The migration runs as ONE batch (a transaction), as D1's import API runs a --file migration in production.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';
import { start, token, FOUNDER } from './local.mjs';
const require = createRequire(process.env.MINIFLARE_FROM || '/tmp/claude-0/studio-tools/package.json');
const { Miniflare } = require('miniflare');

const HERE = new URL('..', import.meta.url).pathname, ROOT = new URL('../../..', import.meta.url).pathname;
const results = []; const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 500)}]` : ''}`); };
const sha = b => createHash('sha256').update(b).digest('hex');
const FILE = HERE + 'migrations/0042_artist_agreement_r3.sql', MIG = readFileSync(FILE, 'utf8');
console.log('PROVE · migration 0042 · SHA-256 ' + sha(readFileSync(FILE)));
const BASE_REF = process.env.BASE_REF || 'origin/main';
const base = execFileSync('git', ['-C', HERE, 'show', `${BASE_REF}:worker/plotart-studio/schema.sql`], { encoding: 'utf8' });
const pre = ['migrations/0013_gallery_artist_agreement_text.sql', 'migrations/0030_artist_agreement_r2.sql', 'migrations/0041_everyday_gallery.sql'].map(f => readFileSync(HERE + f, 'utf8'));
const FP = JSON.parse(readFileSync(HERE + 'agreements/issued/fingerprints.json', 'utf8')).documents;
const R2 = 'PA-GAA-2026-11-R2', R3 = 'PA-GAA-2026-12-R3', EVV = 'PA-EVV-2026-12', EVC = 'PA-EVC-2026-12', LIC2 = 'PA-GPIL-2026-11-R2';
const GUARDS = ['artist_agreement_versions_at_invitation', 'artist_agreement_versions_no_update', 'artist_agreement_versions_no_delete'];
// the texts take effect when the migrations run in this test database, so the synthetic history is dated just after that
const at = m => new Date(Date.now() + m * 60000).toISOString(), T = at(1), T2 = at(2);
const batchRun = async (db, sql) => db.batch(statements(sql).map(st => db.prepare(st)));
const refused = async p => { try { await p; return false; } catch { return true; } };
const objects = async db => (await db.prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type, name").all()).results;
const dump = async (db, names) => { const o = {}; for (const t of names) o[t] = (await db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()).results; return JSON.stringify(o); };
const norm = q => q.replace(/IF NOT EXISTS /g, '').replace(/"artist_agreement_versions"/g, 'artist_agreement_versions');
const sqlOf = (o, n) => (o.find(x => x.name === n) || {}).sql || '';
let port = 0;
async function fresh() {
  const mf = new Miniflare({ modules: true, script: 'export default { fetch() { return new Response("") } }', d1Databases: { DB: 'm42-' + (port++) } });
  const db = await mf.getD1Database('DB');
  for (const sql of [base, ...pre]) for (const st of statements(sql)) await db.prepare(st).run();
  return { mf, db };
}
// Synthetic production-like artists and their historical records:
//   aada, abea  Founding Artists (Founding Artist Agreement + licence acceptances)
//   acai        an earlier artist on the October licence only (licence-only; acceptance migrated from the artists table)
//   adan, aeve  R2 Gallery Artists (version row fixed at invitation; eve has accepted R2 + the R2 licence, dan has not yet)
async function seed(db) {
  await seedPublished(db, { id: 'aada', slug: 'ada', email: 'ada@example.test', name: 'Ada Test', works: 2, number: 1 });
  await seedPublished(db, { id: 'abea', slug: 'bea', email: 'bea@example.test', name: 'Bea Test', works: 2, number: 2 });
  await seedPublished(db, { id: 'acai', slug: 'cai', email: 'cai@example.test', name: 'Cai Test', works: 1 });
  await db.prepare("UPDATE artists SET founding = 0, founding_number = NULL WHERE id = 'acai'").run();
  for (const [id, name] of [['adan', 'Dan'], ['aeve', 'Eve']]) {
    await db.prepare(`INSERT INTO artists (id, slug, email, display_name, founding, account_status, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 'invited', ?, ?)`).bind(id, name.toLowerCase() + '-test', name.toLowerCase() + '@example.test', name + ' Test', T2, T2).run();
    await db.prepare('INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES (?, ?, ?, ?, ?)').bind(id, R2, LIC2, FOUNDER, T2).run();
    await db.prepare("INSERT INTO artist_terms (artist_id, track, commission_bp, set_by, created_at, updated_at) VALUES (?, 'gallery_artist', 1500, ?, ?, ?)").bind(id, FOUNDER, T2, T2).run();
  }
  const docs = Object.fromEntries((await db.prepare('SELECT doc_id, html_sha256, pdf_sha256 FROM agreement_documents').all()).results.map(d => [d.doc_id, d]));
  const faa = Object.keys(docs).find(d => /^PA-FAA/.test(d)), lic = Object.keys(docs).find(d => d === 'PA-GPIL-2026-11') || Object.keys(docs).find(d => /^PA-GPIL/.test(d) && d !== LIC2);
  const acc = (id, ev, artist, doc, method, at, email, name) => db.prepare(`INSERT INTO agreement_acceptances (id, event_id, artist_id, doc_id, doc_sha256, pdf_sha256, accepted_at, account_email, display_name, legal_name, method, statement, note, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,NULL,?,?,NULL,?)`).bind(id, ev, artist, doc, method === 'studio_checkbox' ? docs[doc].html_sha256 : null, method === 'studio_checkbox' ? docs[doc].pdf_sha256 : null, at,
    method === 'studio_checkbox' ? email : null, method === 'studio_checkbox' ? name : null, method, 'I have read and accept the agreement shown above.', at);
  await db.batch([
    acc('x1', 'e1', 'aada', faa, 'studio_checkbox', T, 'ada@example.test', 'Ada Test'), acc('x2', 'e1', 'aada', lic, 'studio_checkbox', T, 'ada@example.test', 'Ada Test'),
    acc('x3', 'e2', 'abea', faa, 'studio_checkbox', T, 'bea@example.test', 'Bea Test'), acc('x5', 'e3', 'acai', 'PA-GPIL-2026-10-29', 'migrated_from_artists_table', T, null, null),
    acc('x4', 'e4', 'aeve', LIC2, 'studio_checkbox', T2, 'eve@example.test', 'Eve Test'),
    db.prepare(`INSERT INTO gallery_agreement_acceptances (id, event_id, artist_id, doc_id, doc_sha256, pdf_sha256, accepted_at, account_email, display_name, legal_name, method, statement, note, created_at)
      VALUES ('g1', 'e4', 'aeve', ?, ?, ?, ?, 'eve@example.test', 'Eve Test', 'Eve Example', 'studio_checkbox', 'I have read and accept the PlotArt Artist Agreement and Licence shown above.', NULL, ?)`)
      .bind(R2, FP[R2].html_sha256, FP[R2].pdf_sha256, T2, T2),
  ]);
  return { faa, lic };
}
const KEEP = ['artists', 'agreement_documents', 'agreement_acceptances', 'gallery_agreement_acceptances', 'artist_terms', 'acceptance_corrections', 'gallery_memberships', 'audit'];

/* ---- 1 · the migration on a populated database ---- */
let SHA_OK = false;
{
  const { mf, db } = await fresh();
  const { faa } = await seed(db);
  const o0 = await objects(db), tables = o0.filter(o => o.type === 'table').map(o => o.name);
  const ver0 = await dump(db, ['artist_agreement_versions']), keep0 = await dump(db, KEEP);
  const others = tables.filter(t => !['artist_agreement_versions', 'gallery_agreement_documents', ...KEEP].includes(t)), oth0 = await dump(db, others);
  const gdocs0 = (await db.prepare('SELECT * FROM gallery_agreement_documents ORDER BY rowid').all()).results;
  check('A0 the synthetic records hold Founding, licence-only and R2 artists with historical agreement and acceptance records',
    faa && JSON.parse(ver0).artist_agreement_versions.length === 2 && JSON.parse(keep0).agreement_acceptances.length === 5 && JSON.parse(keep0).gallery_agreement_acceptances.length === 1
    && !tables.includes('everyday_consents'), JSON.stringify([faa, JSON.parse(ver0)]));
  let err = ''; try { await batchRun(db, MIG); } catch (e) { err = e.message; }
  check('A1 the migration runs as one transaction without error', !err, err);
  check('A2 every existing agreement-version row is preserved exactly (values, column order, row order)', (await dump(db, ['artist_agreement_versions'])) === ver0, await dump(db, ['artist_agreement_versions']));
  check('A3 every existing agreement and acceptance record is unchanged (agreement_acceptances, gallery_agreement_acceptances, terms, corrections, artists, memberships, audit)',
    (await dump(db, KEEP)) === keep0);
  const gdocs1 = (await db.prepare('SELECT * FROM gallery_agreement_documents ORDER BY rowid').all()).results;
  check('A4 the earlier agreement texts are unchanged; R3 is added after them and nothing else', JSON.stringify(gdocs1.slice(0, gdocs0.length)) === JSON.stringify(gdocs0)
    && gdocs1.length === gdocs0.length + 1 && gdocs1[gdocs0.length].doc_id === R3);
  check('A5 every other table, row and value is unchanged', (await dump(db, others)) === oth0);
  const o1 = await objects(db);
  check('A6 the three refusal guards on the version lock are present, under their original names, on the original table', GUARDS.every(n => (o1.find(x => x.name === n) || {}).tbl_name === 'artist_agreement_versions')
    // SQLite's RENAME writes the table name in double quotes into the trigger text; the guard bodies are otherwise identical
    && GUARDS.every(n => norm(sqlOf(o0, n)) === norm(sqlOf(o1, n))), GUARDS.map(n => norm(sqlOf(o0, n)) + '\n≠\n' + norm(sqlOf(o1, n))).join('\n'));
  check('A7 no working copy (<name>_new) is left, and nothing points at one', !o1.some(o => /_new\b/.test(o.name) || /_new\b/.test(o.sql || '')));
  check('A8 no other existing table, index or trigger changed',
    JSON.stringify(o0.filter(o => o.tbl_name !== 'artist_agreement_versions')) === JSON.stringify(o1.filter(o => o0.some(x => x.name === o.name) && o.tbl_name !== 'artist_agreement_versions')));
  // the three guards still refuse
  check('A9 the guards remain active: an existing artist can never be moved to R3 (update refused), deleted (delete refused) or given a version row after invitation (insert refused)',
    await refused(db.prepare('UPDATE artist_agreement_versions SET agreement_version = ? WHERE artist_id = ?').bind(R3, 'adan').run())
    && await refused(db.prepare("DELETE FROM artist_agreement_versions WHERE artist_id = 'aeve'").run())
    && await refused(db.prepare('INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES (?, ?, ?, ?, ?)').bind('aada', R3, LIC2, FOUNDER, T).run())
    && await refused(db.prepare('INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES (?, ?, ?, ?, ?)').bind('acai', R3, LIC2, FOUNDER, T).run())
    && (await dump(db, ['artist_agreement_versions'])) === ver0);
  // R3 only at a new invitation; any other text refused
  const NOW = at(3);
  await db.prepare(`INSERT INTO artists (id, slug, email, display_name, founding, account_status, created_at, updated_at) VALUES ('anew', 'new-test', 'new@example.test', 'New Test', 0, 'invited', ?, ?), ('anew2', 'new2-test', 'new2@example.test', 'New Two', 0, 'invited', ?, ?)`).bind(NOW, NOW, NOW, NOW).run();
  const okR3 = !(await refused(db.prepare('INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES (?, ?, ?, ?, ?)').bind('anew', R3, LIC2, FOUNDER, NOW).run()));
  check('A10 R3 is accepted only as the version fixed at a NEW Gallery Artist invitation; any other identifier is refused',
    okR3 && await refused(db.prepare('INSERT INTO artist_agreement_versions (artist_id, agreement_version, licence_version, assigned_by, assigned_at) VALUES (?, ?, ?, ?, ?)').bind('anew2', 'PA-GAA-2027-01-R4', LIC2, FOUNDER, NOW).run()));
  // fingerprints in the database equal the issued files
  const inDb = Object.fromEntries([...(await db.prepare('SELECT doc_id, html_sha256, pdf_sha256 FROM gallery_agreement_documents').all()).results,
    ...(await db.prepare('SELECT doc_id, html_sha256, pdf_sha256 FROM everyday_consent_documents').all()).results].map(d => [d.doc_id, d]));
  const file = (id, ext) => sha(readFileSync(HERE + `agreements/issued/${id}.${ext}`));
  check('A11 R3, the Everyday Variation and the Everyday Placement Consent fingerprints in the database equal the issued HTML and PDF files (and fingerprints.json)',
    [R3, EVV, EVC].every(id => inDb[id] && inDb[id].html_sha256 === file(id, 'html') && inDb[id].pdf_sha256 === file(id, 'pdf') && FP[id].html_sha256 === file(id, 'html') && FP[id].pdf_sha256 === file(id, 'pdf')),
    JSON.stringify([R3, EVV, EVC].map(id => [id, inDb[id], file(id, 'html'), file(id, 'pdf')])));
  check('A12 R3 clause 2.1 names the four galleries explicitly', readFileSync(HERE + `agreements/issued/${R3}.html`, 'utf8').includes('PlotArt curates Irish art across four galleries: Contemporary, Spaces, Being and Everyday.'));
  check('A13 no artist is moved onto R3 or into Everyday: Founding, licence-only and R2 artists keep their records; no consent is written; no Everyday membership exists',
    (await db.prepare('SELECT COUNT(*) n FROM artist_agreement_versions WHERE agreement_version = ? AND artist_id <> ?').bind(R3, 'anew').first()).n === 0
    && (await db.prepare('SELECT COUNT(*) n FROM everyday_consents').first()).n === 0
    && (await db.prepare("SELECT COUNT(*) n FROM gallery_memberships WHERE gallery_id = 'everyday'").first()).n === 0
    && (await db.prepare("SELECT COUNT(*) n FROM gallery_agreement_acceptances WHERE doc_id = ?").bind(R3).first()).n === 0);
  // consent table guards
  const ins = (id, artist, doc, h, p) => db.prepare(`INSERT INTO everyday_consents (id, artist_id, action, doc_id, doc_sha256, pdf_sha256, statement, account_email, display_name, legal_name, method, recorded_at)
    VALUES (?, ?, 'accepted', ?, ?, ?, ?, 'x@example.test', 'X Test', NULL, 'studio_checkbox', ?)`).bind(id, artist, doc, h, p, 'I have read and accept the text shown above, word for word.', NOW).run();
  check('A14 the database refuses the wrong Everyday text for an artist: the Variation for a Founding or licence-only artist, the Placement Consent for an R2 artist, any wrong fingerprint',
    await refused(ins('c1', 'aada', EVV, FP[EVV].html_sha256, FP[EVV].pdf_sha256)) && await refused(ins('c2', 'acai', EVV, FP[EVV].html_sha256, FP[EVV].pdf_sha256))
    && await refused(ins('c3', 'aeve', EVC, FP[EVC].html_sha256, FP[EVC].pdf_sha256)) && await refused(ins('c4', 'aada', EVC, 'f'.repeat(64), FP[EVC].pdf_sha256))
    && await refused(ins('c5', 'anew', EVC, FP[EVC].html_sha256, FP[EVC].pdf_sha256)));
  const okC = !(await refused(ins('c6', 'aada', EVC, FP[EVC].html_sha256, FP[EVC].pdf_sha256))) && !(await refused(ins('c7', 'aeve', EVV, FP[EVV].html_sha256, FP[EVV].pdf_sha256)));
  check('A15 the right text with the right fingerprints is accepted; a recorded acceptance can never be changed or deleted; the texts themselves can never be changed or deleted',
    okC && await refused(db.prepare("UPDATE everyday_consents SET doc_sha256 = ? WHERE id = 'c6'").bind('0'.repeat(64)).run())
    && await refused(db.prepare("DELETE FROM everyday_consents WHERE id = 'c7'").run())
    && await refused(db.prepare('UPDATE everyday_consent_documents SET html_sha256 = ? WHERE doc_id = ?').bind('0'.repeat(64), EVC).run())
    && await refused(db.prepare('DELETE FROM everyday_consent_documents WHERE doc_id = ?').bind(EVV).run()));
  // second run
  const before2 = JSON.stringify(await objects(db)) + await dump(db, [...tables, 'everyday_consents', 'everyday_consent_documents']);
  err = ''; try { await batchRun(db, MIG); } catch (e) { err = e.message; }
  check('A16 a second run is refused by the database on its first statement and changes nothing', !!err && (JSON.stringify(await objects(db)) + await dump(db, [...tables, 'everyday_consents', 'everyday_consent_documents'])) === before2, err);
  const wf = readFileSync(ROOT + '.github/workflows/studio-d1-migration.yml', 'utf8');
  check('A17 and before that, the migration workflow\'s preflight refuses to dispatch a file that was already applied', /Preflight · this migration has not already been applied/.test(wf) && /REFUSED: \$MIGRATION was already applied in production/.test(wf));
  await mf.dispose();
  SHA_OK = true;
}

/* ---- 2 · any failure rolls back the whole migration ---- */
{
  const cases = [
    ['an incomplete copy of the version rows (copy guard)', MIG.replace(/INSERT INTO artist_agreement_versions_new[^;]*;/, '')],
    ['a wrong Everyday Variation fingerprint (closing check)', MIG.replace(FP[EVV].html_sha256, 'e'.repeat(64))],
    ['a failure in the last statement', MIG.trimEnd() + '\nSELECT json(\'REFUSED: injected failure at the end\');\n'],
  ];
  for (const [i, [what, broken]] of cases.entries()) {
    const { mf, db } = await fresh();
    await seed(db);
    const all0 = JSON.stringify(await objects(db)) + await dump(db, (await objects(db)).filter(o => o.type === 'table').map(o => o.name));
    let err = ''; try { await batchRun(db, broken); } catch (e) { err = e.message; }
    const all1 = JSON.stringify(await objects(db)) + await dump(db, (await objects(db)).filter(o => o.type === 'table').map(o => o.name));
    check(`R${i + 1} ${what}: refused, and every table, row, trigger and document is exactly as before (no R3, no consent tables, version rows intact)`,
      broken !== MIG && !!err && all1 === all0, err || 'no error');
    await mf.dispose();
  }
}

/* ---- 3 · the Studio on the migrated database: R3 only for new Gallery Artist invitations ---- */
{
  const S = await start({ port: 8871, schemaSql: base });
  for (const sql of [...pre, MIG]) await batchRun(S.db, sql);
  await seed(S.db);
  const H = e => ({ 'Cf-Access-Jwt-Assertion': token(e), 'X-Studio': '1', 'Content-Type': 'application/json' });
  const call = async (m, p, e, b) => { const r = await S.mf.dispatchFetch(S.url + p, { method: m, headers: H(e), body: b === undefined ? undefined : JSON.stringify(b) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
  const ga = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Gia New', email: 'gia@example.test', programme: 'gallery_artist' });
  const fd = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Finn New', email: 'finn@example.test', founding: true });
  const vrow = async id => (await S.db.prepare('SELECT agreement_version FROM artist_agreement_versions WHERE artist_id = ?').bind(id).first() || {}).agreement_version || null;
  check('S1 after 0042 a newly invited Gallery Artist is fixed on R3; a newly invited Founding Artist gets no version row (Founding Agreement)',
    ga.s === 200 && await vrow(ga.j.id) === R3 && fd.s === 200 && await vrow(fd.j.id) === null, JSON.stringify([ga.s, ga.j, fd.s, fd.j]));
  const req = async e => (await call('GET', '/api/agreement', e)).j.required || [];
  check('S2 existing artists are not silently moved onto R3: the R2 artists are still asked for R2; Founding and licence-only artists are never asked for R3',
    JSON.stringify(await req('dan@example.test')) === JSON.stringify([R2, LIC2]) && !(await req('ada@example.test')).includes(R3) && !(await req('cai@example.test')).includes(R3)
    && JSON.stringify(await req('gia@example.test')) === JSON.stringify([R3, LIC2]), JSON.stringify([await req('dan@example.test'), await req('ada@example.test'), await req('cai@example.test'), await req('gia@example.test')]));
  const ev = async e => (await call('GET', '/api/everyday/consent', e)).j;
  check('S3 each existing artist is offered only the identified Everyday text for their agreement: R2 → PA-EVV-2026-12, Founding and licence-only → PA-EVC-2026-12, R3 → the agreement itself',
    (await ev('eve@example.test')).document === EVV && (await ev('ada@example.test')).document === EVC && (await ev('cai@example.test')).document === EVC && (await ev('gia@example.test')).document === R3);
  await S.mf.dispose();
}

const pass = results.filter(Boolean).length;
console.log(`\nMIGRATION 0042 · ${results.length} checks, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length && SHA_OK ? 0 : 1);
