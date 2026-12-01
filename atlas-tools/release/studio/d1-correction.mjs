// PlotArt Studio · verified data correction runner (automated release governance, founder approval 30 Nov 2026).
// Used ONLY by studio-d1-migration.yml for a migration that migration-check.py classes "correction" (correction.py),
// alongside the workflow's existing safeguards (two verified backups first, d1-snapshot.mjs: only declared tables changed
// and the gallery order identical). Logs are public: it prints table names, the record id, the two public addresses,
// counts and PASS/FAIL, never other row contents.
//   node d1-correction.mjs preflight <correction.json>                     read-only: apply | complete | done, or FAIL
//   node d1-correction.mjs save      <correction.json> <snapshot file>     row-level fingerprints (read-only)
//   node d1-correction.mjs apply     <correction.json> <migration.sql>     ONE D1 batch (a transaction): both statements or neither
//   node d1-correction.mjs verify    <correction.json> <snapshot file>     the end state and that nothing else changed
// Environment: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, STUDIO_D1_DATABASE_ID (D1_API_BASE only for local tests).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const [mode, cfile, arg] = process.argv.slice(2);
const C = JSON.parse(readFileSync(cfile, 'utf8'));
const fail = m => { console.log('FAIL  ' + m); process.exit(1); };
for (const k of ['table', 'column', 'key', 'id', 'old', 'new', 'detail']) if (typeof C[k] !== 'string' || !C[k]) fail(`correction values incomplete (${k})`);
if (!/^[a-z_]+$/.test(C.table) || !/^[a-z_]+$/.test(C.column) || !/^[a-z_]+$/.test(C.key)) fail('unexpected identifiers');
const base = process.env.D1_API_BASE || `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/d1/database/${process.env.STUDIO_D1_DATABASE_ID}`;
const H = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');

async function query(sql, params = []) {
  const r = await fetch(`${base}/query`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN || ''}` },
    body: JSON.stringify(params.length ? { sql, params } : { sql }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(`the database refused the request (${r.status}${j.errors && j.errors[0] ? ': ' + String(j.errors[0].message).slice(0, 160) : ''})`);
  return j.result;                                    // one entry per statement: { results, meta }
}
const rows = async (sql, params) => (await query(sql, params))[0].results;

async function state() {
  const rec = await rows(`SELECT ${C.column} AS v FROM ${C.table} WHERE ${C.key} = ?`, [C.id]);
  const holdersNew = (await rows(`SELECT ${C.key} AS k FROM ${C.table} WHERE ${C.column} = ?`, [C.new])).map(r => r.k);
  const holdersOld = (await rows(`SELECT ${C.key} AS k FROM ${C.table} WHERE ${C.column} = ?`, [C.old])).map(r => r.k);
  const audit = (await rows("SELECT COUNT(*) AS n FROM audit WHERE action = 'data_correction' AND artist_id = ? AND detail = ?", [C.id, C.detail]))[0].n;
  return { rec, holdersNew, holdersOld, audit };
}

// The only states a correction may meet. Anything else (record missing or duplicated, another value, the new address
// held by someone else, duplicate audit rows) fails closed before anything is written.
function classify(s) {
  if (s.rec.length !== 1) return { ok: false, why: `${s.rec.length} records have ${C.key} = ${C.id} (expected exactly one)` };
  const v = s.rec[0].v;
  if (v === C.old && s.holdersNew.length === 0 && s.audit === 0 && s.holdersOld.length === 1) return { ok: true, state: 'apply' };
  if (v === C.new && s.holdersNew.length === 1 && s.holdersOld.length === 0 && s.audit === 0) return { ok: true, state: 'complete' };   // only the audit row is missing
  if (v === C.new && s.holdersNew.length === 1 && s.holdersOld.length === 0 && s.audit === 1) return { ok: true, state: 'done' };
  return { ok: false, why: `unexpected data: ${C.table}.${C.column} for ${C.id} is ${v === C.old ? 'the expected previous value' : v === C.new ? 'already the new value' : 'neither the expected previous nor the new value'}; ` +
    `${s.holdersNew.length} record(s) hold the new value, ${s.holdersOld.length} the old; ${s.audit} audit row(s) for this correction` };
}

async function snapshot() {
  const all = await rows(`SELECT * FROM ${C.table} ORDER BY rowid`);
  const target = all.filter(r => r[C.key] === C.id);
  const others = Object.fromEntries(all.filter(r => r[C.key] !== C.id).map(r => [r[C.key], H(r)]));
  const strip = r => Object.fromEntries(Object.entries(r).filter(([k]) => k !== C.column && k !== 'updated_at'));
  const maxAudit = (await rows('SELECT COALESCE(MAX(id), 0) AS m, COUNT(*) AS n FROM audit'))[0];
  const auditRows = H(await rows('SELECT * FROM audit ORDER BY id'));
  return { rows: all.length, others, target: target.length === 1 ? H(strip(target[0])) : null, auditMax: maxAudit.m, auditCount: maxAudit.n, auditRows };
}

try {
  if (mode === 'preflight') {
    const c = classify(await state());
    if (!c.ok) fail(c.why + ' — nothing was changed');
    console.log(`PASS  ${C.table}.${C.column} for ${C.id}: ${C.old} -> ${C.new} · state: ${c.state}`);
    console.log(`STATE=${c.state}`);
  } else if (mode === 'save') {
    writeFileSync(arg, JSON.stringify({ state: classify(await state()), snap: await snapshot() }));
    console.log('row-level fingerprints recorded');
  } else if (mode === 'apply') {
    const before = classify(await state());       // recheck immediately before the write (the SQL rechecks again inside the batch)
    if (!before.ok) fail(before.why + ' — nothing was changed');
    if (before.state === 'done') { console.log('already applied: nothing to write'); process.exit(0); }
    const sql = readFileSync(arg, 'utf8');
    const res = await query(sql);                  // both statements in ONE request: a D1 batch, applied as a single transaction
    if (!Array.isArray(res) || res.length !== 2) fail(`the database ran ${Array.isArray(res) ? res.length : 0} statements (expected exactly 2)`);
    const ch = res.map(r => (r.meta && Number(r.meta.changes)) || 0);
    console.log(`applied as one batch · ${C.table} rows changed: ${ch[0]} · audit rows written: ${ch[1]}`);
    if (before.state === 'apply' && !(ch[0] === 1 && ch[1] === 1)) fail('the record no longer held the expected previous value at the moment of the write, or the new value was taken (concurrent change): see verification');
    if (before.state === 'complete' && !(ch[0] === 0 && ch[1] === 1)) fail('the missing audit row was not completed');
  } else if (mode === 'verify') {
    const saved = JSON.parse(readFileSync(arg, 'utf8'));
    const now = await snapshot(), c = classify(await state());
    const problems = [];
    if (!(c.ok && c.state === 'done')) problems.push(c.ok ? `end state is "${c.state}", not done` : c.why);
    if (now.rows !== saved.snap.rows) problems.push(`${C.table} has ${now.rows} records, had ${saved.snap.rows}`);
    const changedOthers = Object.keys(saved.snap.others).filter(k => now.others[k] !== saved.snap.others[k]).length + Object.keys(now.others).filter(k => !(k in saved.snap.others)).length;
    if (changedOthers) problems.push(`${changedOthers} other ${C.table} record(s) changed`);
    if (now.target !== saved.snap.target) problems.push(`a field other than ${C.column} or updated_at changed on ${C.id}`);
    const expectNew = saved.state.ok && saved.state.state !== 'done' ? 1 : 0;
    const added = await rows('SELECT action, artist_id, detail FROM audit WHERE id > ? ORDER BY id', [saved.snap.auditMax]);
    const ours = added.filter(r => r.action === 'data_correction' && r.artist_id === C.id && r.detail === C.detail).length;
    if (ours !== expectNew) problems.push(`${ours} audit row(s) for this correction were written (expected ${expectNew})`);
    if (added.length !== now.auditCount - saved.snap.auditCount) problems.push('audit rows were removed');
    if (problems.length) fail(problems.join('; '));
    console.log(`PASS  ${C.table}.${C.column} for ${C.id} is ${C.new}; exactly one record changed, only ${C.column} and updated_at; ${expectNew} audit row written; ` +
      `${added.length - ours} unrelated audit row(s) appeared meanwhile`);
  } else fail('usage: preflight | save | apply | verify');
} catch (e) { fail(String(e.message || e).slice(0, 300)); }
