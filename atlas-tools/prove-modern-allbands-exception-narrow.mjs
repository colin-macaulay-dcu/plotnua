#!/usr/bin/env node
/* PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS — proves the founder exception in validate-image-provenance.js is
   narrow: it admits exactly the 14 declared Modern Garden Rooms card images (text-prompt-only originals whose prompt
   text was not retained) and refuses every widening. Supersedes prove-m1020-exception-narrow.mjs, whose three
   records were replaced by this decision. Restores both files after. */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const R = 'image-provenance-records.json', H = 'your-plot.html';
const DEC = 'PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS';
const regOrig = readFileSync(R, 'utf8'), pageOrig = readFileSync(H, 'utf8');
const run = () => { try { execFileSync('node', ['atlas-tools/validate-image-provenance.js'], { stdio: 'pipe' }); return 'PASSED'; }
  catch (e) { const o = String(e.stdout); return 'FAILED: ' + (o.match(/FAIL\s+(P\d+[a-z]?)/g) || []).join(', '); } };
let fails = 0, cases = 0;
const mut = (name, fr, fp, expectPass = false) => {
  const reg = JSON.parse(regOrig);
  const recs = reg.records.filter(r => r.decision_ref === DEC);
  if (recs.length !== 14) { console.log('FAIL  expected 14 records under ' + DEC + ', found ' + recs.length); fails++; return; }
  const atlas = recs.filter(r => r.atlas_product_id), keyed = recs.filter(r => r.product_key);
  fr && fr({ recs, atlas, keyed, reg });
  writeFileSync(R, JSON.stringify(reg, null, 2) + '\n');
  writeFileSync(H, fp ? fp(pageOrig) : pageOrig);
  const res = run(); cases++;
  const good = expectPass ? res === 'PASSED' : res !== 'PASSED';
  if (!good) fails++;
  console.log((good ? 'ok    ' : 'FAIL  ') + name + '  -> ' + res);
};
try {
  mut('baseline: the 14 declared images pass', null, null, true);
  mut('a prompt is invented', ({ recs: [r] }) => { r.prompt = 'A garden room.'; });
  mut('prompt_basis removed', ({ recs: [r] }) => { delete r.prompt_basis; });
  mut('prompt_status changed', ({ recs: [r] }) => { r.prompt_status = 'RECORDED'; });
  mut('a reference input is added', ({ recs: [r] }) => { r.reference_inputs = ['https://example.ie/photo.jpg']; });
  mut('original PNG hash changed', ({ recs: [r] }) => { r.original.sha256 = '0'.repeat(64); });
  mut('AI credential summary removed', ({ recs: [r] }) => { r.original.content_credentials = 'none'; });
  mut('Atlas ids swapped between two cards', ({ atlas: [a, b] }) => { const k = a.atlas_product_id; a.atlas_product_id = b.atlas_product_id; b.atlas_product_id = k; });
  mut('product keys swapped between two cards', ({ keyed: [a, b] }) => { const k = a.product_key; a.product_key = b.product_key; b.product_key = k; });
  mut('a withdrawn card id is claimed', ({ atlas: [r] }) => { r.atlas_product_id = 'recXi7u4Hv7tTcB80'; });
  mut('extra surface (discovery)', ({ recs: [r] }) => { r.permitted_surfaces = ['product-card', 'discovery']; });
  mut('supplier permission claimed as granted', ({ recs: [r] }) => { r.supplier_permission.status = 'GRANTED'; });
  mut('caption changed in a record', ({ recs: [r] }) => { r.visible_caption = 'Photograph.'; });
  mut('human review removed', ({ recs: [r] }) => { delete r.human_review; });
  mut('attested form mixed in', ({ recs: [r] }) => { r.reference_disclosure = { status: 'UNCERTAIN', statement: 'x', evidence: 'x' }; });
  mut('a fifteenth AI image claims the decision', ({ reg }) => {
    const o = reg.records.find(x => x.asset === 'assets/img/6edf28bcf8c68a85.webp');
    o.decision_ref = DEC; delete o.prompt; o.prompt_status = 'UNAVAILABLE'; o.prompt_basis = { status: 'X', statement: 'x' }; });
} finally { writeFileSync(R, regOrig); writeFileSync(H, pageOrig); }
console.log(fails ? `MODERN ALL-BANDS EXCEPTION · ${fails} FAILED`
  : `MODERN ALL-BANDS EXCEPTION · OK — pinned to 14 files and originals, their products, one surface, exact captions; ${cases - 1}/${cases - 1} faults caught`);
process.exit(fails ? 1 : 0);
