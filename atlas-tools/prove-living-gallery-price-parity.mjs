#!/usr/bin/env node
/* PLOTNUA · Living in the Garden on-page gallery ↔ Your Plot price parity (21 Dec 2026, overhaul in draft).

   The gallery replaced the page's Maker Explorer, so the explorer's parity guarantee (prove-explorer-price-parity.mjs,
   founder approval 4 Nov 2026) moves here. Runs Your Plot's OWN price contract -- pnPriceView() and its helpers, lifted
   verbatim from your-plot.html at run time, as normalizePoolProduct() hands each product over -- on every garden-room
   product, and compares the result with that building's price in the gallery data (#dg-data).

     P1  every garden-room product in the universe is listed once in Garden Rooms, and nothing else is
     P2  a figure Your Plot shows (known, EUR) is the gallery's figure: the price line carries it and the filter figure equals it
     P3  where Your Plot shows no figure (not currently verified, held, quote-only, none, ambiguous), the gallery shows none --
         except Your Plot's own supply-only figure (pnSlSupplyOnlyFigure's rule: Partially Verified, product-specific, EUR,
         adjudicated, no hold or quote-only, checked within the last 180 days), shown with "Supply only" beside it
     P4  a known non-EUR figure is shown as Your Plot words it and never counts for a euro filter
     P5  a dated figure carries the last day it may be shown (fu): the R-MATCH priceFreshUntil, or 180 days after the last
         price check for a supply-only figure; a figure past that day must already be gone (the daily expiry job)
     P6  a figure is never shown without what it covers beside it (the card's price tag, or its installation line)
     P7  fault test: each planted mismatch is caught

   node atlas-tools/prove-living-gallery-price-parity.mjs [--faults] */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(ROOT, 'your-plot.html'), 'utf8');
const a = page.indexOf('const PB046_NO_PRICE'), z = page.indexOf('function pnPriceDelta');
if (a < 0 || z < a) { console.log('GALLERY PRICE PARITY · REFUSED — pnPriceView not found in your-plot.html'); process.exit(2); }
const ctx = { window: {} };
vm.createContext(ctx);
/* PLOTNUA_PRICE_AS_OF (as the gate sets it): Your Plot's own clock reads that day too, so both sides judge the same date. */
const ASOF = process.env.PLOTNUA_PRICE_AS_OF;
if (ASOF) vm.runInContext('(() => { const D0 = Date; const t = D0.parse(' + JSON.stringify(ASOF + 'T12:00:00Z') + '); globalThis.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(t); } static now() { return t; } }; })();', ctx);
vm.runInContext(page.slice(a, z) + '\n;globalThis.__view = pnPriceView; globalThis.__gov = pnPriceGoverned; globalThis.__cur = pnPriceIsCurrent; globalThis.__st = pnPriceStateOf;', ctx);
const view = ctx.__view;
const TODAY = process.env.PLOTNUA_PRICE_AS_OF || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const U = JSON.parse(fs.readFileSync(path.join(ROOT, 'garden-room-recommendation-universe-v1.json'), 'utf8')).products;
/* PN-FDR-2026-12-27-LG-GALLERY-HOLDS-9: a Garden Rooms listing named in the founder's gallery-only hold register is
   kept off the gallery on purpose. P1 then requires it to be ABSENT from the page (and still in the universe). */
const HOLDS_FILE = path.join(ROOT, 'atlas-tools', 'prototypes', 'garden-buildings', 'lg-gallery-holds.json');
const GALLERY_HELD = new Set(fs.existsSync(HOLDS_FILE) ? JSON.parse(fs.readFileSync(HOLDS_FILE, 'utf8')).holds.filter(h => (h.collection || 'rooms') === 'rooms').map(h => h.productId) : []);
const html = fs.readFileSync(path.join(ROOT, 'discovery-living-in-the-garden.html'), 'utf8');
const m = html.match(/<script type="application\/json" id="dg-data">([\s\S]*?)<\/script>/);
if (!m) { console.log('GALLERY PRICE PARITY · REFUSED — the gallery data is not on the page'); process.exit(2); }
const DATA = JSON.parse(m[1].replace(/<\\\//g, '</'));

const euro = n => '\u20AC' + Math.round(n).toLocaleString('en-IE');
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
function supplyOnly(r) {   /* pnSlSupplyOnlyFigure's conditions, read from the record (the scope check is the line's tag) */
  const e = r.priceEvidence || {};
  if (e.presentationHold || e.quoteOnly || e.adjudication !== 'adjudicated') return null;
  if (e.status !== 'Partially Verified' || e.evidenceScope !== 'Product-Specific' || e.currency !== 'EUR') return null;
  const amount = typeof e.base === 'number' ? e.base : Number(String(e.base || '').replace(/[^\d.]/g, ''));
  const chk = (r.priceEvidenceRef || {}).lastPriceCheck;
  if (!amount || !/^\d{4}-\d{2}-\d{2}$/.test(chk || '')) return null;
  return { amount, until: addDays(chk, 180), checked: chk };
}

function check(D) {
  const bad = [], tally = {};
  const G = new Map(); let dup = 0;
  for (const p of D.products) { if (G.has(p.id)) dup++; G.set(p.id, p); }
  if (dup) bad.push('P1 duplicated buildings: ' + dup);
  const ids = new Set(U.map(r => r.id));
  for (const id of G.keys()) if (!ids.has(id)) bad.push('P1 not in the universe: ' + id);
  for (const id of GALLERY_HELD) if (!ids.has(id)) bad.push('P1 gallery hold names a product not in the universe: ' + id);
  for (const r of U) {
    const g = G.get(r.id);
    if (GALLERY_HELD.has(r.id)) { if (g) bad.push('P1 gallery-held but listed: ' + r.id); continue; }
    if (!g) { bad.push('P1 not listed: ' + r.id); continue; }
    const P0 = { priceState: r.priceState, priceFreshUntil: r.priceFreshUntil };
    const gov = ctx.__gov(P0);
    const P = { price: (typeof r.price === 'number' && isFinite(r.price) && r.price > 0 && (!gov || r.priceState === 'held' || ctx.__cur(P0))) ? r.price : undefined,
                currency: r.currency || undefined, priceEvidence: r.priceEvidence || undefined,
                priceFreshUntil: (typeof r.priceFreshUntil === 'string') ? r.priceFreshUntil : undefined, priceState: gov ? ctx.__st(P0) : undefined };
    const v = view(P);
    const line = g.lines.find(l => l.c.includes('is-price')) || { p: [''] };
    const inst = g.lines.find(l => l.c.includes('is-install'));
    const main = line.p[0] || '', tag = line.p[1] || (inst ? inst.p[inst.p.length - 1] : '');
    const fig = /[\u20AC\u00A3$]\s?\d/.test(main);
    let k;
    if (fig && !tag) bad.push(`P6 ${r.id}: a figure without what it covers: "${main}"`);
    const so0 = fig && !v.known ? supplyOnly(r) : null;
    const want = !fig ? null : so0 ? so0.until : (r.priceState === 'eligible' && r.priceFreshUntil) ? r.priceFreshUntil : null;
    if (fig && (g.fu || null) !== want) bad.push(`P5 ${r.id}: last day ${g.fu || 'none'}, the record's ${want || 'none'}`);
    if (g.fu && TODAY > g.fu && (fig || g.lo != null)) bad.push(`P5 ${r.id}: a figure past its last day (${g.fu}) is still on the page`);
    if (v.known && v.currency === 'EUR') {
      k = 'figure (EUR)';
      if (!main.includes(euro(v.amount))) bad.push(`P2 ${r.id}: Your Plot ${v.display}, gallery "${main}"`);
      if (g.lo !== v.amount) bad.push(`P2 ${r.id}: filter figure ${g.lo}, Your Plot ${v.amount}`);
    } else if (v.known) {
      k = 'figure (' + v.currency + ')';
      if (!main.includes(v.display.replace(/^From /, ''))) bad.push(`P4 ${r.id}: Your Plot ${v.display}, gallery "${main}"`);
      if (g.lo != null) bad.push(`P4 ${r.id}: a ${v.currency} figure counts for the euro filters`);
    } else if (fig) {
      const so = supplyOnly(r);
      k = 'supply-only figure';
      if (!so) bad.push(`P3 ${r.id}: Your Plot shows no figure (${v.kind}), gallery "${main}"`);
      else {
        if (!main.includes(euro(so.amount)) || g.lo !== so.amount) bad.push(`P3 ${r.id}: supply-only figure ${euro(so.amount)}, gallery "${main}"`);
        if (!/supply only/i.test(tag)) bad.push(`P3 ${r.id}: a supply-only figure without "Supply only" beside it`);
        if (TODAY < so.checked) bad.push(`P3 ${r.id}: price checked in the future`);
      }
    } else {
      k = 'no figure (' + v.kind + ')';
      if (g.lo != null) bad.push(`P3 ${r.id}: no figure shown, but one counts for the filters`);
    }
    tally[k] = (tally[k] || 0) + 1;
  }
  return { bad, tally };
}

const clone = () => JSON.parse(JSON.stringify(DATA));
const first = pred => (d) => d.products.find(pred);
const priced = p => p.lo != null && /^\u20AC/.test((p.lines.find(l => l.c.includes('is-price')) || { p: [''] }).p[0]);
const FAULTS = [
  ['P1 a building dropped', d => { d.products.splice(0, 1); }],
  ['P1 a building listed twice', d => { d.products.push(JSON.parse(JSON.stringify(d.products[0]))); }],
  ['P2 a figure edited', d => { const p = first(p => priced(p) && !(p.lines.find(l => l.c.includes('is-price')).p[1] || '').match(/supply/i))(d); p.lines.find(l => l.c.includes('is-price')).p[0] = euro(p.lo + 1000); p.lo += 1000; }],
  ['P2 the filter figure edited', d => { const p = first(priced)(d); p.lo += 1; }],
  ['P3 a figure shown where Your Plot shows none', d => { const p = first(p => p.lo == null && !/[\u20AC\u00A3$]\s?\d/.test((p.lines.find(l => l.c.includes('is-price')) || { p: [''] }).p[0]))(d); p.lines.find(l => l.c.includes('is-price')).p = ['\u20AC9,999', 'Installed price']; p.lo = p.hi = 9999; p.fu = '2099-01-01'; }],
  ['P5 a figure kept past its last day', d => { const p = first(priced)(d); p.fu = '2020-01-01'; }],
  ['P5 a figure without its last day', d => { const p = first(priced)(d); p.fu = null; }],
  ['P6 a figure without its scope', d => { const p = first(priced)(d); p.lines.find(l => l.c.includes('is-price')).p = [p.lines.find(l => l.c.includes('is-price')).p[0]]; p.lines = p.lines.filter(l => !l.c.includes('is-install')); }],
];

const real = check(DATA);
if (process.argv.includes('--faults')) {
  if (real.bad.length) { console.log('GALLERY PRICE PARITY FAULTS · the real page must pass first'); process.exit(1); }
  let missed = 0;
  for (const [name, fn] of FAULTS) {
    const d = clone(); fn(d);
    const hit = check(d).bad.some(b => b.startsWith(name.slice(0, 2)));
    console.log('  ' + (hit ? 'CAUGHT' : 'MISSED') + '  ' + name); if (!hit) missed++;
  }
  console.log('GALLERY PRICE PARITY FAULTS · ' + (missed ? 'FAILED' : 'OK') + ' — ' + (FAULTS.length - missed) + '/' + FAULTS.length + ' caught');
  process.exit(missed ? 1 : 0);
}
if (real.bad.length) {
  for (const b of real.bad.slice(0, 40)) console.log('FAIL ' + b);
  console.log('GALLERY PRICE PARITY · REFUSED — ' + real.bad.length + ' problem(s), as of ' + TODAY); process.exit(2);
}
console.log('GALLERY PRICE PARITY · OK — as of ' + TODAY + ', ' + U.length + ' garden rooms: ' + Object.entries(real.tally).map(([k, n]) => n + ' ' + k).join(', '));
