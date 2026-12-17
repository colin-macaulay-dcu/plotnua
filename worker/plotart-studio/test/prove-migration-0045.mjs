// PROVE · migration 0045 · existing Everyday founder choices become direct placements; legacy move invitations remain
// pending for safe completion. Synthetic local D1 only.   node test/prove-migration-0045.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { start, FOUNDER } from './local.mjs';
import { seedPublished } from './seed.mjs';
import { statements } from './sql.mjs';

const HERE = new URL('..', import.meta.url).pathname;
const FILE = HERE + 'migrations/0045_everyday_founder_curation.sql';
const ok = [];
const check = (name, pass, detail = '') => { ok.push(!!pass); console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : `  [${detail}]`}`); };
const rows = (db, sql, ...bind) => db.prepare(sql).bind(...bind).all().then(r => r.results);
const sha = p => createHash('sha256').update(readFileSync(p)).digest('hex');

console.log(`PROVE · migration 0045 · SHA-256 ${sha(FILE)}`);
const S = await start({ port: 8895 });
for (const [id, slug, name] of [['aone', 'one-test', 'One Test'], ['atwo', 'two-test', 'Two Test'], ['amove', 'move-test', 'Move Test']])
  await seedPublished(S.db, { id, slug, email: `${slug}@example.test`, name, works: 1 });
const at = '2026-12-15T12:00:00.000Z';
for (const [id, ref] of [['aone', null], ['atwo', 'PA-AP-261215-ABC123'], ['amove', 'MOVE-FROM-spaces']]) {
  await S.db.prepare(`INSERT INTO gallery_memberships (artist_id, gallery_id, state, source, application_ref, proposed_by, proposed_at,
    founder_approved_by, founder_approved_at, artist_accepted_at, updated_at, founder_placed_at)
    VALUES (?,'everyday','founder_approved',?,?,?,?,?,?,NULL,?,NULL)`)
    .bind(id, ref && !ref.startsWith('MOVE-') ? 'application' : 'founder_invitation', ref, FOUNDER, at, FOUNDER, at, at).run();
}
const before = JSON.stringify(await Promise.all(['artists', 'artworks', 'images', 'versions', 'publish_queue'].map(t => rows(S.db, `SELECT * FROM ${t} ORDER BY rowid`))));
for (const sql of statements(readFileSync(FILE, 'utf8'))) await S.db.prepare(sql).run();

const one = await S.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id='aone' AND gallery_id='everyday'").first();
const two = await S.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id='atwo' AND gallery_id='everyday'").first();
const move = await S.db.prepare("SELECT * FROM gallery_memberships WHERE artist_id='amove' AND gallery_id='everyday'").first();
check('M1 ordinary founder choices are live immediately', one.state === 'live' && two.state === 'live', JSON.stringify([one, two]));
check('M2 provenance uses the original founder-decision time, not an invented artist acceptance', one.artist_accepted_at === at && one.founder_placed_at === at && two.founder_placed_at === at, JSON.stringify([one, two]));
check('M3 one audit record is added for each converted artist', (await rows(S.db, "SELECT * FROM audit WHERE action='gallery_membership_placed' AND detail LIKE '%\"migration\":\"0045\"%' ORDER BY artist_id")).length === 2);
check('M4 a pending legacy move is not half-completed', move.state === 'founder_approved' && move.application_ref === 'MOVE-FROM-spaces', JSON.stringify(move));
const after = JSON.stringify(await Promise.all(['artists', 'artworks', 'images', 'versions', 'publish_queue'].map(t => rows(S.db, `SELECT * FROM ${t} ORDER BY rowid`))));
check('M5 no artist, artwork, image, version or publication row changes', after === before);

await S.mf.dispose();
if (ok.every(Boolean)) console.log(`PASS · ${ok.length}/${ok.length}`); else { console.error(`FAIL · ${ok.filter(Boolean).length}/${ok.length}`); process.exitCode = 1; }
