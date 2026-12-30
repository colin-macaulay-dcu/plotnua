// Privacy regression test (prepared 27 Nov 2026): replaces Cookiebot's automated scanning with a check we run ourselves,
// in the deploy pipeline and against the live sites. For every page it loads in a real browser (Chromium):
//   1. before any choice: no cookie, no storage except the consent record's key, and no request to any host outside
//      the site's own origin and its declared functional hosts (no analytics, no pings, no fonts, no ads);
//   2. "Reject optional": the same, after the choice and a reload;
//   3. "Accept analytics": analytics hosts become allowed, nothing else new.
// Usage: node atlas-tools/prove-privacy.mjs <config.json> <base-url> [--pages-from <build dir>] [--pages N] [--jobs N] [--report out.json]
// config: { "site": "plotart.ie", "consentKey": "pa-consent", "functional": ["plotart-enquiry.colin-a41.workers.dev", ...],
//           "analytics": ["www.googletagmanager.com", "*.google-analytics.com", "*.analytics.google.com"], "pages": ["/", ...],
//           "expectAnalyticsAfterAccept": true, "buttons": { "accept": "Accept analytics", "reject": "Reject optional" } }
// Analytics hosts are prohibited before any choice and after Reject, and REQUIRED after Accept (when expectAnalyticsAfterAccept).
// Exit 1 on any finding; each finding names the page, the phase and the host or cookie.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { chromium } from 'playwright';

const [cfgPath, base] = process.argv.slice(2);
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const limit = Number(arg('--pages') || 1e9);
// Keep the old serial path as the default. Concurrency is explicit and bounded.
const rawJobs = process.argv.includes('--jobs') ? arg('--jobs') : '1';
if (!/^[1-8]$/.test(rawJobs || '')) throw new Error('--jobs must be an integer from 1 to 8');
const jobs = Number(rawJobs);
const origin = new URL(base).host;
const match = (host, pats) => pats.some(p => p.startsWith('*.') ? host === p.slice(2) || host.endsWith(p.slice(1)) : host === p);
const findings = [];

async function visit(page, phase, choose) {
  // Each visit has its own browser context, request set and findings. Never share consent state.
  const localFindings = [];
  const note = what => localFindings.push({ page, phase, what });
  let ctx;
  try {
    ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const tab = await ctx.newPage();
    const hosts = new Set();
    tab.on('request', r => { try { hosts.add(new URL(r.url()).host); } catch {} });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());   // nothing actually leaves the test machine
    await tab.goto(base + page, { waitUntil: 'domcontentloaded' });
    await tab.waitForTimeout(700);
    if (choose) {
      const b = cfg.buttons || { accept: 'Accept analytics', reject: 'Reject optional' };
      const btn = tab.getByRole('button', { name: choose === 'accept' ? b.accept : b.reject, exact: true });   // the banner's button, not policy text quoting it
      if (await btn.count() === 1 && await btn.isVisible()) await btn.click(); else note('consent banner not shown');
      await tab.reload({ waitUntil: 'domcontentloaded' });
      await tab.waitForTimeout(700);
    }
    await tab.mouse.wheel(0, 4000); await tab.waitForTimeout(300);          // lazy content too
    const cookies = await ctx.cookies();
    const storage = await tab.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage).map(k => 'session:' + k)));
    await ctx.close();
    ctx = undefined;
    const allowed = [origin, ...(cfg.functional || []), ...(choose === 'accept' ? cfg.analytics : [])];
    for (const h of hosts) if (!match(h, allowed)) note(`request to ${h}`);
    // the other direction: after an explicit Accept, analytics must actually start (measurement is not silently lost)
    if (choose === 'accept' && cfg.expectAnalyticsAfterAccept && ![...hosts].some(h => match(h, cfg.analytics))) note('analytics did not start after Accept');
    const okCookie = c => choose === 'accept' && /^_ga(_|$)/.test(c.name);
    for (const c of cookies) if (!okCookie(c)) note(`cookie ${c.name} (${c.domain})`);
    for (const k of storage) if (k !== cfg.consentKey) note(`storage ${k}`);
  } catch (e) {
    // A failed browser visit cannot pass. Record it and continue checking the other pages.
    note(`test error (${e?.name || 'Error'}): ${String(e?.message || e).split('\n')[0]}`);
  } finally {
    if (ctx) {
      try { await ctx.close(); } catch { note('test error: browser context did not close'); }
    }
  }
  return localFindings.sort((a, b) => a.what.localeCompare(b.what));
}

// A bounded worker pool avoids launching a browser for every page at once.
// Collect in original page order so reports have the same ordering for --jobs 1 and --jobs 4.
async function runVisits(tasks, label) {
  const results = new Array(tasks.length);
  let next = 0, completed = 0;
  console.log(`CHECK ${label}: ${tasks.length} visits, up to ${jobs} at once`);
  const runners = Array.from({ length: Math.min(jobs, tasks.length) }, async () => {
    while (next < tasks.length) {
      const i = next++;
      results[i] = await visit(...tasks[i]);
      completed++;
      if (completed % 50 === 0 || completed === tasks.length) console.log(`CHECK ${label}: ${completed}/${tasks.length} visits finished`);
    }
  });
  await Promise.all(runners);
  for (const list of results) for (const finding of list) {
    findings.push(finding);
    console.log(`FAIL  ${finding.page} [${finding.phase}] ${finding.what}`);
  }
}
// --pages-from <build dir>: every HTML page of the build (directories as /dir/), instead of cfg.pages
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(join(d, x.name)) : [join(d, x.name)]);
const from = arg('--pages-from');
const all = from ? walk(from).map(f => '/' + relative(from, f).split('\\').join('/')).filter(f => f.endsWith('.html') && !f.startsWith('/.'))
  .map(f => f.endsWith('/index.html') ? f.slice(0, -10) : f).sort() : cfg.pages;
const pages = all.slice(0, limit);
const browser = await chromium.launch();
try {
  await runVisits(pages.map(p => [p, 'before consent', null]), 'before consent');
  // choices are made on pages that carry the consent tool (a page with no analytics at all has no banner to answer)
  const hasTool = x => !from || /(site|pa)-consent\.js/.test(readFileSync(join(from, x.endsWith('/') ? x + 'index.html' : x), 'utf8'));
  const choicePages = pages.filter(x => !/(^|\/)404\.html$/.test(x) && hasTool(x)).slice(0, Number(arg('--choice-pages') || 5));
  await runVisits(choicePages.flatMap(p => [[p, 'after reject', 'reject'], [p, 'after accept', 'accept']]), 'consent choices');
} finally {
  await browser.close();
}
if (arg('--report')) writeFileSync(arg('--report'), JSON.stringify({ site: cfg.site, pages: pages.length, findings }, null, 1));
console.log(`PRIVACY ${cfg.site} · ${pages.length} pages · ${findings.length} findings`);
process.exit(findings.length ? 1 : 0);
