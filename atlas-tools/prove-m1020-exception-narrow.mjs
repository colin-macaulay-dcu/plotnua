#!/usr/bin/env node
/* PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS — proves the founder exception in validate-image-provenance.js is
   narrow: it admits exactly the three declared Modern €10k–€20k card images on their named product keys and
   refuses every widening. Restores both files after. */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const R = 'image-provenance-records.json', H = 'your-plot.html';
const DEC = 'PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS';
const CAP = 'AI illustration. Design details may vary. Supplier-approved imagery pending.';
const regOrig = readFileSync(R, 'utf8'), pageOrig = readFileSync(H, 'utf8');
const run = () => { try { execFileSync('node', ['atlas-tools/validate-image-provenance.js'], { stdio: 'pipe' }); return 'PASSED'; }
  catch (e) { const o = String(e.stdout); return 'FAILED: ' + (o.match(/FAIL\s+(P\d+[a-z]?)/g) || []).join(', '); } };
let fails = 0, cases = 0;
const mut = (name, fr, fp, expectPass = false) => {
  const reg = JSON.parse(regOrig);
  const recs = reg.records.filter(r => r.decision_ref === DEC);
  if (recs.length !== 3) { console.log('FAIL  expected three records under ' + DEC + ', found ' + recs.length); fails++; return; }
  fr && fr(recs, reg);
  writeFileSync(R, JSON.stringify(reg, null, 2) + '\n');
  writeFileSync(H, fp ? fp(pageOrig) : pageOrig);
  const res = run(); cases++;
  const good = expectPass ? res === 'PASSED' : res !== 'PASSED';
  if (!good) fails++;
  console.log((good ? 'ok    ' : 'FAIL  ') + name + '  -> ' + res);
};
try {
  mut('baseline: the three declared images pass', null, null, true);
  mut('an Atlas product id is claimed', ([r]) => { r.atlas_product_id = 'recMklMPlZN6DAmwc'; });
  mut('product keys swapped between two cards', ([a, b]) => { const k = a.product_key; a.product_key = b.product_key; b.product_key = k; });
  mut('extra surface (discovery)', ([r]) => { r.permitted_surfaces = ['product-card', 'discovery']; });
  mut('supplier permission claimed as granted', ([r]) => { r.supplier_permission.status = 'GRANTED'; });
  mut('a reference input is added', ([r]) => { r.reference_inputs = ['https://www.shedfactoryireland.ie/media/catalog/product/x.webp']; });
  mut('caption changed in a record', ([, r]) => { r.visible_caption = 'AI illustration.'; });
  mut('caption removed from the page', null, p => p.split(CAP).join('Illustration.'));
  mut('a record points at a different file', ([, , r]) => { r.asset = 'assets/img/c54ff25e413b6ae7.webp'; r.sha256 = 'c54ff25e413b6ae72c4d5b1aeebf79db5724d9fdb7f19881cd8034461ae4877d'; });
  mut('a fourth AI image claims the decision and a product key', (recs, reg) => {
    const o = reg.records.find(x => x.class === 'AI_ILLUSTRATION' && x.decision_ref !== DEC && x.atlas_product_id);
    o.decision_ref = DEC; o.product_key = 'shed-factory-ultimate-omg-16x10'; delete o.atlas_product_id; });
  mut('depicts_named_organisation true', ([r]) => { r.depicts_named_organisation = true; });
} finally { writeFileSync(R, regOrig); writeFileSync(H, pageOrig); }
console.log(fails ? `M1020 EXCEPTION · ${fails} FAILED`
  : `M1020 EXCEPTION · OK — pinned to three files, three product keys, one surface, one caption; ${cases - 1}/${cases - 1} faults caught`);
process.exit(fails ? 1 : 0);
