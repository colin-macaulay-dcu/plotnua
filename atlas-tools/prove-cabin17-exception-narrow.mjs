#!/usr/bin/env node
/* PN-FDR-2026-12-16-CABIN17-AI-CARD — proves the founder exception in validate-image-provenance.js is narrow:
   it admits exactly the declared Cabin 17m2 card image and refuses every widening. Restores both files after. */
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const R='image-provenance-records.json', H='your-plot.html';
const regOrig=readFileSync(R,'utf8'), pageOrig=readFileSync(H,'utf8');
const run=()=>{ try{ execFileSync('node',['atlas-tools/validate-image-provenance.js'],{stdio:'pipe'}); return 'PASSED'; }catch(e){ const o=String(e.stdout); return 'FAILED: '+(o.match(/FAIL\s+(P\d+[a-z]?)/g)||[]).join(', '); } };
let fails=0;
const mut=(name,fr,fp,expectPass=false)=>{ const reg=JSON.parse(regOrig); const rec=reg.records.find(r=>r.decision_ref==='PN-FDR-2026-12-16-CABIN17-AI-CARD'); fr&&fr(rec,reg); writeFileSync(R,JSON.stringify(reg,null,2)+'\n'); writeFileSync(H,fp?fp(pageOrig):pageOrig); const res=run(); const good = expectPass ? res==='PASSED' : res!=='PASSED'; if(!good) fails++; console.log((good?'ok    ':'FAIL  ')+name+'  -> '+res); };
try {
  mut('baseline: the declared exception passes', null, null, true);
  mut('another product id', r=>{r.atlas_product_id='recompzydsCVirAt1';});
  mut('extra surface (discovery)', r=>{r.permitted_surfaces=['product-card','discovery'];});
  mut('permission claimed as granted', r=>{r.supplier_permission.status='GRANTED';});
  mut('reference not disclosed', r=>{r.reference_disclosure.statement='No reference.';});
  mut('caption changed in record', r=>{r.visible_caption='AI illustration.';});
  mut('caption removed from page', null, p=>p.split('AI illustration of this model. Supplier-approved imagery pending.').join('AI illustration.'));
  mut('second AI image claims product-card', (r,reg)=>{ const o=reg.records.find(x=>x.class==='AI_ILLUSTRATION' && x!==r); o.permitted_surfaces=['product-card']; });
  mut('second AI image claims the decision', (r,reg)=>{ const o=reg.records.find(x=>x.class==='AI_ILLUSTRATION' && x!==r); o.decision_ref='PN-FDR-2026-12-16-CABIN17-AI-CARD'; });
  mut('depicts_named_organisation true', r=>{r.depicts_named_organisation=true;});
} finally { writeFileSync(R,regOrig); writeFileSync(H,pageOrig); }
console.log(fails ? `CABIN17 EXCEPTION · ${fails} FAILED` : 'CABIN17 EXCEPTION · OK — pinned to one file, one product, one surface, one caption; 9/9 faults caught');
process.exit(fails?1:0);
