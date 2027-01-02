#!/usr/bin/env python3
"""Supplier price expiry: early warning and automatic fallback (founder instruction, 1 Dec 2026).

    python3 atlas-tools/price-expiry.py              report (exit 0); warnings for anything ending within 14 days
    python3 atlas-tools/price-expiry.py --apply      also rebuild the Maker Explorers, the Living in the Garden gallery's
                                                     dated figures and the Search index as of today

What it watches
  - time-limited prices in atlas-tools/maker-product-notes.json (validUntil: introductory offers);
  - garden-room R-MATCH figures (priceFreshUntil in garden-room-recommendation-universe-v1.json).

What happens on the day
  Nothing waits for anyone. A passed price is never shown: the browser refuses it at the time of use, and --apply
  (run daily by .github/workflows/price-expiry-refresh.yml) rebuilds the pages as of today, so the published pages
  carry "Price not currently verified" instead of the figure. That rebuild changes only generated price regions and
  is released through the normal routine route; the earlier evidence stays in the register and in Atlas as history.
  No price is ever moved to a later figure automatically: a new figure is published only after it is verified.

Early warning
  Anything ending within WARN_DAYS is listed as a GitHub warning annotation, so it can be re-verified in time if
  wanted. The founder is not contacted for this: the fallback is automatic. Only a failed automatic refresh raises an
  operational alert (the workflow does that).
"""
import datetime as dt
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WARN_DAYS = 14
NOTES = ROOT / "atlas-tools" / "maker-product-notes.json"
GARDEN = ROOT / "garden-room-recommendation-universe-v1.json"


def today():
    if os.environ.get("PLOTNUA_PRICE_AS_OF"):
        return dt.date.fromisoformat(os.environ["PLOTNUA_PRICE_AS_OF"])
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo("Europe/Dublin")).date()
    except Exception:
        return dt.datetime.utcnow().date()


def expiries():
    """[(last current day, what, where)] for every dated supplier price."""
    out = []
    if NOTES.exists():
        for pid, lst in (json.loads(NOTES.read_text(encoding="utf-8")).get("productNotes") or {}).items():
            for n in lst:
                if n.get("validUntil"):
                    out.append((dt.date.fromisoformat(n["validUntil"]), "%s: %s" % (pid, n["text"]), "maker-product-notes.json"))
    if GARDEN.exists():
        g = json.loads(GARDEN.read_text(encoding="utf-8"))
        for r in g.get("products") or g.get("rows") or []:
            if r.get("priceState") == "eligible" and r.get("priceFreshUntil"):
                out.append((dt.date.fromisoformat(r["priceFreshUntil"]), "%s %s (%s)" % (r.get("id"), r.get("productName") or "", r.get("organisation") or ""),
                            "garden-room universe priceFreshUntil"))
    return sorted(out)


def main():
    t = today()
    ex = expiries()
    passed = [e for e in ex if e[0] < t]
    soon = [e for e in ex if t <= e[0] <= t + dt.timedelta(days=WARN_DAYS)]
    print("PRICE EXPIRY · as of %s · %d dated prices · %d passed (shown as 'Price not currently verified') · %d ending within %d days"
          % (t, len(ex), len(passed), len(soon), WARN_DAYS))
    for d, what, where in soon:
        print("::warning title=Supplier price ends %s::%s (%s). It falls back to 'Price not currently verified' automatically "
              "after that day unless a re-verified price is recorded." % (d, what, where))
    for d, what, where in passed[-20:]:
        print("  passed %s  %s" % (d, what))
    # A comparable date rule that is a mandatory rights safeguard and stays exactly as it is: the release gate refuses an
    # image-rights manifest older than 30 days (validate-image-rights.js --max-age-days 30), and only a person may
    # re-attest the rights records. It is reported a week ahead so it never stops releases by surprise.
    man = ROOT / "image-rights-manifest.json"
    if man.exists():
        gen = dt.date.fromisoformat(str(json.loads(man.read_text(encoding="utf-8")).get("generated"))[:10])
        due = gen + dt.timedelta(days=30)
        print("IMAGE RIGHTS MANIFEST · generated %s · the gate refuses it after %s" % (gen, due))
        if t >= due - dt.timedelta(days=7):
            print("MANIFEST-DUE %s" % due)
            print("::warning title=Image-rights manifest due %s::Re-attest the rights records and regenerate image-rights-manifest.json "
                  "(.github/scripts/generate_image_rights_manifest.py) before %s, or every release is refused from then." % (due, due))
    if "--apply" in sys.argv:
        env = dict(os.environ, PLOTNUA_PRICE_AS_OF=t.isoformat())
        # 21 Dec 2026: Living in the Garden's on-page gallery (it replaced that page's Maker Explorer) drops lapsed figures too.
        for cmd in (["python3", "atlas-tools/build-maker-explorer.py", "--apply"], ["python3", "atlas-tools/lg_gallery_expiry.py", t.isoformat()],
                    ["python3", "atlas-tools/build-lg-office-compare.py", "--living-garden"],
                    ["python3", "atlas-tools/build-search-index.py"]):
            if "build-search-index.py" in cmd[1]:
                # the index stamps its build time: rebuild it only when its content would change as of today
                if subprocess.run(cmd + ["--check"], cwd=ROOT, env=env, capture_output=True).returncode == 0:
                    print("  atlas-tools/build-search-index.py: current as of %s, not rebuilt" % t)
                    continue
            r = subprocess.run(cmd, cwd=ROOT, env=env, capture_output=True, text=True)
            print("  %s: %s" % (" ".join(cmd[1:]), (r.stdout.strip().splitlines() or ["(no output)"])[-1][:200]))
            if r.returncode:
                print(r.stdout[-2000:] + r.stderr[-2000:])
                return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
