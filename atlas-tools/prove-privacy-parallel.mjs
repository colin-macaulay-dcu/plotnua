// Offline fixture proof for bounded privacy-test concurrency. No production service or secret is used.
// Run after the pinned Playwright install: node atlas-tools/prove-privacy-parallel.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const checker = join(dirname(fileURLToPath(import.meta.url)), 'prove-privacy.mjs');
const root = mkdtempSync(join(tmpdir(), 'privacy-parallel-fixture-'));
const page = (kind = 'good') => {
  const marker = kind !== 'no-banner-no-tool' ? '<!-- site-consent.js -->' : '';
  const buttons = ['missing-banner', 'no-banner-no-tool'].includes(kind) ? '' : '<button id="yes">Accept analytics</button><button id="no">Reject optional</button>';
  return `<!doctype html><meta charset="utf-8"><title>${kind}</title>${marker}<body style="height:8000px">${buttons}<script>
  const state = localStorage.getItem('fixture-consent');
  document.getElementById('yes')?.addEventListener('click', () => localStorage.setItem('fixture-consent', 'accept'));
  document.getElementById('no')?.addEventListener('click', () => localStorage.setItem('fixture-consent', 'reject'));
  const request = host => fetch('https://' + host + '/collect').catch(() => {});
  if (state === 'accept' && '${kind}' !== 'missing-analytics') { request('analytics.invalid'); document.cookie = '_ga=accepted'; }
  if (state === 'reject' && '${kind}' === 'reject-analytics') request('analytics.invalid');
  if ('${kind}' === 'bad-storage') { localStorage.setItem('unapproved', '1'); sessionStorage.setItem('unapproved-tab', '1'); document.cookie = 'badcookie=1'; }
  if ('${kind}' === 'bad-request') request('third-party.invalid');
  </script></body>`;
};
const sets = {
  good: [...Array.from({ length: 8 }, (_, i) => [`good-${i}.html`, 'good']), ['404.html', 'no-banner-no-tool']],
  bad: [['bad-storage.html', 'bad-storage'], ['bad-request.html', 'bad-request'], ['missing-banner.html', 'missing-banner'],
        ['missing-analytics.html', 'missing-analytics'], ['reject-analytics.html', 'reject-analytics'], ['good.html', 'good'], ['error.html', 'good']],
};
for (const [set, pages] of Object.entries(sets)) {
  mkdirSync(join(root, set));
  for (const [name, kind] of pages) writeFileSync(join(root, set, name), page(kind));
}
const cfg = { site: 'privacy-fixture.invalid', consentKey: 'fixture-consent', functional: [], analytics: ['analytics.invalid'], expectAnalyticsAfterAccept: true, pages: [] };
const config = join(root, 'config.json'); writeFileSync(config, JSON.stringify(cfg));
let active = 'good', concurrent = 0, peak = 0;
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/favicon.ico') { res.writeHead(204).end(); return; }
  if (path === '/error.html') { req.socket.destroy(); return; } // browser navigation error must fail closed
  try {
    const html = readFileSync(join(root, active, path));
    ++concurrent; peak = Math.max(peak, concurrent);
    // A small synthetic service delay lets us prove the visits actually overlap.
    setTimeout(() => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(html); --concurrent; }, 120);
  } catch { res.writeHead(404).end('not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
function execute(args) {
  return new Promise((resolve, reject) => {
    const start = Date.now(); let stdout = '', stderr = '';
    const p = spawn(process.execPath, [checker, config, base, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    p.stdout.on('data', x => stdout += x); p.stderr.on('data', x => stderr += x); p.on('error', reject);
    // A regression in the test itself must not hang the proof.
    const timer = setTimeout(() => p.kill('SIGKILL'), 180000);
    p.on('close', (code, signal) => { clearTimeout(timer); resolve({ code, signal, stdout, stderr, seconds: (Date.now() - start) / 1000 }); });
  });
}
const fingerprint = findings => findings.map(x => JSON.stringify(x)).sort();
async function run(set, jobs) {
  active = set; peak = 0; concurrent = 0;
  const report = join(root, `${set}-${jobs}.json`);
  const r = await execute(['--pages-from', join(root, set), '--choice-pages', '12', '--jobs', String(jobs), '--report', report]);
  if (r.signal || (r.code !== 0 && r.code !== 1)) throw new Error(JSON.stringify(r));
  const data = JSON.parse(readFileSync(report, 'utf8'));
  assert.equal(data.pages, sets[set].length);
  assert.match(r.stdout, new RegExp(`CHECK before consent: ${data.pages}/${data.pages} visits finished`));
  const choices = 2 * sets[set].filter(([name]) => name !== '404.html').length;
  assert.match(r.stdout, new RegExp(`CHECK consent choices: ${choices}/${choices} visits finished`));
  console.log(`${set} / jobs=${jobs}: ${r.seconds.toFixed(2)}s, peak ${peak} independent page requests, ${data.pages} pages, ${choices} choice visits, ${data.findings.length} findings`);
  return { ...r, data, peak };
}
try {
  for (const invalid of ['0', '9', '2.5', 'x']) {
    const r = await execute(['--jobs', invalid]); assert.notEqual(r.code, 0); assert.match(r.stderr, /--jobs must be an integer from 1 to 8/);
  }
  const g1 = await run('good', 1), g4 = await run('good', 4);
  assert.equal(g1.code, 0); assert.equal(g4.code, 0); assert.deepEqual(g1.data, g4.data); assert.equal(g1.peak, 1); assert.ok(g4.peak >= 2 && g4.peak <= 4);
  const b1 = await run('bad', 1), b4 = await run('bad', 4);
  assert.equal(b1.code, 1); assert.equal(b4.code, 1); assert.deepEqual(fingerprint(b1.data.findings), fingerprint(b4.data.findings));
  const items = b4.data.findings;
  for (const [name, phase, fragment] of [
    ['bad-storage.html','before consent','storage unapproved'], ['bad-storage.html','before consent','storage session:unapproved-tab'],
    ['bad-storage.html','after reject','cookie badcookie'], ['bad-storage.html','after accept','cookie badcookie'],
    ['bad-request.html','before consent','request to third-party.invalid'], ['missing-banner.html','after reject','consent banner not shown'],
    ['missing-analytics.html','after accept','analytics did not start after Accept'], ['reject-analytics.html','after reject','request to analytics.invalid'],
    ['error.html','before consent','test error'], ['error.html','after reject','test error'], ['error.html','after accept','test error'],
  ]) assert.ok(items.some(x => x.page === `/${name}` && x.phase === phase && x.what.includes(fragment)), `${name} ${phase}: ${fragment}`);
  assert.ok(!items.some(x => x.page === '/good.html'), 'consent / findings leaked across isolated pages');
  console.log('PRIVACY PARALLEL PROOF · OK — same page/choice coverage and findings; planted failures refused, no cross-context leakage, bounded overlap');
} finally { await new Promise(resolve => server.close(resolve)); rmSync(root, { recursive: true, force: true }); }
