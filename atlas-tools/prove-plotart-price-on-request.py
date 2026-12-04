#!/usr/bin/env python3
"""PROVE · the visible price line honours "price on request" (4 Dec 2026). Read-only.

    python3 atlas-tools/prove-plotart-price-on-request.py

An artist can publish a work with a price AND price_on_request (for example Nick Munier, Wild bloom: price_eur 375 and
price_on_request true). The artwork meta, the structured-data Offer, the artist meta's lowest price and the under-€500
collection already treated such a work as "price on request"; the visible price line showed the euro figure. This proof
holds every surface to the same rule. It changes no artwork data and does not decide which value the artist intends.

P1  price_line: an available work with price_on_request shows "Price on request", with or without price_eur; an available
    work with a public price shows it; reserved, sold and not-for-sale works show their status
P2  every published work: the price line shows a euro figure exactly when the Offer exists and the work is publicly
    priced (plotart_seo.artwork_offer, plotart_search_content.priced); under-€500 membership never includes a work whose
    price line says "Price on request"
P3  every published artwork page: its price line is price_line(work), and its meta description says "Price on request"
    exactly when the price line does
P4  every collection card (pa-coll-price) on the generated collection pages agrees with price_line for its work
P5  the check has teeth: the former rule (ignoring price_on_request) is refused by P2 for at least one published work
"""
import glob, html, json, os, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "atlas-tools"))
import plotart_gallery_pages as P  # noqa: E402
import plotart_search_content as C  # noqa: E402
import plotart_seo as SEO  # noqa: E402

checks = []


def check(name, ok, detail=""):
    checks.append(bool(ok))
    print(("  PASS  " if ok else "  FAIL  ") + name + ("" if ok or not detail else "  [%s]" % str(detail)[:400]))


ON_REQUEST = "Price on request"

# P1 the rule itself, on fixtures (no published data involved)
check("P1 available, price and price_on_request: Price on request",
      P.price_line({"availability": "available", "price_eur": 375, "price_on_request": True}) == ON_REQUEST)
check("P1 available, price_on_request and no price: Price on request",
      P.price_line({"availability": "available", "price_on_request": True}) == ON_REQUEST)
check("P1 available, public price: the euro figure",
      P.price_line({"availability": "available", "price_eur": 375}) == "€375"
      and P.price_line({"availability": "available", "price_eur": 2750, "price_on_request": False}) == "€2,750")
check("P1 available, no price: Price on request", P.price_line({"availability": "available"}) == ON_REQUEST)
check("P1 reserved, sold and not for sale show their status, whatever the price fields",
      all(P.price_line({"availability": a, "price_eur": 375, "price_on_request": por}) == P.STATUS[a]
          for a in ("reserved", "sold", "not_for_sale") for por in (True, False)))

pkgs = [json.load(open(p, encoding="utf-8")) for p in sorted(glob.glob(str(ROOT / "plotart/artists/*/gallery.json")))]
works = [(pkg, w) for pkg in pkgs for w in pkg["works"] if w["availability"] in P.SHOWN]
check("published galleries found", len(pkgs) > 0 and len(works) > 0, len(works))


def consistent(rule):
    bad = []
    for pkg, w in works:
        line = rule(w)
        offer = SEO.artwork_offer(w, "https://example.invalid/", "#seller")
        public = bool(w.get("price_eur")) and not w.get("price_on_request")
        if w["availability"] == "available":
            if (line != ON_REQUEST) != public or (offer is not None) != public or (line != ON_REQUEST) != C.priced(w):
                bad.append("%s/%s" % (pkg["artist"]["slug"], w["slug"]))
            if C.is_under(w) and line == ON_REQUEST:
                bad.append("%s/%s (under-500)" % (pkg["artist"]["slug"], w["slug"]))
    return bad


bad = consistent(P.price_line)
check("P2 every published work: price line, Offer, public-price test and under-€500 membership agree", not bad, bad)

# P3 the published artwork pages
mismatch = []
for pkg, w in works:
    f = ROOT / "plotart/artists" / pkg["artist"]["slug"] / (w["slug"] + ".html")
    if not f.exists():
        continue
    doc = f.read_text(encoding="utf-8")
    shown = re.findall(r'<p class="pa-aw-price is-[a-z-]+">([^<]*)</p>', doc)
    meta = re.search(r'<meta name="description" content="([^"]*)"', doc)
    line = P.price_line(w)
    if shown != [html.escape(line, quote=True)]:
        mismatch.append("%s/%s shows %s, expected %s" % (pkg["artist"]["slug"], w["slug"], shown, line))
    elif w["availability"] == "available" and meta and (ON_REQUEST in meta.group(1)) != (line == ON_REQUEST):
        mismatch.append("%s/%s meta and price line disagree" % (pkg["artist"]["slug"], w["slug"]))
check("P3 every artwork page: the price line is price_line(work) and agrees with its meta description", not mismatch, mismatch)

# P4 the generated collection cards
by_url = {}
for pkg, w in works:
    by_url["artists/%s/%s.html" % (pkg["artist"]["slug"], w["slug"])] = w
card_bad, cards = [], 0
for rel in SEO.COLLECTION_PATHS + SEO.GUIDE_PATHS:
    f = ROOT / "plotart" / rel
    if not f.exists():
        continue
    doc = f.read_text(encoding="utf-8")
    for href, price in re.findall(r'href="(?:\.\./)?(artists/[a-z0-9-]+/[a-z0-9-]+\.html)"[^>]*>.*?<p class="pa-coll-price">([^<]*)</p>', doc, re.S):
        w = by_url.get(href)
        if w is None:
            continue
        cards += 1
        if price != html.escape(P.price_line(w), quote=True):
            card_bad.append("%s: %s shows %s" % (rel, href, price))
check("P4 collection cards agree with price_line (%d cards)" % cards, cards > 0 and not card_bad, card_bad)


# P5 the former rule (euro figure whenever price_eur is set) must be caught where the data holds both values
def former(w):
    a = w["availability"]
    if a == "available":
        return P.euro(w["price_eur"]) if w.get("price_eur") else ON_REQUEST
    return P.STATUS[a]


both = [(pkg, w) for pkg, w in works if w["availability"] == "available" and w.get("price_eur") and w.get("price_on_request")]
check("P5 the former rule is refused by P2 (%d published works carry both a price and price on request)" % len(both),
      not both or consistent(former), "no work caught")

print("PLOTART PRICE ON REQUEST · %d checks, %d passed, %d failed" % (len(checks), sum(checks), len(checks) - sum(checks)))
sys.exit(0 if all(checks) else 1)
