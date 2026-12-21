#!/usr/bin/env python3
"""Living in the Garden on-page gallery: daily price expiry (21 Dec 2026).

The gallery's data is written at build time from Your Plot's own cards. A dated figure (an R-MATCH price until its
priceFreshUntil, a supply-only figure until 180 days after its last price check, a regional price until its hold's
freshUntil) carries that last day as "fu". The page itself stops showing a figure after that day; this rewrites the
page's data as well, so the figure is gone from the published page, as the Maker Explorer's daily rebuild did.
Only lapsed figures change; nothing is ever moved to a later figure.

    python3 atlas-tools/lg_gallery_expiry.py [YYYY-MM-DD]   rewrite the page as of that day (default: today, Dublin)
Called by atlas-tools/price-expiry.py --apply.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "discovery-living-in-the-garden.html"
DATA = re.compile(r'(<script type="application/json" id="dg-data">)(.*?)(</script>)', re.S)
UNVERIFIED = "Price not currently verified"


def lapse(d, today):
    """Rewrite lapsed figures in the gallery data; return the ids changed."""
    out = []
    for p in d["products"]:
        if p.get("reg") and p["reg"].get("fu") and today > p["reg"]["fu"]:
            p["reg"] = None; out.append(p["id"] + " (regional)")
        if p.get("fu") and today > p["fu"]:
            for l in p["lines"]:
                if "is-price" in l["c"]:
                    l["p"] = [UNVERIFIED]
                    if "is-muted" not in l["c"]: l["c"] = (l["c"] + " is-muted").strip()
            p["lo"] = p["hi"] = None
            p["fu"] = None
            out.append(p["id"])
    return out


def apply(src, today):
    m = DATA.search(src)
    if not m: return src, []
    d = json.loads(m.group(2).replace("<\\/", "</"))
    changed = lapse(d, today)
    if not changed: return src, []
    body = json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return src[:m.start(2)] + body + src[m.end(2):], changed


def main():
    if len(sys.argv) > 1:
        today = sys.argv[1]
    else:
        import datetime as dt
        try:
            from zoneinfo import ZoneInfo
            today = dt.datetime.now(ZoneInfo("Europe/Dublin")).date().isoformat()
        except Exception:
            today = dt.date.today().isoformat()
    src = PAGE.read_text(encoding="utf-8")
    out, changed = apply(src, today)
    if changed:
        PAGE.write_text(out, encoding="utf-8")
    print("LIVING GALLERY PRICE EXPIRY · as of %s · %d lapsed figure(s) rewritten%s" % (today, len(changed), (": " + ", ".join(changed[:12])) if changed else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
