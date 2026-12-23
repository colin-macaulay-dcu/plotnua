// PlotNua · Package N · recover the exact permission wording behind an Introduction Requests row, from the row alone
// and the retained register (consent-wording-register.json). Prints the sentence, or says why it cannot be traced.
//   node test/trace-consent.mjs <consent_text_hash> <privacy_version> [supplier_name]
// (general request: omit supplier_name; supplier request: pass the row's supplier_name exactly)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const [hash, version, supplier] = process.argv.slice(2);
if (!/^[0-9a-f]{64}$/.test(hash || '') || !version) { console.log('usage: node test/trace-consent.mjs <consent_text_hash> <privacy_version> [supplier_name]'); process.exit(2); }
const REG = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'consent-wording-register.json'), 'utf8'));
const H = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
const kind = supplier ? 'supplier' : 'general';
const hits = REG.consent_wordings
  .filter(e => e.kind === kind && e.privacy_versions.includes(version))
  .map(e => ({ id: e.id, text: kind === 'general' ? e.text : e.template.split(e.placeholder).join(supplier) }))
  .filter(x => H(x.text) === hash);
if (hits.length !== 1) { console.log(`NOT TRACED: ${hits.length} register entries match (${kind}, ${version}).`); process.exit(1); }
const notice = REG.privacy_versions[version] || {};
console.log(`TRACED · ${hits[0].id} · notice ${version} (${notice.section || '?'})\n${hits[0].text}`);
