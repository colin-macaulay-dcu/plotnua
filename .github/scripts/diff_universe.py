#!/usr/bin/env python3
"""PlotNua: diff_universe.py

Lists, by Atlas product id and name, exactly what a candidate catalogue would add, remove and change compared with the
production file. It is output only: it reads two JSON files, prints a review list (also written to --out) and never
writes to the repository.

Added on 26 Dec 2026, so that a verify-only refresh shows the founder the exact list of additions and changes in the run
log. Before this, the list was only available in the uploaded artefact.

Usage:
  python3 .github/scripts/diff_universe.py --candidate CAND.json --production PROD.json [--out review.txt] [--fields N]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def _name(p):
    return p.get("productName") or p.get("name") or ""


def _org(p):
    o = p.get("organisation")
    if isinstance(o, dict):
        return o.get("name") or ""
    return o or ""


def _changed_keys(a, b):
    return sorted(k for k in set(a) | set(b) if json.dumps(a.get(k), sort_keys=True) != json.dumps(b.get(k), sort_keys=True))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--candidate", required=True)
    ap.add_argument("--production", required=True)
    ap.add_argument("--out", default=None)
    ap.add_argument("--fields", type=int, default=6, help="changed field names to show per changed product")
    a = ap.parse_args()
    cand = json.loads(Path(a.candidate).read_text(encoding="utf-8"))
    prod = json.loads(Path(a.production).read_text(encoding="utf-8"))
    ci = {p["id"]: p for p in cand.get("products", [])}
    pi = {p["id"]: p for p in prod.get("products", [])}
    added = sorted((i for i in ci if i not in pi), key=lambda i: (_org(ci[i]).lower(), _name(ci[i]).lower()))
    removed = sorted((i for i in pi if i not in ci), key=lambda i: (_org(pi[i]).lower(), _name(pi[i]).lower()))
    changed = sorted((i for i in ci if i in pi and json.dumps(ci[i], sort_keys=True) != json.dumps(pi[i], sort_keys=True)),
                     key=lambda i: (_org(ci[i]).lower(), _name(ci[i]).lower()))
    field_tally = {}
    for i in changed:
        for k in _changed_keys(ci[i], pi[i]):
            field_tally[k] = field_tally.get(k, 0) + 1
    lines = [f"CATALOGUE REVIEW LIST: {Path(a.candidate).name} against production",
             f"  products added {len(added)}, removed {len(removed)}, changed in place {len(changed)}", ""]
    lines.append(f"ADDED ({len(added)})")
    lines += [f"  + {i}  {_org(ci[i])} | {_name(ci[i])}" for i in added] or ["  (none)"]
    lines += ["", f"REMOVED ({len(removed)})"]
    lines += [f"  - {i}  {_org(pi[i])} | {_name(pi[i])}" for i in removed] or ["  (none)"]
    lines += ["", f"CHANGED IN PLACE ({len(changed)}), by field"]
    lines += [f"  {n:>4}  {k}" for k, n in sorted(field_tally.items(), key=lambda kv: (-kv[1], kv[0]))] or ["  (none)"]
    lines += ["", "CHANGED IN PLACE, by product"]
    for i in changed:
        ks = _changed_keys(ci[i], pi[i])
        more = f" (+{len(ks) - a.fields} more)" if len(ks) > a.fields else ""
        lines.append(f"  ~ {i}  {_org(ci[i])} | {_name(ci[i])}  [{', '.join(ks[:a.fields])}{more}]")
    text = "\n".join(lines) + "\n"
    sys.stdout.write(text)
    if a.out:
        Path(a.out).write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
