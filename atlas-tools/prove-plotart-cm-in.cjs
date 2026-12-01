'use strict';
// PlotArt centimetres and inches (founder approval 1 Dec 2026). Proves that the three copies of the rounding rule --
// atlas-tools/plotart_gallery_pages.py (published pages), worker/plotart-studio/src/render.js (Studio preview) and
// plotart/assets/plotart-wall-size.js (size calculator) -- give identical text, that rounding is decimal half up (not the
// language's own rounding), and that converted calculator limits never reject a valid centimetre figure.
//   node atlas-tools/prove-plotart-cm-in.cjs
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const calc = require('../plotart/assets/plotart-wall-size.js');
let count = 0;
const check = (name, fn) => { fn(); count++; console.log('PASS ' + name); };

(async () => {
  const R = await import(path.join(ROOT, 'worker/plotart-studio/src/render.js'));
  const py = (code, input) => {
    const r = spawnSync('python3', ['-c', `import json, sys; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'atlas-tools'))})\nimport plotart_gallery_pages as P\n` + code],
      { input: JSON.stringify(input), encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error(r.stderr);
    return JSON.parse(r.stdout);
  };

  // 1. Explicit midpoints and boundaries, where native rounding gives a different answer.
  check('sizes are read as the decimal written, not the binary value: 1.005 -> 1,005,000 millionths (1.005*100 = 100.4999...)', () => {
    assert.equal(Math.floor(1.005 * 100 + 0.5), 100);                         // what naive arithmetic gives
    assert.equal(R.cmMillionths(1.005), 1005000); assert.equal(calc.millionths('1.005'), 1005000);
    assert.deepEqual(py('print(json.dumps([P.cm_millionths(v) for v in json.load(sys.stdin)]))', [1.005, 0.1 + 0.2, 2.675, 0.00005, 1e-7]),
      [1005000, 300000, 2675000, 50, 0]);
    assert.equal(R.cmMillionths(0.1 + 0.2), 300000); assert.equal(R.cmMillionths(0.00005), 50); assert.equal(R.cmMillionths(1e-7), 0);
  });
  check('exact inch midpoints round up in all three: 0.127 cm = 0.05 in -> 0.1; 0.381 cm = 0.15 in -> 0.2; 1.143 cm = 0.45 in -> 0.5', () => {
    const vals = [0.127, 0.381, 1.143, 12.827, 0.1269, 0.3809];
    const want = ['0.1', '0.2', '0.5', '5.1', '0.0', '0.1'];   // 12.827 cm = 5.05 in exactly; 0.1269 and 0.3809 sit just below
    assert.deepEqual(vals.map(R.inchText), want); assert.deepEqual(vals.map(calc.inchText), want);
    assert.deepEqual(py('print(json.dumps([P.inch_text(v) for v in json.load(sys.stdin)]))', vals), want);
  });
  check('native rounding would disagree: Python round() is half to even, toFixed rounds the binary value', () => {
    assert.deepEqual(py('print(json.dumps([round(0.125, 2), round(2.5), "%.1f" % 0.25]))', null), [0.12, 2, '0.2']);
    assert.equal((2.675).toFixed(2), '2.67'); assert.equal((0.15).toFixed(1), '0.1');
    assert.equal(calc.cmTenths('0.15'), 0.2); assert.equal(calc.cmTenths('0.25'), 0.3);
  });
  check('calculator centimetres to 0.1 cm: one rounding, half up, on the figure as written (4.349 -> 4.3, 4.35 -> 4.4, 120.55 -> 120.6)', () => {
    assert.equal(calc.cmTenths('4.349'), 4.3); assert.equal(calc.cmTenths('4.35'), 4.4); assert.equal(calc.cmTenths('120.55'), 120.6);
    assert.equal(calc.cmTenths('120.54'), 120.5); assert.equal(calc.cmTenths('0.05'), 0.1); assert.equal(calc.cmTenths('0.0499999'), 0);
  });
  check('inches typed to centimetres: one rounding, half up (2.5 in = 6.35 cm -> 6.4; 2.495 in = 6.3373 cm -> 6.3; 7.5 in = 19.05 -> 19.1)', () => {
    assert.equal(calc.cmFromInches('2.5'), 6.4); assert.equal(calc.cmFromInches('2.495'), 6.3); assert.equal(calc.cmFromInches('7.5'), 19.1);
    assert.equal(calc.cmFromInches('55'), 139.7); assert.equal(calc.cmFromInches('55.1'), 140); assert.equal(calc.cmFromInches('abc'), null);
  });
  check('boundaries: 0 cm, 2.54 cm, 30.48 cm and the 0.1 in step', () => {
    for (const [v, t] of [[0, '0.0'], [2.54, '1.0'], [30.48, '12.0'], [0.126, '0.0'], [0.127, '0.1'], [0.381, '0.2']]) {
      assert.equal(R.inchText(v), t, String(v)); assert.equal(calc.inchText(v), t, String(v));
    }
  });
  check('known sizes and the calculator limits', () => {
    const known = { 100: '39.4', 70: '27.6', 120: '47.2', 5: '2.0', 30: '11.8', 600: '236.2', 1000: '393.7', 2000: '787.4', 3.5: '1.4' };
    for (const [v, t] of Object.entries(known)) { assert.equal(R.inchText(Number(v)), t); assert.equal(calc.inchText(v), t); }
  });

  // 2. The three implementations agree everywhere a size can be (Studio accepts 0.1-2000 cm).
  check('Python, Studio and calculator agree on every 0.01 cm from 0 to 2,000 cm (200,001 values)', () => {
    const vals = []; for (let h = 0; h <= 200000; h++) vals.push(h / 100);
    const pyOut = py('print(json.dumps([P.inch_text(v) for v in json.load(sys.stdin)]))', vals);
    for (let i = 0; i < vals.length; i++) {
      const a = R.inchText(vals[i]), b = calc.inchText(vals[i]);
      if (a !== pyOut[i] || b !== pyOut[i]) assert.fail(`${vals[i]} cm: python ${pyOut[i]}, studio ${a}, calculator ${b}`);
    }
  });
  check('... on every exact inch midpoint up to 2,000 cm, and on awkward binary values (x.xx5, long decimals, 1e-7)', () => {
    const vals = [0.0000001, 1.005, 1.015, 1.025, 2.675, 4.345, 10.005, 33.335, 120.555, 0.1 + 0.2, 1 / 3, 2 / 3, 199.995, 1999.995];
    for (let k = 0; k < 7874; k++) vals.push(Number(((2 * k + 1) * 127 / 1000).toFixed(3)));   // 0.127 x odd = exact x.x5 in
    const pyOut = py('print(json.dumps([[P.cm_millionths(v), P.inch_text(v)] for v in json.load(sys.stdin)]))', vals);
    vals.forEach((v, i) => { assert.deepEqual([R.cmMillionths(v), R.inchText(v)], pyOut[i], String(v)); assert.equal(calc.inchText(v), pyOut[i][1], String(v)); });
    for (let k = 0; k < 7874; k++) assert.equal(Number(R.inchText(vals[14 + k])) * 10, k + 1, 'midpoint ' + vals[14 + k]);
  });
  check('every published artwork: the page text (Python) equals the Studio preview text, cm first', () => {
    const works = [];
    for (const slug of fs.readdirSync(path.join(ROOT, 'plotart/artists'))) {
      const f = path.join(ROOT, 'plotart/artists', slug, 'gallery.json');
      if (fs.existsSync(f)) for (const w of JSON.parse(fs.readFileSync(f, 'utf8')).works) works.push({ h_cm: w.h_cm, w_cm: w.w_cm, d_cm: w.d_cm });
    }
    assert.ok(works.length > 100, 'published works found');
    const pyOut = py('print(json.dumps([P.size_text(w) for w in json.load(sys.stdin)]))', works);
    works.forEach((w, i) => {
      assert.equal(R.sizeText(w), pyOut[i]);
      assert.match(pyOut[i], /^[\d.]+(\u00a0×\u00a0[\d.]+){1,2}\u00a0cm \([\d.]+(\u00a0×\u00a0[\d.]+){1,2}\u00a0in\)$/);   // breaks only before the inches
    });
    console.log(`     (${works.length} works, ${works.filter(w => w.d_cm).length} with a depth)`);
  });
  check('search metadata stays in centimetres: size_line()[0] has no inches', () => {
    assert.equal(py('print(json.dumps(P.size_line(json.load(sys.stdin))[0]))', { h_cm: 100, w_cm: 70, d_cm: 3.5 }), '100 × 70 × 3.5 cm');
  });

  // 3. Calculator: converted limits and repeated switching.
  check('inch box limits are rounded outwards: every valid 0.1 cm figure shows inside them', () => {
    for (const [k, [lo, hi]] of Object.entries(calc.limits)) {
      const min = calc.inchBound(lo, false), max = calc.inchBound(hi, true);
      for (let t = lo * 10; t <= hi * 10; t++) {
        const shown = Number(calc.inchText(t / 10));
        if (shown < min || shown > max) assert.fail(`${k} ${t / 10} cm shows ${shown} in, outside ${min}-${max}`);
      }
    }
    assert.equal(calc.inchBound(5, false), 1.9); assert.equal(calc.inchBound(1000, true), 393.8);
  });
  check('a measurement entered in inches settles at once (0-400 in, every 0.01 in): whole tenths come back exactly and nothing drifts', () => {
    for (let ih = 0; ih <= 40000; ih++) {
      const typed = (ih / 100).toString(), cm = calc.cmFromInches(typed), shown = calc.inchText(cm);
      const cm2 = calc.cmFromInches(shown);
      if (calc.inchText(cm2) !== shown) assert.fail(`${typed} in drifts: ${shown} -> ${calc.inchText(cm2)}`);
      if (ih % 10 === 0 && Number(shown) !== ih / 100) assert.fail(`${typed} in shows as ${shown} in`);   // whole tenths come back exactly
      if (Math.abs(Number(shown) - ih / 100) > 0.0701) assert.fail(`${typed} in shows as ${shown} in`);  // finer: within 0.1 cm
    }
  });
  check('every valid inch entry is accepted when its centimetre figure is in range', () => {
    const m = calc.measure({ ...calc.defaults, width: calc.cmFromInches('1.97') }, 'in');   // 5.0 cm
    assert.equal(m.valid, true); assert.equal(m.state.width, 5);
    const bad = calc.measure({ ...calc.defaults, width: calc.cmFromInches('400') }, 'in');
    assert.equal(bad.valid, false); assert.equal(bad.errors.width, 'Enter a value from 2.0 to 393.7 in.');
    assert.equal(calc.measure({ ...calc.defaults, width: 2000 }).errors.width, 'Enter a value from 5 to 1000 cm.');
  });
  check('results show both units, the unit in use first', () => {
    assert.equal(calc.both([140, 90], 'cm'), '140 × 90 cm (55.1 × 35.4 in)');
    assert.equal(calc.both([140, 90], 'in'), '55.1 × 35.4 in (140 × 90 cm)');
    assert.equal(calc.span(133, 150, 'cm'), '133–150 cm (52.4–59.1 in)');
  });
  check('share links: centimetres stay in the link; unit=in is optional and nothing else switches it', () => {
    assert.equal(calc.encode(calc.defaults, 'cm'), '#mode=furniture&reference=200&room=260&width=140&height=90&theme=chalk');
    assert.equal(calc.encode(calc.defaults, 'in'), '#mode=furniture&reference=200&room=260&width=140&height=90&theme=chalk&unit=in');
    assert.equal(calc.decodeUnit(''), 'cm'); assert.equal(calc.decodeUnit('#unit=in'), 'in');
    assert.equal(calc.decodeUnit('#unit=%3Cscript%3E'), 'cm'); assert.equal(calc.decodeUnit('#unit=IN'), 'cm');
    assert.deepEqual(calc.decode(calc.encode({ ...calc.defaults, width: 101.5 }, 'in')), { ...calc.defaults, width: 101.5 });
  });
  console.log('PLOTART CM/IN · ' + count + ' checks passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
