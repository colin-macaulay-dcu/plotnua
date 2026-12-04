#!/usr/bin/env python3
"""PROVE · "Price on request" is a platform-wide rule (founder approval 4 Dec 2026). Read-only.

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
P5  the check has teeth: the former rule (ignoring price_on_request) is refused, on a fixture carrying both values
P6  public data: no published package (plotart/artists/<slug>/gallery.json) carries a price for a work whose artist chose
    "Price on request"; the artist's stored price stays in PlotArt Studio (never in this public repository)
P7  the publisher withholds it whatever the Studio export carries (plotart_gallery.withhold_price, used by the ingest)
P8  every other public surface: an on-request work's artwork page has no structured-data price or Offer, no euro figure
    in its price line, meta description or social description, and no data-price figure on any collection card
P9  publicly priced works are unaffected: every available work with a public price shows exactly euro(price_eur) on its
    page, its Offer carries that price, and its collection cards show it
The Studio side (preview and export) is proved by worker/plotart-studio/test/prove-price-on-request.mjs.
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


# P5 the former rule (euro figure whenever price_eur is set) must be caught: on a fixture, because the published data no
# longer carries a withheld price (P6)
def former(w):
    a = w["availability"]
    if a == "available":
        return P.euro(w["price_eur"]) if w.get("price_eur") else ON_REQUEST
    return P.STATUS[a]


FIXTURE = {"availability": "available", "price_eur": 375, "price_on_request": True}
check("P5 the former rule is refused: it would show %s for a withheld price" % former(FIXTURE),
      former(FIXTURE) != ON_REQUEST and P.price_line(FIXTURE) == ON_REQUEST)

# P6 public data never carries a withheld price
leaks = ["%s/%s" % (pkg["artist"]["slug"], w["slug"]) for pkg in pkgs for w in pkg["works"]
         if w.get("price_on_request") and w.get("price_eur") is not None]
on_request = [(pkg, w) for pkg in pkgs for w in pkg["works"] if w.get("price_on_request")]
check("P6 no published package carries a price the artist withheld (%d on-request works)" % len(on_request), not leaks, leaks)

# P7 the publisher withholds it whatever the export carries
import plotart_gallery as G  # noqa: E402
src = (ROOT / "atlas-tools/plotart-gallery-ingest.py").read_text(encoding="utf-8")
check("P7 withhold_price removes a withheld price, keeps a public one, and the ingest applies it",
      G.withhold_price(dict(FIXTURE))["price_eur"] is None
      and G.withhold_price({"availability": "available", "price_eur": 375, "price_on_request": False})["price_eur"] == 375
      and FIXTURE["price_eur"] == 375
      and re.search(r"^\s+ww = G\.withhold_price\(ww\)$", src, re.M) is not None)

# P8 every other public surface for an on-request work
EURO = re.compile(r"€\s?\d")
surf = []
for pkg, w in on_request:
    f = ROOT / "plotart/artists" / pkg["artist"]["slug"] / (w["slug"] + ".html")
    if not f.exists():
        continue
    doc = f.read_text(encoding="utf-8")
    name = "%s/%s" % (pkg["artist"]["slug"], w["slug"])
    for ld in re.findall(r'<script type="application/ld\+json">(.*?)</script>', doc, re.S):
        if re.search(r'"(price|lowPrice|highPrice|priceSpecification)"\s*:', ld) or '"Offer"' in ld:
            surf.append(name + ": structured data carries a price or Offer")
    for pat in (r'<p class="pa-aw-price[^"]*">([^<]*)</p>', r'<meta name="description" content="([^"]*)"',
                r'<meta property="og:description" content="([^"]*)"', r'<meta name="twitter:description" content="([^"]*)"'):
        for v in re.findall(pat, doc):
            if EURO.search(html.unescape(v)):
                surf.append(name + ": " + v[:80])
ids = {w["id"] for _, w in on_request}
for rel in SEO.COLLECTION_PATHS + SEO.GUIDE_PATHS:
    f = ROOT / "plotart" / rel
    if f.exists():
        for price, wid in re.findall(r'data-price="([^"]*)"[^>]*data-work="([^"]*)"', f.read_text(encoding="utf-8")):
            if wid in ids and price != "request":
                surf.append("%s: data-price %s for %s" % (rel, price, wid))
check("P8 no page, meta, social description, structured data or collection card shows a withheld price", not surf, surf)

# P9 publicly priced works are unaffected
pub_bad, pub_n = [], 0
for pkg, w in works:
    if w["availability"] != "available" or not w.get("price_eur") or w.get("price_on_request"):
        continue
    pub_n += 1
    f = ROOT / "plotart/artists" / pkg["artist"]["slug"] / (w["slug"] + ".html")
    offer = SEO.artwork_offer(w, "https://example.invalid/", "#seller")
    shown = re.findall(r'<p class="pa-aw-price is-[a-z-]+">([^<]*)</p>', f.read_text(encoding="utf-8")) if f.exists() else None
    if (shown is not None and shown != [html.escape(P.euro(w["price_eur"]), quote=True)]) or not offer \
            or str(offer.get("price")).split(".")[0] != str(int(w["price_eur"])):
        pub_bad.append("%s/%s %s %s" % (pkg["artist"]["slug"], w["slug"], shown, offer))
check("P9 every publicly priced work (%d) still shows its price on its page and in its Offer" % pub_n,
      pub_n > 0 and not pub_bad, pub_bad)

print("PLOTART PRICE ON REQUEST · %d checks, %d passed, %d failed" % (len(checks), sum(checks), len(checks) - sum(checks)))
sys.exit(0 if all(checks) else 1)
