#!/usr/bin/env node
/* PLOTNUA · DISC-008 price parity (founder approval, 4 Nov 2026), run by the Image rights gate at this path.
   21 Dec 2026: Living in the Garden's Maker Explorer was replaced by its on-page gallery, so the parity guarantee
   moved with it to prove-living-gallery-price-parity.mjs. This entry point runs that proof and its planted-fault
   test, so the gate's existing step keeps both without a workflow change. */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname);
const proof = path.join(here, 'prove-living-gallery-price-parity.mjs');
let rc = 0;
for (const args of [[], ['--faults']]) {
  const r = spawnSync(process.execPath, [proof, ...args], { stdio: 'inherit', env: process.env });
  if (r.status !== 0) rc = r.status || 1;
}
process.exit(rc);
