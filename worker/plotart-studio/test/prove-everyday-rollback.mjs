// PROVE · PlotArt Studio · Everyday rollback (PR 222 revision 2, 15 Dec 2026). Local Miniflare only.
//   node test/prove-everyday-rollback.mjs
// The two rollbacks that matter once Everyday is installed:
//   1 the Studio code is rolled back to main while the database keeps migrations 0041 and 0042 (forward-only), including
//     recorded Everyday acceptances: the previous code must keep working for every existing artist and must not show
//     anyone in Everyday (it does not know Everyday);
//   2 the website/code revert: reverting the PR's commits returns the repository content exactly to main.
// The previous code is exported from main into a temporary folder inside this Worker (removed at the end).
import { readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { start, token, FOUNDER, PIPELINE_TOKEN } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';

const HERE = new URL('..', import.meta.url).pathname, ROOT = new URL('../../..', import.meta.url).pathname;
const BASE_REF = process.env.BASE_REF || 'origin/main';
const results = []; const check = (n, ok, d = '') => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? `  [${String(d).slice(0, 400)}]` : ''}`); };
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
console.log('PROVE · Everyday rollback · previous code = ' + git('rev-parse', '--short', BASE_REF).trim());

const OLD = '.rollback-main/';
rmSync(HERE + OLD, { recursive: true, force: true });
for (const f of git('ls-tree', '-r', '--name-only', BASE_REF, 'worker/plotart-studio/src').trim().split('\n')) {
  const rel = f.replace('worker/plotart-studio/', ''); mkdirSync(HERE + OLD + rel.replace(/[^/]+$/, ''), { recursive: true });
  writeFileSync(HERE + OLD + rel, execFileSync('git', ['-C', ROOT, 'show', `${BASE_REF}:${f}`], { maxBuffer: 1 << 28 }));
}
try {
  const base = git('show', `${BASE_REF}:worker/plotart-studio/schema.sql`);
  const S = await start({ port: 8875, schemaSql: base, script: OLD + 'src/index.js' });
  const db = S.db;
  for (const f of ['0013_gallery_artist_agreement_text', '0030_artist_agreement_r2', '0041_everyday_gallery', '0042_artist_agreement_r3'])
    await db.batch(statements(readFileSync(HERE + `migrations/${f}.sql`, 'utf8')).map(st => db.prepare(st)));
  const call = async (m, p, e, b, h = {}) => { const r = await S.mf.dispatchFetch(S.url + p, { method: m, headers: { 'X-Studio': '1', 'Content-Type': 'application/json', ...(e ? { 'Cf-Access-Jwt-Assertion': token(e) } : {}), ...h }, body: b === undefined ? undefined : JSON.stringify(b) });
    return { s: r.status, j: await r.json().catch(() => ({})) }; };
  await seedPublished(db, { id: 'aada', slug: 'ada', email: 'ada@example.test', name: 'Ada Test', works: 2, number: 1 });
  await seedPublished(db, { id: 'abo', slug: 'bo', email: 'bo@example.test', name: 'Bo Test', works: 2, number: 2 });
  // state left behind by the new code: Ada accepted the Everyday Placement Consent and is live in Everyday
  const FP = JSON.parse(readFileSync(HERE + 'agreements/issued/fingerprints.json', 'utf8')).documents, at = new Date(Date.now() + 60000).toISOString();
  await db.prepare(`INSERT INTO everyday_consents (id, artist_id, action, doc_id, doc_sha256, pdf_sha256, statement, account_email, display_name, legal_name, method, recorded_at)
    VALUES ('c1', 'aada', 'accepted', 'PA-EVC-2026-12', ?, ?, 'I have read and accept the Everyday Placement Consent PA-EVC-2026-12. Nothing else in my agreement with PlotArt changes.', 'ada@example.test', 'Ada Test', NULL, 'studio_checkbox', ?)`)
    .bind(FP['PA-EVC-2026-12'].html_sha256, FP['PA-EVC-2026-12'].pdf_sha256, at).run();
  await db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, proposed_by, proposed_at, founder_approved_by, founder_approved_at, artist_accepted_at, updated_at)
    VALUES ('aada', 'everyday', 'live', 'founder_curation', ?, ?, ?, ?, ?, ?)`).bind(FOUNDER, at, FOUNDER, at, at, at).run();
  const keep0 = JSON.stringify((await db.prepare('SELECT * FROM everyday_consents').all()).results);

  const g = await call('GET', '/api/admin/galleries', FOUNDER);
  check('K1 the previous Studio code runs on the migrated database: the founder\'s Galleries screen loads', g.s === 200, JSON.stringify(g).slice(0, 300));
  const inv = await call('POST', '/api/admin/artists', FOUNDER, { display_name: 'Cy New', email: 'cy@example.test', programme: 'gallery_artist' });
  const v = inv.j.id && await db.prepare('SELECT agreement_version FROM artist_agreement_versions WHERE artist_id = ?').bind(inv.j.id).first();
  check('K2 the previous code still invites a Gallery Artist (fixed on R2, as before; the widened version lock accepts it)', inv.s === 200 && v && v.agreement_version === 'PA-GAA-2026-11-R2', JSON.stringify([inv.s, inv.j, v]));
  const ag = await call('GET', '/api/agreement', 'ada@example.test'), me = await call('GET', '/api/me', 'ada@example.test');
  check('K3 an existing artist\'s Studio and agreement page work as before', ag.s === 200 && me.s === 200, JSON.stringify([ag.s, me.s]));
  const pipe = await call('GET', '/api/pipeline/galleries', null, undefined, { Authorization: 'Bearer ' + PIPELINE_TOKEN });
  check('K4 the previous code never publishes Everyday membership (it does not know Everyday): no gallery list contains it', pipe.s === 200 && !(pipe.j.galleries || []).some(x => x.gallery === 'everyday'),
    JSON.stringify((pipe.j.galleries || []).map(x => x.gallery)));
  check('K5 the Everyday acceptance records are kept untouched for a later return', JSON.stringify((await db.prepare('SELECT * FROM everyday_consents').all()).results) === keep0);
  await S.mf.dispose();
} finally { rmSync(HERE + OLD, { recursive: true, force: true }); }

// 2 · reverting the PR's commits returns the content exactly to main
{
  const W = '/tmp/everyday-revert-' + process.pid;
  rmSync(W, { recursive: true, force: true });
  try {
    git('worktree', 'add', '-q', '--detach', W, 'HEAD');
    execFileSync('git', ['-C', W, '-c', 'user.name=t', '-c', 'user.email=t@example.test', 'revert', '--no-edit', `${BASE_REF}..HEAD`], { encoding: 'utf8' });
    const diff = execFileSync('git', ['-C', W, 'diff', '--stat', BASE_REF, 'HEAD'], { encoding: 'utf8' });
    check('K6 reverting the PR\'s commits (as the rollback script does) returns every file exactly to main', diff.trim() === '', diff);
  } finally { try { git('worktree', 'remove', '--force', W); } catch { /* none */ } }
}
const pass = results.filter(Boolean).length;
console.log(`\nEVERYDAY ROLLBACK · ${results.length} checks, ${pass} passed, ${results.length - pass} failed`);
process.exit(pass === results.length ? 0 : 1);
