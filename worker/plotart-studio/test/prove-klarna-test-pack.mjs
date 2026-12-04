// PROVE · the Stripe TEST-mode check pack for card and Klarna (test/stripe-testmode-klarna.mjs). Development 4 Dec 2026,
// non-production branch. Offline: every run below uses the MOCK (test/mock-stripe-klarna.mjs) or no key at all, under a
// guard that counts and refuses any request that is not to the mock. Proves the script is ready to run the moment TEST keys
// exist, and that it can FAIL (negative controls), so a green TEST run means something.
//   node test/prove-klarna-test-pack.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HERE = new URL('..', import.meta.url).pathname;
let pass = 0, fail = 0;
const check = (n, ok, info) => { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}${ok || info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 400)}`); };

// A guard loaded before the pack (node --import): any fetch that the mock does not answer is refused and counted.
const dir = mkdtempSync(join(tmpdir(), 'klarna-pack-'));
const GUARD = join(dir, 'guard.mjs');
writeFileSync(GUARD, `const real = globalThis.fetch; let n = 0;
globalThis.fetch = async (u) => { n++; process.stderr.write('GUARD-REFUSED ' + String(u).replace(/\\?.*$/, '') + '\\n'); throw new Error('network refused by the proof guard'); };
process.on('exit', () => process.stderr.write('GUARD-COUNT ' + n + '\\n'));\n`);
const clean = { PATH: process.env.PATH, HOME: process.env.HOME };   // no inherited STRIPE_* or proxy variables
function pack(args, env = {}) {
  const r = spawnSync(process.execPath, ['--import', GUARD, HERE + 'test/stripe-testmode-klarna.mjs', ...args], { env: { ...clean, ...env }, encoding: 'utf8', timeout: 120000 });
  const out = r.stdout + r.stderr, guarded = Number((out.match(/GUARD-COUNT (\d+)/) || [])[1] || 0);
  const line = id => (out.match(new RegExp(`^\\s+(PASS|FAIL|SKIP|INFO|INCONCLUSIVE)\\s+\\[([a-z-]+)\\] ${id} `, 'm')) || []);
  return { code: r.status, out, guarded, status: id => line(id)[1], source: id => line(id)[2] };
}

// 1 · the full offline run
const full = pack(['--mock']);
const ev = JSON.parse(readFileSync(HERE + 'stripe-test-evidence/klarna-mock/evidence.json', 'utf8'));
check('KT1 the full mock run exits 0 with no FAIL and no INCONCLUSIVE', full.code === 0 && !/^\s+(FAIL|INCONCLUSIVE)\s/m.test(full.out), full.out.slice(-600));
check('KT2 every phase ran: mechanism, switch, onboarding, capabilities, card, klarna, modelb, refunds, webhook, ga4',
  ['M2', 'K2a', 'O1', 'C4', 'PC2', 'PK3', 'MB4', 'RF2', 'W1', 'G1'].every(id => full.status(id) === 'PASS'));
check('KT3 no request left the machine: the guard saw none, and the mock was asked only for api.stripe.com and the mock Klarna page',
  full.guarded === 0 && JSON.stringify(ev.mock_network.hosts.sort()) === JSON.stringify(['api.stripe.com', 'mock-klarna.invalid']), { guarded: full.guarded, hosts: ev.mock_network.hosts });
check('KT4 a mock run never labels a result "stripe-test-api" (provider results are "mock"; own-code checks "local")',
  ev.results.every(r => ['mock', 'local'].includes(r.source)) && ev.results.some(r => r.source === 'mock'));
check('KT5 every result names the checklist item it evidences (8, 9, K2, K3, K4 or safety)', ev.results.every(r => ['8', '9', 'K2', 'K3', 'K4', 'safety'].includes(r.maps)),
  ev.results.filter(r => !['8', '9', 'K2', 'K3', 'K4', 'safety'].includes(r.maps)).map(r => r.id));
check('KT6 item 8, item 9 and K3 each have at least one PASS', ['8', '9', 'K3'].every(m => ev.results.some(r => r.maps === m && r.status === 'PASS')));
const md = readFileSync(HERE + 'stripe-test-evidence/klarna-mock/evidence.md', 'utf8');
check('KT7 the Markdown evidence says it is a mock run, and holds no key or webhook secret', /Mock run/.test(md) && !/(sk|rk)_(test|live)_[A-Za-z0-9]{6}|whsec_[A-Za-z0-9]{6}/.test(md + JSON.stringify(ev)));
const mb0 = ev.results.find(r => r.id === 'MB0');
check('KT8 Model B arithmetic: €61.87 on €1,000 (41.2% of €150); €66.47 on €1,075 incl. delivery (44.3%)', mb0 && mb0.detail.artwork_only.cost === 6187 && mb0.detail.with_delivery.cost === 6647);

// 2 · negative controls: the pack must report a problem when Stripe behaves differently
const noReq = pack(['--mock'], { KLARNA_MOCK_SCENARIO: 'artist-must-enable' });
check('KT9 if the platform cannot request klarna_payments (artist must enable it in their own Dashboard), C4/C5 are INCONCLUSIVE, PK1 FAILS and the run exits 1',
  noReq.status('C4') === 'INCONCLUSIVE' && noReq.status('C5') === 'INCONCLUSIVE' && noReq.status('PK1') === 'FAIL' && noReq.code === 1, { C4: noReq.status('C4'), PK1: noReq.status('PK1'), code: noReq.code });
check('KT10 in that case the card path is unaffected (PC2 still PASSES)', noReq.status('PC2') === 'PASS');
const noVat = pack(['--mock', 'capabilities', 'klarna', 'modelb'], { KLARNA_MOCK_SCENARIO: 'no-vat' });
check('KT11 a balance transaction with no VAT line makes MB2 INCONCLUSIVE (VAT then to be confirmed on the first live statement), not a silent PASS',
  noVat.status('MB2') === 'INCONCLUSIVE' && noVat.status('MB1') === 'PASS', { MB2: noVat.status('MB2') });

// 3 · key safety, with the real adapter and no mock: refused before any request
const live = pack(['onboarding'], { STRIPE_SECRET_KEY: 'sk_live_' + 'x'.repeat(24), CHECKOUT_TEST_ACCOUNT: 'acct_x' });
check('KT12 a LIVE key: L2 FAILS, the run exits 1, and no request is attempted', live.status('L2') === 'FAIL' && live.code === 1 && live.guarded === 0 && !/O1 /.test(live.out), { guarded: live.guarded, code: live.code });
const none = pack(['card']);
check('KT13 no key: L2 FAILS before any request', none.status('L2') === 'FAIL' && none.code === 1 && none.guarded === 0);
const local = pack(['mechanism', 'switch', 'ga4']);
check('KT14 the local phases (mechanism, switch, ga4) need no key and make no request', local.code === 0 && local.guarded === 0 && local.status('M5') === 'PASS' && local.status('G3') === 'PASS');
const noAcct = pack(['card', 'klarna', 'capabilities'], { STRIPE_SECRET_KEY: 'sk_test_' + 'formatOnly0000' });
check('KT15 a TEST key but no CHECKOUT_TEST_ACCOUNT: the account phases SKIP and say why, with no request (nothing guessed)',
  noAcct.status('PC0') === 'SKIP' && noAcct.status('PK0') === 'SKIP' && noAcct.status('C0') === 'SKIP' && noAcct.guarded === 0 && noAcct.code === 0, { code: noAcct.code, guarded: noAcct.guarded });

// 4 · the switch stays off everywhere: the pack sets CHECKOUT_KLARNA only inside its own process
const files = ['wrangler.toml', 'wrangler.checkout.toml', 'production.json'].map(f => readFileSync(HERE + f, 'utf8')).join('\n');
check('KT16 no configuration sets CHECKOUT_KLARNA (the pack\'s switch-on is in-process only)', !/CHECKOUT_KLARNA/.test(files));
const src = readFileSync(HERE + 'test/stripe-testmode-klarna.mjs', 'utf8');
check('KT17 the pack never writes a Stripe secret, a Worker setting or a database: no wrangler, no secret put, no D1 binding', !/wrangler|secret put|env\.DB\s*=|d1_databases/.test(src));

console.log(`\nKLARNA TEST PACK PROOF · ${pass + fail} checks, ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
