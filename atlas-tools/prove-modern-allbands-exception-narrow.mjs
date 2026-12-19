#!/usr/bin/env node
/* PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS — proves the founder exception in validate-image-provenance.js is
   narrow: it admits exactly the 13 declared Modern Garden Rooms card images (14 until 19 Dec 2026, when the founder
   withdrew loghouse-eco-5x3-rendered: its illustration showed a pitched roof; see PN-FDR-2026-12-19-LOGHOUSE-5X3-WITHDRAWN) (text-prompt-only originals, each with
   its recorded generation prompt and no reference inputs) and refuses every widening. Supersedes prove-m1020-exception-narrow.mjs, whose three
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
  if (recs.length !== 13) { console.log('FAIL  expected 13 records under ' + DEC + ', found ' + recs.length); fails++; return; }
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
  mut('baseline: the 13 declared images pass', null, null, true);
  mut('the recorded prompt is removed', ({ recs: [r] }) => { delete r.prompt; });
  mut('the prompt is emptied', ({ recs: [r] }) => { r.prompt = ''; });
  mut('a reference input is added', ({ recs: [r] }) => { r.reference_inputs = ['https://example.ie/photo.jpg']; });
  mut('original PNG hash changed', ({ recs: [r] }) => { r.original.sha256 = '0'.repeat(64); });
  mut('Atlas ids swapped between two cards', ({ atlas: [a, b] }) => { const k = a.atlas_product_id; a.atlas_product_id = b.atlas_product_id; b.atlas_product_id = k; });
  mut('product keys swapped between two cards', ({ keyed: [a, b] }) => { const k = a.product_key; a.product_key = b.product_key; b.product_key = k; });
  mut('a withdrawn card id is claimed', ({ atlas: [r] }) => { r.atlas_product_id = 'recXi7u4Hv7tTcB80'; });
  mut('extra surface (discovery)', ({ recs: [r] }) => { r.permitted_surfaces = ['product-card', 'discovery']; });
  mut('supplier permission claimed as granted', ({ recs: [r] }) => { r.supplier_permission.status = 'GRANTED'; });
  mut('caption changed in a record', ({ recs: [r] }) => { r.visible_caption = 'Photograph.'; });
  mut('attested form mixed in', ({ recs: [r] }) => { r.reference_disclosure = { status: 'UNCERTAIN', statement: 'x', evidence: 'x' }; });
  mut('a fifteenth AI image claims the decision', ({ reg }) => {
    const o = reg.records.find(x => x.class === 'AI_ILLUSTRATION' && x.decision_ref && x.decision_ref !== DEC && Array.isArray(x.reference_inputs) && x.prompt);
    o.decision_ref = DEC; });
} finally { writeFileSync(R, regOrig); writeFileSync(H, pageOrig); }
console.log(fails ? `MODERN ALL-BANDS EXCEPTION · ${fails} FAILED`
  : `MODERN ALL-BANDS EXCEPTION · OK — pinned to 13 files and originals, their products, one surface, exact captions; ${cases - 1}/${cases - 1} faults caught`);
process.exit(fails ? 1 : 0);
