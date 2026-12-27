#!/usr/bin/env python3
"""publish-targeted-home-update.py — narrow targeted correction of ONE Additional Home record (27 Dec 2026).

Founder decision (Colin MacAulay, 27 Dec 2026, Batch 33 option B): correct the European product link and
dimensions of Kodasema KODA Loft "without refreshing unrelated catalogue records". publish-targeted-update.py
refuses Additional Home products ("published by a mechanism this tool does not manage"), and a full
regeneration of additional-home-universe-v1.json would also carry every other record's drift. This tool is the
narrow path:

  1. It runs the Additional Home generator's OWN code (.github/scripts/generate_additional_home_universe.py)
     on a scoped Atlas snapshot holding only the named product and its linked records, into a temporary
     directory (the generator writes nowhere else and its firewall runs as usual).
  2. It takes from that output ONLY the fields named in ALLOWED (productUrl, sources, description) for the
     named product. Every other field the generator produces for the product must equal the published record
     exactly, or the run refuses: a scoped read must not change the product's qualification, habitation,
     Irish availability, area, price, class 3A, visibility or imagery.
  3. Every other product and every header field (including "generated") is carried over unchanged; the run
     proves the published file round-trips byte-for-byte before it writes, and that after writing only the
     named record differs.

Reads a snapshot only; no Airtable client. --dry-run (default) reports; --apply writes the universe and a
report under atlas-tools/targeted-updates/.
"""
import argparse
import json
import pathlib
import subprocess
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
UNIVERSE = ROOT / 'additional-home-universe-v1.json'
GENERATOR = ROOT / '.github' / 'scripts' / 'generate_additional_home_universe.py'
REPORTS = ROOT / 'atlas-tools' / 'targeted-updates'
ALLOWED = ('productUrl', 'sources', 'description')
# A key the current generator emits that the published record (generated 11 Oct 2026) predates. It is
# not added by a targeted correction: the published record's key set is kept.
NOT_ADDED = ('publicSpecification',)


def refuse(msg):
    print('REFUSED: ' + msg)
    sys.exit(2)


def dump(doc):
    return json.dumps(doc, ensure_ascii=False, indent=2) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--product', required=True)
    ap.add_argument('--snapshot', required=True)
    ap.add_argument('--reason', required=True, help='founder decision reference, stored in the report')
    g = ap.add_mutually_exclusive_group()
    g.add_argument('--dry-run', action='store_true')
    g.add_argument('--apply', action='store_true')
    a = ap.parse_args()

    raw = UNIVERSE.read_text(encoding='utf-8')
    doc = json.loads(raw)
    if dump(doc) != raw:
        refuse('the published universe does not round-trip byte-for-byte; a targeted edit could not be proven narrow')
    idx = [i for i, p in enumerate(doc['products']) if p['id'] == a.product]
    if len(idx) != 1:
        refuse('%s is not exactly once in %s' % (a.product, UNIVERSE.name))
    old = doc['products'][idx[0]]

    snap = json.loads(pathlib.Path(a.snapshot).read_text(encoding='utf-8'))
    ids = [p['id'] for p in snap['products']]
    if ids != [a.product]:
        refuse('the snapshot must hold exactly the named product (holds %s)' % ids)

    with tempfile.TemporaryDirectory() as td:
        r = subprocess.run([sys.executable, str(GENERATOR), '--snapshot', a.snapshot, '--out-dir', td],
                           cwd=str(ROOT), capture_output=True, text=True)
        if r.returncode != 0:
            refuse('the Additional Home generator refused:\n' + (r.stdout + r.stderr)[-2000:])
        gen = json.loads((pathlib.Path(td) / 'additional-home-universe-v1.json').read_text(encoding='utf-8'))
    new = [p for p in gen['products'] if p['id'] == a.product]
    if len(new) != 1:
        refuse('the generator did not emit %s' % a.product)
    new = new[0]

    unexpected = []
    for k in sorted(set(old) | set(new)):
        if k in ALLOWED:
            continue
        if k in NOT_ADDED and k not in old:
            continue
        if old.get(k, '<absent>') != new.get(k, '<absent>'):
            unexpected.append(k)
    if unexpected:
        refuse('a scoped read would change fields outside %s: %s' % (list(ALLOWED), unexpected))

    merged = dict(old)
    changes = []
    for k in ALLOWED:
        if old.get(k) != new.get(k):
            merged[k] = new.get(k)
            changes.append((k, old.get(k), new.get(k)))
    if not changes:
        print('no change: the published record already matches Atlas for %s' % list(ALLOWED))
        return 0

    out = dict(doc)
    out['products'] = list(doc['products'])
    out['products'][idx[0]] = merged
    body = dump(out)
    # BOUNDARY: everything except the named record is unchanged.
    after = json.loads(body)
    for i, (p, q) in enumerate(zip(doc['products'], after['products'])):
        if i != idx[0] and p != q:
            refuse('record %s would change' % p['id'])
    if len(doc['products']) != len(after['products']) or any(doc[k] != after[k] for k in doc if k != 'products'):
        refuse('something outside the named record would change')

    for k, o, n in changes:
        print('%s %s:\n  old: %s\n  new: %s' % (a.product, k, json.dumps(o, ensure_ascii=False), json.dumps(n, ensure_ascii=False)))
    if not a.apply:
        print('DRY RUN: nothing written')
        return 0

    UNIVERSE.write_text(body, encoding='utf-8')
    REPORTS.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime('%Y%m%d-%H%M%S', time.gmtime())
    rep = REPORTS / ('%s-additional-home-%s.md' % (stamp, a.product))
    lines = ['# Targeted Additional Home correction: %s (%s)' % (old.get('productName'), a.product), '',
             '- Decision: %s' % a.reason,
             '- Tool: atlas-tools/publish-targeted-home-update.py (generator code on a scoped snapshot; fields %s only)' % ', '.join(ALLOWED),
             '- Snapshot: %s (%s)' % (pathlib.Path(a.snapshot).name, snap.get('source', '')),
             '- Every other record and every header field (including "generated") unchanged; qualification, habitation, '
             'Irish availability, area, price, class 3A, visibility and imagery of this record unchanged.', '', '## Changes', '']
    for k, o, n in changes:
        lines += ['### %s' % k, '', '- old: `%s`' % json.dumps(o, ensure_ascii=False), '- new: `%s`' % json.dumps(n, ensure_ascii=False), '']
    rep.write_text('\n'.join(lines), encoding='utf-8')
    print('wrote %s and %s' % (UNIVERSE.name, rep.relative_to(ROOT)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
