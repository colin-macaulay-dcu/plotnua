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


# 26 Dec 2026 (founder request): the material fields, shown old -> new for every changed product, so a verify-only run
# can be reviewed for price, VAT, availability and qualification changes without the artefact.
MATERIAL = ("price", "currency", "priceType", "priceScope", "priceStatus", "priceState", "priceSafeForMatching",
            "priceIsRangeFloor", "priceFreshUntil", "vatStatus", "vatRate", "availabilityStatus", "irishAvailability",
            "irishAvailabilityConfirmationState", "noPublishedIrishRoute", "qualificationTier", "verificationStatus",
            "productUrl")


def _short(v, n=70):
    t = json.dumps(v, ensure_ascii=False, sort_keys=True) if not isinstance(v, str) else v
    return t if len(t) <= n else t[:n - 1] + "\u2026"


def _qual(p):
    q = p.get("qualification") or {}
    sig = q.get("evidenceSignals") or {}
    return {"tier": q.get("confidenceTier"), "blockers": sorted(b.get("code") for b in q.get("hardBlockers") or []),
            "price": sig.get("price"), "irishAvailability": sig.get("irishAvailability"), "source": sig.get("source")}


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
    lines += ["", "MATERIAL VALUE CHANGES (old -> new): price, VAT, availability and qualification"]
    nmat = 0
    for i in changed:
        rows = [(k, pi[i].get(k), ci[i].get(k)) for k in MATERIAL
                if json.dumps(pi[i].get(k), sort_keys=True) != json.dumps(ci[i].get(k), sort_keys=True)]
        qo, qn = _qual(pi[i]), _qual(ci[i])
        rows += [("qualification." + k, qo[k], qn[k]) for k in qo if qo[k] != qn[k]]
        if not rows:
            continue
        nmat += 1
        lines.append(f"  ~ {i}  {_org(ci[i])} | {_name(ci[i])}")
        lines += [f"      {k}: {_short(o)} -> {_short(n)}" for k, o, n in rows]
    if not nmat:
        lines.append("  (none)")
    text = "\n".join(lines) + "\n"
    sys.stdout.write(text)
    if a.out:
        Path(a.out).write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
