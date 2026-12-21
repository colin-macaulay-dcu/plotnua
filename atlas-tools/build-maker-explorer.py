#!/usr/bin/env python3
"""
PLOTNUA MAKER EXPLORER — BOUNDED BUILDER · v2, REUSABLE COMPONENT (13 Oct 2026)

HISTORY
  v1 (13 Oct 2026) built the explorer into Living in the Garden with its
  JavaScript and CSS inline. Founder decisions that day: concept approved,
  twelve refinements, "The Scannal" display name, top "Show fewer makers",
  compact reset, and the TRIQ QUBE box removed (product name corrected 13 Oct 2026).
  v2 (13 Oct 2026, founder: "Reusable component · Phase 2") extracts ONE
  shared implementation and drives it from per-Discovery configuration,
  without changing appearance, behaviour or eligibility.

THE COMPONENT
  maker-explorer.js   one implementation, reads only its page's config
  maker-explorer.css  one stylesheet, scoped to section#explore-makers
  Both are PINNED here by sha256 (guard G11): a change to either is a
  deliberate re-pin, never a drift.

PER-DISCOVERY CONFIGURATION (PAGES below)
  copy, tabs (label, nouns, published SOURCE, product navigation), headline
  figures, placement anchors. A page gets the explorer ONLY by being listed
  in PAGES. Today that is Living in the Garden alone.

SOURCES ARE PUBLISHED ELIGIBILITY FILES, NEVER ATLAS
  A tab can name only a source in SOURCES. Each source is a published,
  already-governed universe in this repository, read with its OWN
  eligibility rule; nothing here reads Airtable or re-decides eligibility.
    garden-room-universe-v1      every product is eligible (header-checked)
    additional-home-universe-v1  qualification.state == ELIGIBLE only
  A source declares whether its products have a PlotNua product page. Only
  then may a tab link products (your-plot.html?product={id}); otherwise the
  tab must carry a route to the existing journey where they are shown.

GUARDS (G1-G11), unchanged in strictness from v1, now per tab
  G1 counts == universe headers · G2 no held/excluded product; listed == the
  eligible set · G3 no external link; product links only where the source
  allows · G4 no storage/fetch/analytics/URL state · G5 A-Z directory, the
  initial order a shuffle · G6 no endorsement vocabulary · G7 no special
  supplier placement; TRIQ stays published and in Search · G8 no area figure
  in page prose · G9 nothing outside the block (and the stylesheet link)
  changes; placement · G10 no research note in a displayed name · G11 shared
  files pinned, host tokens present, exactly one link and one script.

  G12 (SEO-C2.1, 20 Oct 2026) the opt-in A-Z maker index lists exactly the
  configuration's makers, A to Z, with their counts; each link is the one
  permitted fragment and opens its own maker; no image, price or link out.

  G13 (22 Oct 2026, commercial disclosure) a referral offer comes only from
  commercial/referral-offers.json, renders only inside its own maker's drawer
  (never on a tile, never in the A-Z index, never affecting order), carries the
  fixed commission disclosure, links only to the maker's verified domain with
  no query, and a PREVIEW offer renders only when PN_PREVIEW_OFFERS=1. A page
  that lists any maker with an offer must say so in its footer; a page that
  lists none keeps the original "no commercial arrangement" wording.

  python3 atlas-tools/build-maker-explorer.py --check | --apply   (all PAGES)
"""
import ast, hashlib, html, json, os, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SEARCH_BUILDER = ROOT / "atlas-tools" / "build-search-index.py"
MARK = "PLOTNUA-MAKER-EXPLORER-V1"
V1_CSS_MARK = "PLOTNUA MAKER EXPLORER v1"          # the inline block v1 wrote
SHARED_JS, SHARED_CSS = "maker-explorer.js", "maker-explorer.css"
PINS = {
    # Re-pinned 14 Oct 2026: the summary line now says "1 maker" / "1 product"
    # rather than "1 makers", and the "Show all" control is hidden when every
    # maker already fits (Garden Retreat lists one maker). Output for any
    # directory larger than six makers is unchanged, so Living in the Garden
    # is identical.
    # Re-pinned 14 Oct 2026 (Garden Retreat restructure): optional per-tab
    # availabilityNote and an optional price line per product. A tab without
    # either renders exactly as before (Living in the Garden is unchanged;
    # proved by an output comparison before and after the re-pin).
    # Previous pin: 76846752dc52234d91aee875ed4e5afd0d409f41e1d52fd87474cccebcba3358
    # Re-pinned 14 Oct 2026 (Garden Retreat pre-launch corrections): optional
    # per-product navigation proved by the builder (maker's own page where the
    # grant includes a link back; enumerated authorised images with label and
    # credit), and one read of the URL fragment (#p-<product id>) to open a
    # listed product. Living in the Garden carries none of it and is unchanged.
    # Previous pin: 983a253b77d400033d9c45b324adec17e7c0c8f27b6b2f530c392bc13c6ecb39
    # Re-pinned 16 Oct 2026 (Authorised imagery integration, founder approval to build):
    # maker tiles may lead with one of the maker's own product images, product images
    # show larger and uncropped, and a credit without a link back is plain text.
    # Rules are scoped to #explore-makers; the Provider Explorers carry no images and
    # render as before. Previous pins: js 11335fd6…, css d571b8ca…
    # Re-pinned 22 Oct 2026 (G13 referral-code panel inside a maker's own drawer, benefit-first
    # with one-click copy after founder review; PREVIEW, approval pending). Previous pin: 3dd74336…
    # Re-pinned 22 Oct 2026 (G14 supplier-currency note: one optional line, existing .mx-meta
    # style, rendered after the offer panel only when the maker carries m.cn; the offer panel
    # and every other output are unchanged). Previous pin: dd0bae9e…
    # Re-pinned 27 Oct 2026 (G15, Irish Sauna Company Island Collection, founder approval):
    # an image may show its record's display label (im.label, e.g. "Product visualisation")
    # in place of the bare kind, and a product may carry register-worded note lines
    # (X.notes) under its price. Both are optional: a product or image without them
    # renders exactly as before. Previous pin: 3de07e18…
    # Re-pinned 6 Nov 2026 (Stage 3B D1(b), founder approval): a maker carrying m.rg
    # (every product under a regional price-presentation hold) reads "Available in
    # <region> only" in its drawer header, product status and directory label in place
    # of the Irish-availability wording. A maker without m.rg renders exactly as before.
    # Previous pin: 12553309…
    SHARED_JS:  "1d69b993a4c26f51a76d114ce1fc4d82a91edc99fb23b667949a1baa3005a114",   # 1 Dec 2026: time-limited notes (G15 tnotes) hidden at the time of use after "fu"; before: Stage 3D-D2 (7 Nov 2026) R-MATCH runtime expiry
    # Re-pinned 13 Oct 2026: the stylesheet is now shared with the Provider
    # Explorer (The Borrowed Garden). Every rule is scoped to
    # :is(#explore-makers, #explore-providers), which keeps each rule's
    # specificity identical; Living in the Garden is pixel-identical (10-state
    # parity capture). Previous pin:
    # 30d1c90403c73cdf71794c916515b70415997b85737dad8b48178acd540443ee
    # Re-pinned 20 Oct 2026 (SEO-C2.1): rules for the A-Z maker index appended,
    # scoped to #explore-makers .mx-az, plus one rule that turns off smooth scrolling
    # only while #maker-index is the URL target (arrival fix); every existing rule is unchanged. Previous pin: 105905f348d99fca2635033deeea955587c8c0b7e5c267766b4a1a03f5611b21
    # Re-pinned 22 Oct 2026 (G13 referral-code panel rules appended, scoped to #explore-makers;
    # every existing rule unchanged). Previous pin: 8db1e7bb…
    # Re-pinned 8 Nov 2026 (SEO-GR4): one rule appended for the A-Z index's profile links
    # (#explore-makers .mx-az-list a.mx-az-pf); every existing rule unchanged. Previous pin: ce7df9af…
    # Re-pinned 2 Dec 2026 (Powersheds Apex Log Cabin customer photographs): one
    # lead-and-set block appended, scoped to that product's own id
    # (#mx-p-recrmlUXvX9TbgTj7); every existing rule unchanged. Previous pin: 6ba0729b…
    # Revised 2 Dec 2026 (founder review): the CGI left this product, so the set is the lead
    # across the row with three photographs beneath it, at a capped width.
    SHARED_CSS: "a85bef1db01e406a7d95245385fa5a67921a247afcd16402a6db241f51d6bbd1",
}
CSS_LINK = '<link rel="stylesheet" href="maker-explorer.css">'
JS_TAG = '<script src="maker-explorer.js"></script>'
HOST_TOKENS = ("--paper", "--cream", "--ink", "--soft", "--accent", "--oak")

def die(m): print("REFUSED: " + m); sys.exit(2)

# ── naming (unchanged from v1) ───────────────────────────────────────────────
# The organisation Atlas records literally as "Garden Rooms" (ORG-000001)
# reads as a category; its own Atlas Website field is gardenrooms.ie.
DISPLAY_ALIAS = {"Garden Rooms": "Garden Rooms (gardenrooms.ie)"}

# Presentation only, never written back to Atlas; each entry pins the exact
# Atlas name it corrects and refuses if Atlas changes.
DISPLAY_NAME_BY_ID = {
    "recKFWluu0vDEHn81": {
        "atlas": "The Scannal (3-Bedroom Cabin, listed under Two Bed)",
        "display": "The Scannal",
        "evidence": "All In One Cabins two-bed-cabins page, read 13 Oct 2026: the "
                    "product heading is 'The scannal' (navigation tab 'The Scannal'). "
                    "The parenthesis is PlotNua's note of a taxonomy conflict (the "
                    "supplier's copy says '3 bedroom' on its 'Two Bed Cabins' page), "
                    "recorded in the Atlas description. Display uses the supplier's "
                    "own heading only; no bedroom count is asserted.",
    },
}
ANNOTATION_RE = re.compile(r"listed under|unresolved|conflict|taxonomy|vendor|placeholder|"
                           r"\bTBC\b|\bTBD\b|\bunknown\b|\?|\bsee note|\bper atlas", re.I)
BANNED = ("vetted", "approved", "certified", "recommended", "preferred", "best ",
          "top pick", "trusted", "endorse", "featured", "partner", "sponsored")

# ── published sources ────────────────────────────────────────────────────────
def _gr(U):
    rows = U["products"]
    if len(rows) != U["eligibleCount"]: die("garden-room universe product list != eligibleCount")
    def st(r):
        if r.get("irishAvailabilityConfirmationState") == "Yes": return "c"
        if r.get("noPublishedIrishRoute"): return "r"
        return "u"
    eligible = [(r["organisation"], r["id"], r["productName"], r.get("productType") or "", st(r),
                 {"kinds": [], "price": garden_stock_line(r, garden_price_label(r)), "nav": universe_nav(r),
                  "fu": r.get("priceFreshUntil") if (price_current(r) and not (r.get("priceEvidence") or {}).get("presentationHold")) else None,
                  "region": ((r.get("priceEvidence") or {}).get("presentationHold") or {}).get("region")}) for r in rows]
    # "confirmed" is cross-checked against the qualification signal each
    # LISTED record carries, not against the header: the header's
    # confirmedIrishAvailabilityCount counts excluded products too, so an
    # excluded Irish-confirmed product (a hold, a preview request) made G1
    # refuse a correct build. Two independent fields still have to agree.
    header = {"products": U["eligibleCount"], "makers": U["organisationCount"],
              "confirmed": sum(1 for r in rows if ((r.get("qualification") or {})
                                                   .get("evidenceSignals") or {})
                               .get("irishAvailability") == "confirmed")}
    return eligible, set(), {r["organisation"] for r in rows}, header

def _ah(A):
    rows = A["products"]
    el = [q for q in rows if (q.get("qualification") or {}).get("state") == "ELIGIBLE"]
    held = {q["id"] for q in rows if (q.get("qualification") or {}).get("state") != "ELIGIBLE"}
    def st(q): return "c" if (q.get("irish") or {}).get("state") == "CONFIRMED" else "u"
    eligible = [(q["organisation"], q["id"], q["productName"], "", st(q)) for q in el]
    header = {"products": A["eligibleCount"]}
    # THE PUBLICATION GATE, READ HERE TOO (14 Oct 2026). An artefact that
    # declares the gate is read fail-closed: a product that is not exactly
    # PUBLISHABLE is held, never listed. G1 then refuses the build if the
    # header counted it, rather than quietly showing fewer.
    if A.get("publicationGate"):
        gated = {q["id"] for q in el if q.get("publicVisibility") != "PUBLISHABLE"}
        held |= gated
        eligible = [e for e in eligible if e[1] not in gated]
        # 16 Oct 2026 (BIOBUILDS hold restored): the Additional Home header's
        # eligibleCount is a QUALIFICATION count and still includes a held
        # supplier's eligible products, so with any supplier on HOLD it can
        # never equal the public list. The public figure is therefore read
        # the way _wl reads it -- ELIGIBLE and PUBLISHABLE, from the records
        # themselves -- and the qualification count is cross-checked below so
        # a held product can still never be counted as shown.
        pub_n = sum(1 for q in el if q.get("publicVisibility") == "PUBLISHABLE")
        if pub_n + len(gated) != A["eligibleCount"]:
            die("Additional Home eligibleCount %d != publishable %d + gated %d"
                % (A["eligibleCount"], pub_n, len(gated)))
        header = {"products": pub_n}
    return eligible, held, {q["organisation"] for q in rows}, header

def _wl(W):
    # The wellness universe (DISC-001 Garden Retreat). Public = ELIGIBLE AND
    # PUBLISHABLE, read from the record itself; the header's eligibleCount
    # counts exactly that, so G1 holds the two together.
    if not W.get("publicationGate"): die("the wellness universe does not declare the publication gate")
    rows = W["products"]
    pub = [q for q in rows if (q.get("qualification") or {}).get("state") == "ELIGIBLE"
           and q.get("publicVisibility") == "PUBLISHABLE"]
    held = {q["id"] for q in rows} - {q["id"] for q in pub}
    def st(q): return "c" if (q.get("irish") or {}).get("state") == "CONFIRMED" else "u"
    # Sixth element (14 Oct 2026): the kinds a product carries and a price
    # line, both composed here from the published record only.
    def ptype(q):
        ks = q.get("kinds") or []
        if "combination" in ks:   # one building that is both: Atlas's own type
            return q.get("productType") or KIND_LABEL["combination"]
        if len(ks) > 1:   # dual-use (WILD TUB): say so rather than pick one
            return " or ".join(KIND_LABEL[k] for k in ks).capitalize()
        return q.get("productType") or KIND_LABEL.get((ks or [""])[0], "")
    eligible = [(q["organisation"], q["id"], q["productName"], ptype(q), st(q),
                 {"kinds": q.get("kinds") or [], "price": price_line(q.get("price") or {}),
                  "nav": product_nav(q)})
                for q in pub]
    header = {"products": W["eligibleCount"], "makers": W["organisationCount"],
              "kindCounts": W.get("kindCounts") or {},
              "kindOrganisationCounts": W.get("kindOrganisationCounts") or {}}
    return eligible, held, {q["organisation"] for q in rows if q.get("organisation")}, header

# ── PRODUCT NAVIGATION, PROVED HERE (14 Oct 2026) ─────────────────────────────
# Founder brief "Garden Retreat — final pre-launch corrections", item 1: the
# smallest safe change. Nothing is allowed by default. A product gets
#   href  the maker's own product page, ONLY if that exact URL is VERIFIED in
#         atlas-tools/maker-product-links-v1.json (HTTPS, on a domain that
#         file attributes to THIS maker, HTTP 200, same-host same-path
#         redirects only, no query or fragment, and the page names the
#         product). REVISED 14 Oct 2026 (controlled text-only publication
#         expansion, item 3): an ordinary link to a maker's own public product
#         page no longer needs a supplier permission state -- "do not require
#         an invented supplier permission state for an ordinary link" -- but it
#         needs verified evidence, and arbitrary domains stay impossible;
#   img   ONLY images enumerated in that maker's approved_assets for this
#         exact product code, under a grant whose scope includes "imagery"
#         and whose asset approval is APPROVED; each with its kind label
#         (a visualisation's alt must say so) and the required credit.
# Every published product URL was fetched on 14 Oct 2026 and returned 200 at
# its own address.
RIGHTS = ROOT / "image-rights-records.json"
_RIGHTS = None
# Natural pixel sizes of the four OGNYX assets (fetched 14 Oct 2026), so the
# page reserves their space and nothing jumps when they load.
IMG_DIMS = {"recdcMBs7onIACLiO": (1024, 1026), "recOfcMW6ZjQh8PHj": (1024, 1031),
            "reczY9wkymWQg9df3": (1024, 1022), "reccvs54yEV48AY7R": (1024, 1024)}
# AUTHORISED IMAGERY INTEGRATION (founder approval to build, 16 Oct 2026).
# Natural pixel sizes, fetched 16 Oct 2026, of the four enumerated Tanktribe
# photographs and of every image the garden-room universe's governed
# `imagery`/`imagerySet` blocks carry. A size is presentation data only: an
# image is shown because its governing record allows it, never because it
# has a size here, and an allowed image with no recorded size refuses the build.
IMG_DIMS.update({
    "rec3FDMBST0pgNyyy": (2500, 2392),
    "rec4Kr7TpqB6j15J1": (3200, 3200),
    "rec7V4hnbaDLGRCl3": (1600, 1067),
    "rec8KhBjYMtCRdl49": (1600, 1066),
    "rec8gJrdjRE9ZTpTD": (1600, 1066),
    "recE2XDcjJHVtaL21": (1600, 1200),
    "recG9PYr1tcoZchr5": (2500, 3333),
    "recGaONVqJFaSmCeK": (1600, 900),
    "recGx6gUsWYyOG8ps": (2500, 3750),
    "recH3SlcZeW6cgqpT": (568, 324),
    "recH8zAktYe1fwOZo": (1600, 1067),
    "recI6MPe9X3d166TN": (1600, 950),
    "recIijCYifQXab6Z6": (1600, 1067),
    "recLx85niT6A1hHFb": (2500, 3333),
    "recOkzwdhI2ByNfhY": (1600, 1200),
    "recOwRs3TWWSUyiOr": (2500, 2878),
    "recQNpx3vprHXsh0p": (1600, 1067),
    "recQhN9ar0gKhQVci": (1600, 1067),
    "recSHXVbzqzkbGF00": (1600, 1067),
    "recUjhEFw0d4006R1": (1600, 1067),
    "recV5xOE7fjYvOUMD": (1600, 1067),
    "recXkz96aGYYgH3K3": (2500, 3333),
    "recYsiePLBpxHsPSz": (1600, 2400),
    "reca1N71LmZi78HvZ": (1026, 634),
    "recaMgZPzSbQ5IIx8": (1600, 1067),
    "recaxWkZap8xgHDQQ": (1600, 1067),
    "recdTUXyublD5FGhq": (1600, 1067),
    "recdVvdyz2dF94OLP": (1600, 2133),
    "recde6iunyLgEYvzT": (1600, 1200),
    "recfgvR5hYlgNcZib": (1600, 2400),
    "rechUJ6OW6xNZ0H2R": (1600, 900),
    "recjIJcgO4dHq7H65": (1600, 1067),
    "reclLDeJPPySyGSZU": (1600, 1067),
    "recltDvzNQhm2F3SP": (1600, 1067),
    "recnv5jMRfZR32Sgv": (1600, 1065),
    "recp5bQqCAp5GszpJ": (2089, 2089),
    "recrXC0oZzKJCOgXI": (1600, 1068),
    "recreVS6GWDvjQuEi": (1600, 1067),
    "recvHKzv3ojOozJCG": (1600, 1200),
    "recyz2arjsX1KE6dq": (1600, 2000)
})
# SHORTLIST PREVIEW IMAGERY (review branch, 10 Dec 2026). The Pod Factory's sizes are the
# natural sizes recorded with each photograph's sha256 in supplier-preview-system/showcases/
# the-pod-factory/showcase.json when it was published; NOOK's are PlotNua's hosted 1600 px
# copies as built by supplier-preview-system/build-nook-prefab-showcase.py.
IMG_DIMS.update({
    "PN-ASSET-PODFACTORY-PF-01-POD17-SHOWROOM": (2560, 1182),
    "PN-ASSET-PODFACTORY-PF-02-POD17-DOORS-OPEN": (900, 600),
    "PN-ASSET-PODFACTORY-PF-03-POD17-NIGHT": (900, 600),
    "PN-ASSET-PODFACTORY-PF-04-POD17-INTERIOR": (900, 600),
    "PN-ASSET-PODFACTORY-PF-05-POD22-GARDEN": (900, 600),
    "PN-ASSET-PODFACTORY-PF-06-POD22-WIDE": (900, 600),
    "PN-ASSET-PODFACTORY-PF-07-POD22-GRAVEL": (900, 600),
    "PN-ASSET-NOOK-NOOK-10-INSTALLED-SPAIN": (1600, 1066),
    "PN-ASSET-NOOK-NOOK-20-OAK-GARDEN-ROOM": (1600, 1600),
    "PN-ASSET-NOOK-NOOK-20-BLACK-HOME-OFFICE": (1600, 1600),
    "PN-ASSET-NOOK-NOOK-20-INTERIOR-KITCHEN-BATHROOM": (1600, 900),
    "PN-ASSET-NOOK-NOOK-20-INTERIOR-WINDOW-SEAT": (1600, 900),
    "PN-ASSET-NOOK-NOOK-20-INTERIOR-BEDROOM-BATHROOM": (1600, 900),
})
# IRISH SAUNA COMPANY ISLAND COLLECTION (founder approval 27 Oct 2026): natural
# sizes of the eight enumerated product visualisations at ?width=1024, fetched
# 27 Oct 2026 from irishsaunacompany.com/cdn/shop/files/.
IMG_DIMS.update({
    "recpt4Qq6NPz95fWM": (1024, 1024), "recXNhcB54gi9SmXq": (1024, 1024),
    "recnoZpQDkfooFP2v": (1024, 1024), "recTCNM71LSYMSW4u": (1024, 1024),
    "recd2xqlMd6qyKxhI": (1024, 1024), "reckdF69PkRdLNUHs": (1024, 936),
    "recFRo2HR5jSQ9qnG": (1024, 683),  "recKjOUkGP623IS8K": (1024, 683),
})

# POWERSHEDS APEX LOG CABIN CUSTOMER PHOTOGRAPHS (2 Dec 2026): natural sizes of
# the four cleared files, as served by Powersheds' Sanity project and recorded
# with their sha256 in image-rights-records.json (apex_log_cabin_customer_photos).
IMG_DIMS.update({
    "PN-ASSET-POWERSHEDS-APEX-CP-01": (2048, 1536), "PN-ASSET-POWERSHEDS-APEX-CP-02": (2048, 1536),
    "PN-ASSET-POWERSHEDS-APEX-CP-03": (1440, 1920), "PN-ASSET-POWERSHEDS-APEX-CP-04": (1920, 1440),
})


def rights_row(org):
    global _RIGHTS
    if _RIGHTS is None:
        _RIGHTS = {r["organisation_name"]: r for r in
                   json.loads(RIGHTS.read_text(encoding="utf-8"))["records"]}
    return _RIGHTS.get(org)


def in_scope(r, url):
    """The image-rights gate's own scope rule, read from the rights record:
    the grant's permitted domain, or a DECLARED delivery host AND path prefix
    (16 Oct 2026: Tanktribe's images sit in its own Squarespace namespace).
    A host without a prefix never qualifies."""
    m = re.match(r"https://([^/?#]+)(/[^?#]*)?", url or "")
    if not m:
        return False
    host, path = m.group(1).lower(), m.group(2) or "/"
    dom = (r.get("permitted_domain") or "").lower()
    if dom and host in (dom, "www." + dom):
        return True
    for d in r.get("permitted_delivery_hosts") or []:
        if d.get("host") and d.get("path_prefix") and host == d["host"].lower() and path.startswith(d["path_prefix"]):
            return True
    return False


def _host(u):
    m = re.match(r"https://([^/?#]+)(/|$)", u or "")
    return m.group(1).lower() if m else None


LINKS = ROOT / "atlas-tools" / "maker-product-links-v1.json"

# ── referral offers (G13, 22 Oct 2026) ─────────────────────────────────────
OFFERS = ROOT / "commercial" / "referral-offers.json"
OFFER_PREVIEW = os.environ.get("PN_PREVIEW_OFFERS") == "1"
CODE_RE = re.compile(r"[A-Z0-9]{4,20}")
_OFFERS = None

def offers():
    """maker display name -> the public offer facts the drawer may show."""
    global _OFFERS
    if _OFFERS is not None: return _OFFERS
    D = json.loads(OFFERS.read_text(encoding="utf-8"))
    if D.get("schema") != "plotnua.referral-offers.v1": die("G13 referral offers: unknown schema")
    out = {}
    for o in D["offers"]:
        if o["state"] not in ("PREVIEW", "LIVE"): die("G13 offer state must be PREVIEW or LIVE: " + o["maker"])
        if o["state"] == "PREVIEW" and not OFFER_PREVIEW: continue
        if not CODE_RE.fullmatch(o["code"]): die("G13 offer code is not plain capitals and digits: " + o["maker"])
        if not (isinstance(o["discountPercent"], int) and 1 <= o["discountPercent"] <= 20):
            die("G13 offer discount out of range: " + o["maker"])
        doms = (links_doc()["makerDomains"].get(o["maker"]) or {}).get("domains") or []
        if _host(o["shopHref"]) not in doms or not re.fullmatch(r"https://[A-Za-z0-9.-]+/", o["shopHref"]):
            die("G13 offer link is not the maker's verified home page: " + o["maker"])
        if _host(o["shopHref"]).replace("www.", "", 1) != o["shopSite"]:
            die("G13 offer link label does not match its destination: " + o["maker"])
        if o["maker"] in out: die("G13 two offers for one maker: " + o["maker"])
        out[o["maker"]] = {"code": o["code"], "pct": o["discountPercent"], "site": o["shopSite"],
                           "href": o["shopHref"], "how": o["how"]}
    _OFFERS = out
    return out
_LINKS = None
SAFE_URL = re.compile(r"https://[A-Za-z0-9.-]+/[A-Za-z0-9._~/%+-]*")


def links_doc():
    global _LINKS
    if _LINKS is None:
        _LINKS = json.loads(LINKS.read_text(encoding="utf-8"))
    return _LINKS


def verified_link(pid, org, url):
    """The site label to show when this product's own page is VERIFIED for
    this maker at exactly this URL, else None."""
    D = links_doc()
    e = D["links"].get(pid) or {}
    doms = (D["makerDomains"].get(org) or {}).get("domains") or []
    if (e.get("state") != "VERIFIED" or e.get("organisation") != org or not url
            or e.get("url") != url or e.get("status") != 200 or not SAFE_URL.fullmatch(url)
            or _host(url) not in doms):
        return None
    h = _host(url)
    return h[4:] if h.startswith("www.") else h


def product_nav(q):
    nav = {}
    u = q.get("productUrl")
    site = verified_link(q.get("id"), q.get("organisation"), u)
    if site:
        nav["href"], nav["site"] = u, site
    # IMAGES ARE STILL GOVERNED BY THE RIGHTS RECORD ALONE. A public-
    # information listing has no rights record, so it can never reach here.
    r = rights_row(q.get("organisation"))
    if not r or r.get("public_visibility") != "PUBLISHABLE":
        return nav
    perm = r.get("permission") or {}
    if perm.get("state") != "GRANTED" or "feature" not in (perm.get("scope") or []):
        return nav
    dom = (r.get("permitted_domain") or "").lower()
    if ("imagery" in (perm.get("scope") or []) and r.get("asset_approval_state") == "APPROVED"
            and r.get("required_credit")):
        imgs = []
        for a in r.get("approved_assets") or []:
            if a.get("product_code") != q.get("productCode"):
                continue
            if not in_scope(r, a.get("url")) or a.get("atlas_asset") not in IMG_DIMS:
                die("an approved asset is outside its grant's scope or has no recorded size: %r" % a.get("atlas_asset"))
            kind = {"photograph": "Photograph", "visualisation": "Visualisation"}[a["kind"]]
            if not a.get("alt", "").startswith(kind):
                die("asset %s alt text does not open with its kind (%s)" % (a["atlas_asset"], kind))
            w, h = IMG_DIMS[a["atlas_asset"]]
            im = {"src": a["url"], "alt": a["alt"], "kind": kind, "w": w, "h": h,
                  "credit": r["required_credit"], "creditHref": "https://www.%s/" % dom}
            # G15 (27 Oct 2026): a record may name how its kind is shown, e.g.
            # "Product visualisation"; the label must still say what the kind is.
            if a.get("display_label"):
                if kind.lower() not in a["display_label"].lower():
                    die("G15 asset %s display label does not name its kind (%s)" % (a["atlas_asset"], kind))
                im["label"] = a["display_label"]
            imgs.append(im)
        if imgs:
            nav["img"] = imgs
    return nav


# ── GARDEN-ROOM IMAGERY, READ FROM THE UNIVERSE (16 Oct 2026) ──────────────
# Founder approval to build "Authorised imagery integration", phase 3: the
# Maker Explorer shows the SAME governed images the results already show. It
# reads the `imagery` / `imagerySet` blocks that apply_authorised_imagery.py
# alone writes into the garden-room universe (live grant, scoped prefix,
# Atlas product link, required credit, medium) and decides nothing itself.
# Guard G3 re-proves every one below against the universe and the manifest.
MANIFEST = ROOT / "image-rights-manifest.json"
_GRANTS = None
LIVE_GRANTS = {"Granted — Founder Confirmed", "Granted with Conditions — Founder Confirmed",
               "Granted — Supplier Confirmed (one-click)"}


def grants():
    global _GRANTS
    if _GRANTS is None:
        _GRANTS = {r["organisation_name"].lower(): r for r in
                   json.loads(MANIFEST.read_text(encoding="utf-8"))["rows"]
                   if r.get("permission_outcome") in LIVE_GRANTS}
    return _GRANTS


def universe_images(r):
    return list(r.get("imagerySet") or ([r["imagery"]] if r.get("imagery") else []))


def image_kind(alt):
    return "Visualisation" if (alt or "").startswith("Visualisation") else "Photograph"


def universe_nav(r):
    imgs = []
    for b in universe_images(r):
        if b.get("assetRecord") not in IMG_DIMS:
            die("a governed garden-room image has no recorded size: %r" % b.get("assetRecord"))
        w, h = IMG_DIMS[b["assetRecord"]]
        im = {"src": b["url"], "alt": b["alt"], "kind": image_kind(b["alt"]), "w": w, "h": h,
              "credit": b["credit"]}
        if b.get("linkBack"):
            im["creditHref"] = b["linkBack"]
        imgs.append(im)
    return {"img": imgs} if imgs else {}


def lead_image(products):
    """The maker tile's lead image: one of the images that maker's own
    products already carry in this tab -- a photograph before a
    visualisation, then the A-Z product order. Never a new image."""
    pool = [im for p in products if len(p) > 5 for im in (p[5].get("img") or [])]
    pool.sort(key=lambda im: im["kind"] != "Photograph")
    return dict(pool[0]) if pool else None


KIND_LABEL = {"sauna": "Outdoor sauna", "hot-tub": "Hot tub", "cold-plunge": "Cold plunge",
              "combination": "Sauna and hot tub building"}


# A price is shown in the currency its record carries: EUR, or GBP where the
# founder's currency register (atlas-tools/price-currency-corrections.json,
# 22 Oct 2026) records that the supplier publishes the amount in pounds. Never
# converted; any other currency is not shown at all (G14).
CURRENCY_SYMBOL = {"EUR": "€", "GBP": "£"}
CURRENCY_REG = ROOT / "atlas-tools" / "price-currency-corrections.json"


def currency_register():
    if not CURRENCY_REG.exists():
        return {}, {}
    R = json.loads(CURRENCY_REG.read_text(encoding="utf-8"))
    if R.get("schema") != "plotnua.price-currency-corrections": die("G14 currency register: unknown schema")
    return {c["id"]: c for c in R.get("corrections", [])}, dict(R.get("makerNotes") or {})


# ── MAKER AND PRODUCT NOTES (G15, founder approval 27 Oct 2026) ─────────────
# Irish Sauna Company Island Collection: one provenance line in the maker's
# drawer and short factual lines under named products, worded by the founder
# and held in atlas-tools/maker-product-notes.json with their evidence.
#
# TIME-LIMITED PRICES (founder instruction 1 Dec 2026). A note with a validUntil
# date (an introductory price) marks the product's shown price as current only
# through that day (Europe/Dublin), exactly like an R-MATCH "fu":
#   - while current, the note is shown as a time-limited note ("tnotes") and the
#     figure carries "fu" = validUntil, so maker-explorer.js replaces the figure
#     with "Price not currently verified" and drops the note at the time of use,
#     whenever the page was built;
#   - once passed (as of the build's price date), the note is not shown and the
#     figure is "Price not currently verified". The note stays in the register as
#     history. The build is never refused for it: an expired supplier price must
#     not stop unrelated releases (it used to: 1 Dec 2026, every release).
# The price date is PRICE_TODAY (Europe/Dublin; PLOTNUA_PRICE_AS_OF, or the older
# PN_NOTES_TODAY, overrides it). The release gate sets it to the day the price
# sources last changed (atlas-tools/price_as_of.py), so a release that publishes
# price data is judged as of today and one that does not is judged as built.
NOTES_REG = ROOT / "atlas-tools" / "maker-product-notes.json"
_NOTES = None
NOTE_UNTIL, NOTE_EXPIRED = {}, {}   # product id -> last current day of its time-limited price (current / passed)


def notes_register():
    """(maker notes, product notes that are always shown). Time-limited notes: NOTE_UNTIL / NOTE_EXPIRED and
    time_limited_notes()."""
    global _NOTES, _TNOTES
    if _NOTES is not None:
        return _NOTES
    if not NOTES_REG.exists():
        _NOTES, _TNOTES = ({}, {}), {}
        return _NOTES
    R = json.loads(NOTES_REG.read_text(encoding="utf-8"))
    if R.get("schema") != "plotnua.maker-product-notes.v1": die("G15 notes register: unknown schema")
    today = os.environ.get("PN_NOTES_TODAY") or PRICE_TODAY
    maker = {}
    for k, v in (R.get("makerNotes") or {}).items():
        if not v.get("text") or not v.get("evidence"): die("G15 maker note without text or evidence: " + k)
        maker[k] = v["text"]
    prod, tprod = {}, {}
    for pid, lst in (R.get("productNotes") or {}).items():
        out, tout = [], []
        for n in lst:
            if not n.get("text") or not n.get("evidence"): die("G15 product note without text or evidence: " + pid)
            u = n.get("validUntil")
            if u is not None:
                if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(u)): die("G15 the note for %s has an invalid validUntil" % pid)
                if today > u:
                    NOTE_EXPIRED[pid] = max(NOTE_EXPIRED.get(pid, u), u)
                    continue
                NOTE_UNTIL[pid] = min(NOTE_UNTIL.get(pid, u), u)
                tout.append(n["text"])
                continue
            out.append(n["text"])
        if out:
            prod[pid] = out
        if tout:
            tprod[pid] = tout
    # a product whose time-limited price has passed shows no figure, even if another of its notes is still current
    for pid in NOTE_EXPIRED:
        NOTE_UNTIL.pop(pid, None)
        tprod.pop(pid, None)
    _NOTES, _TNOTES = (maker, prod), tprod
    return _NOTES


_TNOTES = None


def time_limited_notes():
    notes_register()
    return _TNOTES


# ── GARDEN-ROOM PRICES (founder approval, 4 Nov 2026: DISC-008 pricing correction) ──
# Every garden-room product carries a price label read from its own priceEvidence, with
# EXACTLY the interpretation PlotNua's product page applies (your-plot.html pnPriceView:
# ambiguous first, then quote-only, then a usable figure as range / from / estimated /
# quoted / exact, in the record's own currency, never converted). Only the wording around
# the figure is the explorer's. atlas-tools/prove-explorer-price-parity.mjs (retired 21 Dec 2026 with Living in the Garden's explorer; its successor is prove-living-gallery-price-parity.mjs) ran the page's
# own pnPriceView on every product and proves the two agree.
#   Verified, EUR        "€X" / "From €X" + the recorded VAT position
#   Verified, GBP        "£X · UK price"
#   anything else priced "Indicative price: €X" (GBP / USD keep their region note)
#   quote only           "Price on enquiry"
#   missing / conflicting / zero / no currency   "Price unavailable"
# The Powersheds price register (maker-product-notes.json productPrices) is retired by this
# change: its three verified prices now come from the same records, by the same rule.
PAGE_SYMBOL = {"EUR": "\u20ac", "GBP": "\u00a3", "USD": "$"}
REGION_NOTE = {"GBP": " \u00b7 UK price", "USD": " \u00b7 US price"}
PRICE_UNAVAILABLE, PRICE_ENQUIRY, PRICE_INDICATIVE = "Price unavailable", "Price on enquiry", "Indicative price: "
# STAGE 3D-D2 (founder approval 7 Nov 2026): a price that fails R-MATCH -- decided once,
# centrally, by the generator (priceState) -- or whose priceFreshUntil has passed, is
# never shown as a current figure. maker-explorer.js applies the same expiry at the time
# of use from the product's "fu".
PRICE_UNVERIFIED = "Price not currently verified"


def _dublin_today():
    import datetime as _dt, os as _os
    if _os.environ.get("PLOTNUA_PRICE_AS_OF"):
        return _dt.date.fromisoformat(_os.environ["PLOTNUA_PRICE_AS_OF"]).isoformat()
    try:
        from zoneinfo import ZoneInfo
        return _dt.datetime.now(ZoneInfo("Europe/Dublin")).date().isoformat()
    except Exception:
        return _dt.datetime.utcnow().date().isoformat()


PRICE_TODAY = _dublin_today()


def price_current(r):
    """R-MATCH as published: eligible, and its last current day not yet passed."""
    fu = r.get("priceFreshUntil")
    return r.get("priceState") == "eligible" and isinstance(fu, str) and PRICE_TODAY <= fu


def _usable(v):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0 and v == v and v != float("inf") else None


def _page_money(v, cur):
    """toLocaleString('en-IE') for these values: thousands commas, up to three decimals, no trailing zeros."""
    n = ("{:,.3f}".format(v)).rstrip("0").rstrip(".") if not float(v).is_integer() else "{:,}".format(int(v))
    sym = PAGE_SYMBOL.get(cur)
    return (sym + n) if sym else ((cur + "\u00a0" + n) if cur else n)


def page_price_view(r):
    """A port of your-plot.html pnPriceView() for one garden-room universe record (as normalizePoolProduct
    passes it: price, currency, priceEvidence). Returns (kind, display, currency)."""
    e = r.get("priceEvidence") or {}
    cur = (r.get("currency") or "").strip().upper() or None
    if e.get("adjudication") == "ambiguous":
        return "ambiguous", None, cur
    if e.get("quoteOnly") is True:
        return "quote-only", None, cur
    amount = _usable(r.get("price"))
    if amount is None:
        return "none", None, cur
    if e.get("configurations"):
        die("price: %s carries named configurations; port pnPriceConfigurations before showing it" % r["id"])
    fr, to, base = _usable(e.get("from")), _usable(e.get("to")), _usable(e.get("base"))
    t = re.sub(r"\s+", " ", e.get("priceType") or "").strip().lower()
    if fr is not None and to is not None and to > fr: kind = "range"
    elif t == "starting from" or (base is None and fr is not None): kind = "from"
    elif t == "estimated price": kind = "estimated"
    elif t == "custom quote": kind = "quoted"
    else: kind = "exact"
    fig = (_page_money(fr, cur) + "\u00a0\u2013\u00a0" + _page_money(to, cur)) if kind == "range" else _page_money(amount, cur)
    disp = {"from": "From ", "estimated": "Estimated ", "quoted": "Quoted "}.get(kind, "") + fig
    return kind, disp, cur


OOS_SUFFIX = " \u00b7 Out of stock"


def garden_stock_line(r, label):
    """STOCK BESIDE THE PRICE, NEVER IN PLACE OF DELIVERY (founder instruction, 10 Dec
    2026). Atlas's explicit 'Out of Stock' availability state is stated on the row so a
    browsable out-of-stock product says so. A withheld-figure hold already leads with
    its own 'Out of stock' label (11 Nov 2026), so it is left exactly as it was."""
    if r.get("availabilityStatus") != "Out of Stock" or label.startswith("Out of stock"):
        return label
    return label + OOS_SUFFIX


def garden_price_label(r):
    kind, disp, cur = page_price_view(r)
    # NOOK STAGE 3A (founder decision 6 Nov 2026): a HELD price (atlas-tools/
    # price-presentation-holds.json, carried as priceEvidence.presentationHold) may be
    # shown only with its qualification immediately beside it. The product page shows
    # the qualification instead of the figure; this line has room for both.
    # prove-explorer-price-parity.mjs P6 proves the wording.
    hold = (r.get("priceEvidence") or {}).get("presentationHold")
    if hold:
        e = r.get("priceEvidence") or {}
        q = (hold.get("qualification") or "").strip()
        vat = (e.get("includesVat") or "").strip().lower()
        # Stage 3C (6 Nov 2026): a WITHHELD figure (Rayco) is never shown, verified or
        # not; the label and qualification stand in its place. NOOK and ECC unchanged.
        if hold.get("figure") == "withheld":
            lab = (hold.get("label") or "").strip()
            if not q or not lab or re.search(r"\d", lab + q):
                die("price: held product %s withholds its figure but has no label/qualification, or shows a number" % r["id"])
            return lab + ". " + q
        if not q or disp is None or cur != "EUR" or e.get("status") != "Verified":
            die("price: held product %s needs a verified euro price and a qualification" % r["id"])
        # Stage 3B (6 Nov 2026): a VAT-inclusive held price (ECC, a regional price)
        # is shown as the figure followed by its qualification, which states the VAT
        # basis itself. Declared on the hold, and checked against the Atlas price.
        if hold.get("vatBasis") == "included":
            if vat != "yes" or "VAT" not in q:
                die("price: held product %s is declared VAT-inclusive but Atlas or the qualification disagrees" % r["id"])
            return disp + ". " + q
        if vat not in ("no", "excluding vat"):
            die("price: held product %s needs a verified euro price excluding VAT and a qualification" % r["id"])
        return disp + " excluding VAT. " + q
    if kind == "quote-only":
        return PRICE_ENQUIRY
    if disp is not None and not price_current(r):
        return PRICE_UNVERIFIED
    if disp is None or cur not in PAGE_SYMBOL:
        return PRICE_UNAVAILABLE
    e = r.get("priceEvidence") or {}
    if e.get("status") == "Verified" and cur == "EUR":
        vat = (e.get("includesVat") or "").strip().lower()
        # Stage 3D-C2 (founder approval, 7 Nov 2026): a VAT-inclusive position resting on
        # the supplier's current terms of sale (atlas-tools/vat-terms-evidence.json) says so.
        if vat == "yes" and e.get("vatBasis") == "supplier-terms":
            return disp + " incl. VAT (supplier\u2019s terms)"
        if e.get("vatBasis") not in (None, "supplier-terms") or (e.get("vatBasis") and vat != "yes"):
            die("price: %s carries an unknown or contradictory VAT basis" % r["id"])
        return disp + (" incl. VAT" if vat == "yes" else " excl. VAT" if vat in ("no", "excluding vat") else " \u00b7 VAT not stated")
    if e.get("status") == "Verified" and cur == "GBP":
        return disp + REGION_NOTE["GBP"]
    return PRICE_INDICATIVE + disp + REGION_NOTE.get(cur, "")


def price_line(pr):
    """A short, homeowner-readable price line from a VERIFIED_NUMERIC_PRICE
    record. Its VAT position is carried over exactly; nothing is inferred."""
    sym = CURRENCY_SYMBOL.get(pr.get("currency"))
    if pr.get("state") != "VERIFIED_NUMERIC_PRICE" or not sym:
        return ""
    amt = (sym + "{:,.0f}").format(pr["amount"]) if float(pr["amount"]).is_integer() else (sym + "{:,.2f}").format(pr["amount"])
    basis = pr.get("basis") or ""
    lead = "From " + amt if pr.get("type") == "Starting From" else amt
    if "for the range" in basis:
        lead += " (range price)"
    if "including VAT" in basis:
        return lead + " incl. VAT"
    if "excluding VAT" in basis:
        return lead + " excl. VAT"
    return lead + " · VAT not stated"

SOURCES = {
    "garden-room-universe-v1": {
        "file": "garden-room-recommendation-universe-v1.json", "read": _gr,
        # your-plot.html?product= resolves the Garden Room pool, so these
        # products have a PlotNua product page.
        "productPage": "your-plot.html?product={id}",
    },
    "additional-home-universe-v1": {
        "file": "additional-home-universe-v1.json", "read": _ah,
        # The deep link resolves the Garden Room pool only and fails closed
        # for a garden home, so these products have NO product page yet.
        "productPage": None,
    },
    "wellness-universe-v1": {
        "file": "wellness-universe-v1.json", "read": _wl,
        "productPage": None,
        # NO JOURNEY YET, SAID PLAINLY. Garden Retreat's property check is
        # "being prepared" (its own page says so) and no product page resolves
        # a wellness product, so there is nowhere honest to send anyone. The
        # tab therefore lists products as TEXT with no onward link, rather
        # than routing to a journey that would not show them.
        "noJourneyYet": True,
    },
}
# RETIRED (21 Dec 2026, founder instruction, overhaul in draft): Living in the Garden's explorer is replaced by the
# on-page gallery (atlas-tools/prototypes/garden-buildings/build.py), which lists the same governed universes with a
# tile per maker, a range per maker and a detail per building. Its configuration is kept below, unused, for the
# record; --check refuses if an explorer comes back on the page without being configured here again.
RETIRED_PAGES = {
    "discovery-living-in-the-garden.html": {
        "kicker": "Makers and Products",
        "heading": "Explore makers and products",
        "intro": ("Discover real garden rooms, garden offices and garden homes researched by\n"
                  "      PlotNua. Explore product details, published specifications and availability\n"
                  "      information before deciding what might work for your property."),
        # SEO-C2.1 (20 Oct 2026): a compact A-Z index of every maker, in plain
        # HTML, so homeowners (and search engines) can find any maker without
        # JavaScript. Generated from the same configuration (guard G12).
        "azIndex": True,
        "tabs": [
            {"key": "gardenRooms", "id": "rooms", "label": "Garden rooms",
             "nouns": ["garden room", "garden rooms"], "source": "garden-room-universe-v1"},
            {"key": "gardenHomes", "id": "homes", "label": "Garden homes",
             "nouns": ["garden home", "garden homes"], "source": "additional-home-universe-v1",
             "route": {"href": "garden-buildings.html#/homes/",
                       "note": "Every garden home listed here also appears in the Garden Homes gallery, with its price as the maker publishes it.",
                       "label": "Open the Garden Homes gallery"}},
        ],
        # (figure key, label). researchedMakers = union of organisations
        # across every source the page uses, held-only makers included as
        # research and never named.
        "headline": [("tab:gardenRooms", "garden rooms"), ("tab:gardenHomes", "garden homes"),
                     ("researchedMakers", "makers researched")],
        # SUPPLIER GALLERY CONSOLIDATION (founder approval 31 Oct 2026, preview only):
        # the explorer continues the Premium Supplier Gallery above it as ONE section.
        # It drops its own kicker, H2 and introduction (the gallery carries them),
        # opens with a sub-heading, and hands its headline figures to the gallery
        # through the configuration ("headline"); see CONTINUATION below.
        "continuation": {
            "heading": "Browse every product",
            "availability_note": "Waltons has no verified delivery route to the Republic of Ireland. Dunster House’s direct delivery is mainland UK only; selected models are listed by Shed Factory Ireland. Check the exact model and delivery address with the reseller. For other products, use the Confirmed filter to see listings with evidenced Irish availability.",
        },
        "noscript": ("search PlotNua&rsquo;s garden rooms and garden homes"),
        "after": "Garden room prices are hard to compare.",
        "before": 'id="discover-your-property"',   # was Route B's headline (removed 21 Dec 2026, draft PR #289)
        # DISC-008 Phase 2 (3 Nov 2026): the explorer now closes chapter 04; chapter 05 follows this marker.
        "block_end": "  <!-- LG-CH05 · THE PRACTICALITIES",
        "first_build_anchor": "  <!-- 6c · PLOTNUA-DISCOVERY-MAKERS-PHASE1",
        "css_anchor": "/* PLOTNUA A11Y VISUAL v1 · END */\n</style>",
        # 21 Dec 2026 (founder instruction, draft PR #289): the page's Property Check links are removed; the
        # links this build must never disturb are now the page's primary entry points, the hero's Garden
        # Buildings pair (each appears twice: one copy for desktop, one for phones).
        "keep_links": ('href="garden-buildings.html#/rooms/"',
                       'href="garden-buildings.html#/homes/"'),
    },    # DISC-001 Garden Retreat. Founder decision 14 Oct 2026: "OGNYX public
    # integration — PROCEED". One tab over the wellness universe; products are
    # listed as text (see SOURCES: noJourneyYet). Inserted after "Where this is
    # sold in Ireland" and before the evidence section, on first build.
}

# Journeys a tab may route to when its products have no product page.
ALLOWED_ROUTES = {"your-plot.html?discovery=residential", "your-plot.html?discovery=garden-room"}

# ── per-Discovery configuration ──────────────────────────────────────────────
AVAIL_NOTE = ("Prices are as each maker publishes them. Confirm delivery and "
              "installation details directly with the supplier.")
PAGES = {
    "discovery-garden-retreat.html": {
        "kicker": "Makers and Products",
        "heading": "Explore makers and products",
        "intro": ("Saunas, hot tubs and cold plunges from makers whose published products PlotNua\n"
                  "      has checked. Makers are never ranked; open one to see its products and the\n"
                  "      prices it publishes."),
        # Three kind tabs over one universe (restructure brief 14 Oct 2026:
        # "Saunas, Hot Tubs, Cold Plunges"). Irish availability is not
        # established per product for any of them, so each tab says what a
        # homeowner should do rather than counting zero.
        "tabs": [
            {"key": "saunas", "id": "saunas", "label": "Saunas", "kinds": ["sauna"],
             "nouns": ["sauna", "saunas"], "source": "wellness-universe-v1",
             "availabilityNote": AVAIL_NOTE},
            {"key": "hotTubs", "id": "hot-tubs", "label": "Hot tubs", "kinds": ["hot-tub"],
             "nouns": ["hot tub", "hot tubs"], "source": "wellness-universe-v1",
             "availabilityNote": AVAIL_NOTE},
            {"key": "coldPlunges", "id": "cold-plunges", "label": "Cold plunges", "kinds": ["cold-plunge"],
             "nouns": ["cold plunge", "cold plunges"], "source": "wellness-universe-v1",
             "availabilityNote": AVAIL_NOTE},
        ],
        "headline": [("tab:saunas", "saunas"), ("tab:hotTubs", "hot tubs"), ("tab:coldPlunges", "cold plunges"),
                     ("listedMakers", "makers")],
        # Consolidation (31 Oct 2026): one section with the gallery; the A-Z index
        # (G12) replaces the gallery's former A-Z directory as the no-JavaScript
        # route to every maker.
        "continuation": {"heading": "Browse every product"},
        "azIndex": True,
        "noscript": "search PlotNua&rsquo;s saunas, hot tubs and cold plunges",
        # Restructure, 14 Oct 2026: the directory sat after "Could it work for
        # your property?" and before the practical considerations.
        # DISC-001 Phase 2 (founder approval, 4 Nov 2026): the explorer now closes chapter 04, after the
        # comparison; chapter 05 ("Could it work", then the practical part) follows this marker, as DISC-008.
        "after": "<h2>What each one asks of your garden</h2>",
        "before": "<h2>Could it work for your property?</h2>",
        "insert_first_build": True,
        "first_build_anchor": '  <section class="article-section reveal" id="the-practical-part">',
        "block_end": "  <!-- GR-CH05 · THE PRACTICALITIES",
        "css_anchor": "/* PLOTNUA A11Y VISUAL v1 · END */\n</style>",
        "keep_links": ('href="discovery-living-in-the-garden.html"',),
    },
}

def info_pages():
    src = SEARCH_BUILDER.read_text(encoding="utf-8")
    m = re.search(r"^SUPPLIER_INFO_PAGES = (\{.*?^\})", src, re.S | re.M)
    if not m: die("SUPPLIER_INFO_PAGES not found in build-search-index.py")
    return ast.literal_eval(m.group(1))

# Display-name overrides seen across EVERY page in one run. Checked once, in
# main(): an override must name a product some page lists, not every page.
SEEN_OVERRIDES = set()

# ── data for one page ────────────────────────────────────────────────────────
def load(P):
    cache, seen_override, all_orgs, held_all, tabs = {}, set(), set(), set(), []
    def name(pid, atlas_name):
        o = DISPLAY_NAME_BY_ID.get(pid)
        if not o: return atlas_name
        if atlas_name != o["atlas"]:
            die("display-name override for %s is stale: Atlas now says %r" % (pid, atlas_name))
        seen_override.add(pid)
        return o["display"]
    for T in P["tabs"]:
        S = SOURCES.get(T["source"])
        if not S: die("tab %r names a source that is not a published eligibility file" % T["key"])
        if T["source"] not in cache:
            cache[T["source"]] = S["read"](json.loads((ROOT / S["file"]).read_text(encoding="utf-8")))
        eligible, held, orgs, header = cache[T["source"]]
        all_orgs |= orgs; held_all |= held
        if T.get("kinds"):
            # A kind tab (14 Oct 2026): exactly the source's products of that
            # kind, held to the universe's own per-kind header.
            if len(T["kinds"]) != 1: die("tab %r: a kind tab names exactly one kind" % T["key"])
            k = T["kinds"][0]
            if k not in header.get("kindCounts", {}): die("tab %r: the source declares no count for kind %r" % (T["key"], k))
            eligible = [e for e in eligible if len(e) > 5 and k in e[5]["kinds"]]
            header = {"products": header["kindCounts"][k], "makers": header["kindOrganisationCounts"][k]}
        by, regions = {}, {}
        MNOTES, PNOTES = notes_register()
        for e in eligible:
            org, pid, pname, ptype, st = e[:5]
            row = [pid, name(pid, pname), ptype, st]
            if len(e) > 5 and e[5].get("price"):
                row.append(e[5]["price"])
            nav = dict(e[5]["nav"]) if len(e) > 5 and e[5].get("nav") else {}
            # STAGE 3D-D2: the shown figure's last current day; maker-explorer.js
            # replaces the figure with "Price not currently verified" after it.
            if len(e) > 5 and e[5].get("fu"):
                nav["fu"] = e[5]["fu"]
            if pid in PNOTES:
                nav["notes"] = list(PNOTES[pid])
            # time-limited prices (G15, 1 Dec 2026): a passed one shows no figure; a current one carries its last day
            if len(row) > 4 and row[4] and pid in NOTE_EXPIRED:
                row[4] = PRICE_UNVERIFIED
                nav.pop("fu", None)
            elif len(row) > 4 and row[4] and row[4] != PRICE_UNVERIFIED and pid in NOTE_UNTIL:
                nav["fu"] = min(nav.get("fu") or NOTE_UNTIL[pid], NOTE_UNTIL[pid])
                if pid in time_limited_notes():
                    nav["tnotes"] = list(time_limited_notes()[pid])
            if nav:
                if len(row) == 4:
                    row.append("")
                row.append(nav)
            by.setdefault(org, []).append(row)
            regions.setdefault(org, set()).add((e[5].get("region") if len(e) > 5 else None) or None)
        makers = []
        for k, v in sorted(by.items(), key=lambda kv: kv[0].lower()):
            mk = {"m": DISPLAY_ALIAS.get(k, k), "p": sorted(v, key=lambda x: x[1].lower())}
            # Stage 3B D1(b), 6 Nov 2026: a maker whose every product carries a
            # regional price-presentation hold works in that region only. m.rg
            # replaces "Irish availability confirmed" with "Available in <region>
            # only" in the header, product status, directory and A-Z. A maker with
            # a mixture is refused rather than described wrongly.
            rgs = regions.get(k, {None})
            if rgs != {None}:
                if len(rgs) != 1 or None in rgs: die("RG1 %s mixes regional and non-regional products" % k)
                if any(r[3] != "c" for r in v): die("RG1 %s is regional but not every product is Irish-confirmed" % k)
                mk["rg"] = next(iter(rgs))
            lead = lead_image(mk["p"])
            if lead:
                mk["l"] = lead
            if mk["m"] in offers():
                mk["o"] = offers()[mk["m"]]
            # The supplier-currency note (G14): only for a maker whose shown
            # prices include a register-listed one, worded by the register.
            CORR, NOTES = currency_register()
            if any(r[0] in CORR and len(r) > 4 and r[4] for r in mk["p"]):
                if mk["m"] not in NOTES: die("G14 %s shows a register-listed price but has no currency note" % mk["m"])
                mk["cn"] = NOTES[mk["m"]]
            # G15: the maker's provenance line uses the same one-line slot; a
            # maker can never carry both a currency note and a provenance line.
            if mk["m"] in MNOTES:
                if mk.get("cn"): die("G15 %s would carry two maker notes" % mk["m"])
                mk["cn"] = MNOTES[mk["m"]]
            makers.append(mk)
        figures = {"products": len(eligible), "makers": len(by),
                   "confirmed": sum(1 for e in eligible if e[4] == "c"),
                   "noRoute": sum(1 for e in eligible if e[4] == "r")}
        cfg = {"key": T["key"], "nouns": T["nouns"], "figures": figures, "makers": makers,
               "productLink": S["productPage"]}
        if T.get("availabilityNote"):
            if figures["confirmed"]: die("tab %r: an availability note replaces a count of zero only" % T["key"])
            cfg["availabilityNote"] = T["availabilityNote"]
        if not S["productPage"]:
            if T.get("route"):
                if S.get("noJourneyYet"): die("tab %r routes to a journey its source says does not exist" % T["key"])
                cfg["route"] = T["route"]
            elif not S.get("noJourneyYet"):
                die("tab %r has no product page and no route" % T["key"])
        elif T.get("route"):
            die("tab %r links products; it must not also carry a route" % T["key"])
        tabs.append({"T": T, "cfg": cfg, "header": header, "eligible_ids": {e[1] for e in eligible}})
    SEEN_OVERRIDES.update(seen_override)
    return tabs, len(all_orgs), held_all

# ── SEO-C2.1 · the A-Z maker index (20 Oct 2026) ────────────────────────────
# One line per maker, from the SAME configuration the interactive directory
# reads: name, product count, Irish-availability wording. Alphabetical because
# that is the directory order the fairness rules already require (G5); the
# interactive first view stays a shuffle. Each name links to the explorer's one
# permitted fragment, #p-<the maker's first product, A to Z>, which opens that
# maker. No image, price, badge or external link. Guard G12 proves all of it.
AZ_STATE = {"c": "Irish availability confirmed",
            "s": "Irish availability confirmed for some products",
            "u": "Irish availability not yet confirmed"}

# SEO-GR4 (founder approval 8 Nov 2026): a maker that has an approved PUBLIC profile page on PlotNua
# gets a second, plain link beside its index line, to that page. The index stays an index: same
# makers, same A-to-Z order, same counts; no ranking, badge or preference, and every maker with a
# profile is linked the same way. A profile page qualifies only while it is in sitemap.xml, carries
# index/follow, has a self canonical and names the maker in its <title> (guard G12b).
PROFILE_PAGES = {   # maker name exactly as the index shows it -> (public page, link text)
    "Don Modular Homes": ("suppliers/don-modular-homes.html", "Don Modular Homes profile"),
    "Elm Landscaping (Garden Rooms)": ("suppliers/elm-landscaping.html", "Elm Landscaping profile"),
    "Garden Room Ireland": ("suppliers/garden-room-ireland.html", "Garden Room Ireland profile"),
    "Gardenhouse24 Ireland": ("suppliers/gardenhouse24.html", "Gardenhouse24 profile"),
    # Arctic Wellness (founder brief, 10 Nov 2026): its live showcase.
    "Arctic Wellness": ("suppliers/arctic-wellness.html", "Arctic Wellness profile"),
}
# The three maker guides (All In One Cabins, Concept Modular, Shomera) are NOT linked here: their own
# builders (build-garden-maker-pages.py, build-shomera-guide.py) require exactly one link from Living in
# the Garden, which they already have. They gain links from the supplier profiles' "More garden room
# makers" row instead.
PROFILE_TITLE_NAME = {"Elm Landscaping (Garden Rooms)": "Elm Landscaping", "Gardenhouse24 Ireland": "Gardenhouse24"}


def profile_ok(name):
    """G12b: the profile page is published and is about this maker."""
    page, _ = PROFILE_PAGES[name]
    f = ROOT / page
    if not f.exists(): die("G12b profile page missing for %s: %s" % (name, page))
    src = f.read_text(encoding="utf-8")
    if ("<loc>https://plotnua.ie/%s</loc>" % page) not in (ROOT / "sitemap.xml").read_text(encoding="utf-8"):
        die("G12b profile page for %s is not in sitemap.xml" % name)
    if not re.search(r'<meta name="robots" content="index, follow">', src):
        die("G12b profile page for %s is not index, follow" % name)
    if ('<link rel="canonical" href="https://plotnua.ie/%s">' % page) not in src:
        die("G12b profile page for %s does not canonicalise to itself" % name)
    t = re.search(r"<title>(.*?)</title>", src, re.S)
    if not t or PROFILE_TITLE_NAME.get(name, name).lower() not in html.unescape(t.group(1)).lower():
        die("G12b profile page for %s does not name the maker in its title" % name)
    return page


def maker_state(m):
    c = sum(1 for p in m["p"] if p[3] == "c")
    return "c" if c == len(m["p"]) else ("s" if c else "u")

def az_index(tabs):
    parts = ["%d %s" % (len(t["cfg"]["makers"]), t["cfg"]["nouns"][0]) for t in tabs]
    counts = (" and ".join(p + " makers" for p in parts) if len(parts) < 3
              else ", ".join(parts[:-1]) + " and " + parts[-1] + " makers")
    h = ['    <details class="mx-az" id="maker-index">',
         f'      <summary>All {counts}, A to Z</summary>',
         '      <p class="mx-az-note">An index, not a ranking: makers are listed alphabetically so each one '
         'can be found. Counts are the products PlotNua currently makes public. Choose a maker to open it '
         'in the directory above.' + (' Where PlotNua has published a maker profile, it is linked beside '
         'the maker.' if any(m["m"] in PROFILE_PAGES for t in tabs for m in t["cfg"]["makers"]) else '') + '</p>']
    for t in tabs:
        c = t["cfg"]
        h.append(f'      <h3 class="mx-az-h">{html.escape(t["T"]["label"])}</h3>')
        h.append(f'      <ul class="mx-az-list" aria-label="{html.escape(c["nouns"][0].capitalize())} makers, A to Z">')
        for m in c["makers"]:
            n = len(m["p"])
            pf = ""
            if m["m"] in PROFILE_PAGES:   # SEO-GR4: the maker's approved public profile page
                pf = ' <a class="mx-az-pf" href="%s">%s</a>' % (html.escape(profile_ok(m["m"])),
                                                              html.escape(PROFILE_PAGES[m["m"]][1]))
            h.append(f'        <li><a href="#p-{html.escape(m["p"][0][0])}">{html.escape(m["m"])}</a> '
                     f'<span>{n} {html.escape(c["nouns"][0 if n == 1 else 1])} &middot; '
                     f'{html.escape("Available in " + m["rg"] + " only") if m.get("rg") else AZ_STATE[maker_state(m)]}</span>{pf}</li>')
        h.append('      </ul>')
    h.append('    </details>')
    return "\n".join(h) + "\n"

# ── markup ───────────────────────────────────────────────────────────────────
NO_ARRANGEMENT = ("Makers are not ranked, and PlotNua has no\n"
                  "      commercial arrangement with any maker listed.")

def offer_makers(tabs):
    return sorted({m["m"] for t in tabs for m in t["cfg"]["makers"] if m.get("o")}, key=str.lower)

# Founder-approved directory disclosure (22 Oct 2026, coordinated TimberIN release). Future-proof: it
# makes no claim about makers without an arrangement; the makers with a CURRENT (live, agreed) arrangement
# are named from the governed offers file, so a proposed partnership is never implied to be agreed.
APPROVED_DISCLOSURE = ("Some makers have commercial arrangements with PlotNua, including referral commissions. "
                       "These arrangements never influence which makers are listed, their order or PlotNua&rsquo;s "
                       "independent assessments. Commercial relationships are identified where relevant.")

def current_relationships(names):
    who = names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]
    return ("Current commercial relationship%s: %s (referral commission on qualifying purchases made with a PlotNua code)."
            % ("" if len(names) == 1 else "s", html.escape(who)))

def commercial_line(tabs):
    """The footer's commercial sentences. Unchanged wording where no listed maker
    has an offer; otherwise the approved disclosure, naming every maker with a current arrangement."""
    names = offer_makers(tabs)
    if not names: return NO_ARRANGEMENT
    return ("Makers are not ranked, and their order is shuffled on every visit.\n      "
            + APPROVED_DISCLOSURE + "\n      " + current_relationships(names))

def headline_figures(tabs, researched):
    figs = {"researchedMakers": researched,
            # makers this page lists, counted once across its tabs
            "listedMakers": len({m["m"] for t in tabs for m in t["cfg"]["makers"]})}
    for t in tabs: figs["tab:" + t["T"]["key"]] = t["cfg"]["figures"]["products"]
    return figs

def section(P, tabs, researched):
    figs = headline_figures(tabs, researched)
    head = "\n".join(f'      <div><span class="mx-fig">{figs[k]}</span><span class="mx-fig-l">{html.escape(lab)}</span></div>'
                     for k, lab in P["headline"])
    first = tabs[0]["T"]
    btn = []
    for i, t in enumerate(tabs):
        extra = "" if i == 0 else ' tabindex="-1"'
        btn.append(f'        <button type="button" class="mx-tab" role="tab" id="mx-t-{t["T"]["id"]}" '
                   f'aria-selected="{"true" if i == 0 else "false"}" aria-controls="mx-pane" data-k="{t["T"]["key"]}"'
                   f'{extra}>{html.escape(t["T"]["label"])} <span class="mx-n">{t["cfg"]["figures"]["products"]}</span></button>')
    btns = "\n".join(btn)
    config = {"initial": 6, "tabs": [t["cfg"] for t in tabs]}
    cont = P.get("continuation")
    if cont:
        # CONTINUATION: the headline figures travel in the configuration (read by
        # build-supplier-gallery.py, never by maker-explorer.js) and are shown once,
        # in the unified section's header.
        config["headline"] = [[figs[k], lab] for k, lab in P["headline"]]
    pages = " Product pages open within PlotNua." if any(t["cfg"]["productLink"] for t in tabs) else ""
    if any(len(p) > 5 and p[5].get("href") for t in tabs for m in t["cfg"]["makers"] for p in m["p"]):
        pages += (" Listings come from each maker&rsquo;s own published product pages;"
                  " &ldquo;See it on&rdquo; opens that page in a new tab.")
    credits = image_credits(tabs)
    noscript = ('        <noscript><p class="mx-line">The full A&ndash;Z index of makers is below.</p></noscript>'
                if P.get("azIndex") else
                '        <noscript><p class="mx-line">The maker list needs JavaScript. You can still\n'
                f'          <a href="search.html">{P["noscript"]}</a>.</p></noscript>')
    az = az_index(tabs) if P.get("azIndex") else ""
    payload = json.dumps(config, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    commercial = commercial_line(tabs)
    if cont:
        opening = (f'  <section class="article-section reveal" id="explore-makers" data-pn-maker-explorer data-mx-continuation aria-labelledby="mx-cont-h">\n'
                   f'    <h3 class="mx-cont-h" id="mx-cont-h">{html.escape(cont["heading"])}</h3>\n')
        if cont.get("availability_note"):
            opening += f'    <p class="mx-foot">{html.escape(cont["availability_note"])}</p>\n'
    else:
        opening = (f'  <section class="article-section reveal" id="explore-makers" data-pn-maker-explorer>\n'
                   f'    <div class="kicker">{html.escape(P["kicker"])}</div>\n'
                   f'    <h2>{html.escape(P["heading"])}</h2>\n'
                   f'    <p>{P["intro"]}</p>\n\n'
                   f'    <div class="mx-figs">\n{head}\n    </div>\n')
    return f'''  <!-- 6c · {MARK} · Founder decisions 13 Oct 2026. Shared component
       (maker-explorer.js / maker-explorer.css) configured for this page by
       atlas-tools/build-maker-explorer.py from published eligibility files;
       do not hand-edit. -->
{opening}
    <div class="mx" id="mx">
      <div class="mx-tabs" role="tablist" aria-label="Product type">
{btns}
      </div>
      <div class="mx-pane" id="mx-pane" role="tabpanel" aria-labelledby="mx-t-{first["id"]}">
        <p class="mx-line" id="mx-line"></p>
        <ul class="mx-legend" id="mx-legend"></ul>
        <div class="mx-top" id="mx-top" hidden><button type="button" class="mx-btn" id="mx-less-top">Show fewer makers</button></div>
        <div class="mx-tools" id="mx-tools" hidden>
          <input class="mx-find" id="mx-find" type="search" placeholder="Find a maker" aria-label="Find a maker" autocomplete="off">
          <div class="mx-chips" id="mx-chips" role="group" aria-label="Irish availability">
            <button type="button" class="mx-chip" data-f="all" aria-pressed="true">All</button>
            <button type="button" class="mx-chip" data-f="c" aria-pressed="false">Confirmed</button>
            <button type="button" class="mx-chip" data-f="u" aria-pressed="false">Not yet confirmed</button>
          </div>
        </div>
        <p class="mx-order" id="mx-order"></p>
        <ul class="mx-grid" id="mx-grid"></ul>
        <div class="mx-more"><button type="button" class="mx-btn" id="mx-all"></button><span class="mx-order" id="mx-shown"></span></div>
{noscript}
      </div>
    </div>


    <p class="mx-foot">Only products PlotNua&rsquo;s research currently makes public are listed;
      products still being checked are not shown. {commercial}{pages}</p>
{credits}{az}
    <script type="application/json" class="pn-mx-config" id="mx-data">{payload}</script>
    {JS_TAG}
  </section>

'''

_GARDEN = None


def garden_index():
    global _GARDEN
    if _GARDEN is None:
        U = json.loads((ROOT / SOURCES["garden-room-universe-v1"]["file"]).read_text(encoding="utf-8"))
        _GARDEN = {r["id"]: r for r in U["products"]}
    return _GARDEN


def image_credits(tabs):
    """One static credit line per maker whose authorised images the
    directory can show: the credit and the link back are grant conditions,
    so they are on the page itself, not only inside a drawer."""
    seen = {}
    for t in tabs:
        for m in t["cfg"]["makers"]:
            for p in m["p"]:
                for im in (p[5].get("img") or []) if len(p) > 5 else []:
                    # One entry per required credit; a named photographer is
                    # credited on the image itself, not repeated here.
                    key = im["credit"].split(" · Photo: ")[0]
                    seen[key] = im.get("creditHref") or seen.get(key)
    if not seen:
        return ""
    parts = []
    for credit, href in sorted(seen.items(), key=lambda kv: kv[0].lower()):
        parts.append('<a href="%s" target="_blank" rel="noopener noreferrer">%s</a>' % (href, html.escape(credit))
                     if href else html.escape(credit))
    return ('    <p class="mx-foot mx-credit">Product images: %s, shown as supplied by each maker. '
            'Images labelled &ldquo;Visualisation&rdquo; are computer-generated, not photographs.</p>\n'
            % ", ".join(parts))


def sha(p): return hashlib.sha256((ROOT / p).read_bytes()).hexdigest()

# ── build one page ───────────────────────────────────────────────────────────
def build(fname, P, src):
    # G11a the shared implementation is exactly the pinned one
    for f, want in PINS.items():
        if not (ROOT / f).exists(): die("G11 shared file missing: " + f)
        if sha(f) != want: die("G11 %s differs from its pinned sha256; re-pin deliberately" % f)
    head_css = src.split("</head>")[0]
    for tok in HOST_TOKENS:
        if tok + ":" not in head_css: die("G11 host page does not define token " + tok)

    # strip what a previous build left: v1 inline CSS, or the v2 link
    if V1_CSS_MARK in src:
        a = src.find("/* ==== " + V1_CSS_MARK + " · generated by")
        b = src.find("/* ==== " + V1_CSS_MARK + " · END ==== */")
        if a < 0 or b < 0 or src[a - 1] != "\n": die("existing v1 CSS block shape unexpected")
        src = src[:a - 1] + src[b + len("/* ==== " + V1_CSS_MARK + " · END ==== */\n"):]
    if src.count(CSS_LINK) == 1:
        src = src.replace(P["css_anchor"] + "\n" + CSS_LINK, P["css_anchor"], 1)
        if CSS_LINK in src: die("existing stylesheet link not where the builder puts it")
    existing = MARK in src
    start = src.find("  <!-- 6c · " + MARK) if existing else src.find(P["first_build_anchor"])
    end = src.find(P["block_end"])
    # A page whose first build REPLACES a placeholder section (Living in the
    # Garden) has one section between the anchors; a page whose first build
    # INSERTS (insert_first_build) has none. Every later build has exactly one.
    want = 0 if (P.get("insert_first_build") and not existing) else 1
    if start < 0 or end < 0 or end < start: die("explorer block anchors not found")
    if src[start:end].count("<section") != want: die("block shape unexpected")

    tabs, researched, held_ids = load(P)
    ip = info_pages()
    new_block = section(P, tabs, researched)
    out = src[:start] + new_block + src[end:]
    if out.count(P["css_anchor"]) != 1: die("CSS anchor not found exactly once")
    out = out.replace(P["css_anchor"], P["css_anchor"] + "\n" + CSS_LINK, 1)

    blk = new_block
    visible = re.sub(r"<script.*?</script>", " ", blk, flags=re.S)
    visible = re.sub(r"<!--.*?-->", " ", visible, flags=re.S)
    vtext = html.unescape(re.sub(r"<[^>]+>", " ", visible)).lower()
    js = (ROOT / SHARED_JS).read_text(encoding="utf-8")
    cfgs = [t["cfg"] for t in tabs]

    # G1 counts agree with each source's own header
    for t in tabs:
        F, H = t["cfg"]["figures"], t["header"]
        for k, v in H.items():
            if F[k] != v: die("G1 %s %s=%d disagrees with the universe header %d" % (t["T"]["key"], k, F[k], v))
        if sum(len(m["p"]) for m in t["cfg"]["makers"]) != F["products"]: die("G1 products not all listed")
        if P.get("continuation"):
            # the tab carries its own count; the headline travels in the configuration
            if f'<span class="mx-n">{F["products"]}</span>' not in blk: die("G1 tab count missing")
        elif f'<span class="mx-fig">{F["products"]}</span>' not in blk: die("G1 headline figure missing")
    if P.get("continuation"):
        # CONTINUATION (31 Oct 2026): the headline is re-derived here, independently of
        # section(), from each tab's own universe header and the listed makers.
        cfg_head = json.loads(re.search(r'id="mx-data">(.*?)</script>', blk, re.S).group(1).replace("<\\/", "</")).get("headline")
        want = []
        for k, lab in P["headline"]:
            if k.startswith("tab:"):
                want.append([next(t["header"]["products"] for t in tabs if t["T"]["key"] == k[4:]), lab])
            elif k == "researchedMakers": want.append([researched, lab])
            elif k == "listedMakers": want.append([len({m["m"] for c in cfgs for m in c["makers"]}), lab])
            else: die("G1 unknown headline figure " + k)
        if cfg_head != want: die("G1 the configuration headline disagrees with the universe headers")
        if 'class="mx-figs"' in blk or "<h2" in blk or 'class="kicker"' in blk:
            die("G1 a continuation repeats the section heading or figures")
    elif any(k == "researchedMakers" for k, _ in P["headline"]) and \
            f'<span class="mx-fig">{researched}</span>' not in blk:
        die("G1 makers researched missing")
    # G2 no held or excluded product; each tab lists exactly its eligible set
    for hid in held_ids:
        if hid in out: die("G2 a held product id appears on the page: " + hid)
    for t in tabs:
        listed = {p[0] for m in t["cfg"]["makers"] for p in m["p"]}
        if listed != t["eligible_ids"]: die("G2 %s does not list exactly its eligible set" % t["T"]["key"])
    # G10 no research note in a displayed name
    for c in cfgs:
        for m in c["makers"]:
            if ANNOTATION_RE.search(m["m"]): die("G10 maker name carries a note: " + m["m"])
            for p in m["p"]:
                if ANNOTATION_RE.search(p[1]): die("G10 product name carries a research note: " + p[1])
    # G3 no external link; product links only where the source has a product page.
    # NARROWED 14 Oct 2026, not relaxed: the static block may carry an external
    # link only as an image credit's link back, and only to the domain of a
    # maker whose images the directory actually shows. Per-product links live
    # in the configuration and are re-proved below against the rights record.
    credit_hrefs = {im["creditHref"] for c in cfgs for m in c["makers"] for p in m["p"]
                    if len(p) > 5 for im in (p[5].get("img") or []) if im.get("creditHref")}
    for h in re.findall(r'href="([^"]+)"', blk):
        if P.get("azIndex") and re.fullmatch(r"#p-rec[A-Za-z0-9]{14}", h):
            continue    # the A-Z index's fragment links, proved by G12 below
        if re.match(r"[a-z]+:", h) or h.startswith("//"):
            if h not in credit_hrefs: die("G3 external link: " + h)
            continue
        if not (ROOT / h.split("?")[0]).exists(): die("G3 link target missing: " + h)
    for t in tabs:
        c, tsrc = t["cfg"], t["T"]["source"]
        for m in c["makers"]:
            # LEAD IMAGE (16 Oct 2026): exactly one of this maker's own listed
            # product images, never an image of its own.
            if m.get("l"):
                own = [im for p in m["p"] if len(p) > 5 for im in (p[5].get("img") or [])]
                if m["l"] not in own: die("G3 a maker tile image is not one of that maker's product images: " + m["m"])
            for p in m["p"]:
                if len(p) <= 5:
                    continue
                X = p[5]
                if set(X) - {"href", "site", "img", "notes", "tnotes", "fu"}: die("G3 unexpected navigation field on " + p[0])
                # STAGE 3D-D2: "fu" is a shown figure's R-MATCH last current day, nothing else.
                if "fu" in X and (not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(X["fu"])) or len(p) < 5
                                  or not p[4] or p[4] == PRICE_UNVERIFIED):
                    die("G3 %s carries a price expiry without a current figure" % p[0])
                if X.get("notes") is not None and X["notes"] != notes_register()[1].get(p[0]):
                    die("G15 product notes that are not the register's: " + p[0])
                if X.get("tnotes") is not None and (X["tnotes"] != time_limited_notes().get(p[0])
                                                    or not X.get("fu") or X["fu"] > NOTE_UNTIL.get(p[0], "")):
                    die("G15 time-limited notes that are not the register's current ones, or without their last day: " + p[0])
                if p[0] in NOTE_EXPIRED and len(p) > 4 and p[4] and p[4] != PRICE_UNVERIFIED:
                    die("G15 %s shows a figure after its time-limited price ended" % p[0])
                for im in X.get("img") or []:
                    if set(im) - {"src", "alt", "kind", "w", "h", "credit", "creditHref", "label"}:
                        die("G15 unexpected image field on " + p[0])
                    if im.get("label") is not None and im["kind"].lower() not in im["label"].lower():
                        die("G15 an image label that does not name its kind: " + p[0])
                if tsrc == "garden-room-universe-v1":
                    # Re-derived from the universe's governed blocks and the
                    # manifest, independently of universe_nav().
                    if X.get("href"): die("G3 a garden-room product carries an external link: " + p[0])
                    U = garden_index().get(p[0])
                    if U is None: die("G3 an imaged garden-room product is not in the universe: " + p[0])
                    blocks = {b["url"]: b for b in universe_images(U)}
                    for im in X.get("img") or []:
                        b = blocks.get(im["src"])
                        if not b: die("G3 an image the universe does not carry for this product: " + im["src"][:80])
                        G = grants().get((b.get("supplier") or "").lower())
                        if not G: die("G3 an image whose supplier holds no live grant: " + im["src"][:80])
                        if not im["src"].startswith(b.get("permittedPrefix") or "\0") or not in_scope(G, im["src"]):
                            die("G3 an image outside its grant's scope: " + im["src"][:80])
                        # The grant's required credit leads; apply_authorised_imagery.py may
                        # append a named photographer after it, never instead of it.
                        # A scoped file clearance on the grant may name its own credit
                        # for the exact files it lists (Powersheds, 2 Dec 2026), and
                        # then that credit is the one required, re-read from the manifest.
                        SC = [v.get("photo_credit") for v in G.values() if isinstance(v, dict)
                              and v.get("photo_credit") and isinstance(v.get("files"), list)
                              and any(isinstance(f, dict) and f.get("url") == im["src"] for f in v["files"])]
                        need_ok = (im["credit"] == SC[0]) if SC else im["credit"].startswith(G.get("required_credit") or "\0")
                        if im["credit"] != b.get("credit") or not need_ok:
                            die("G3 an image without the required credit: " + im["src"][:80])
                        if im.get("creditHref") != (b.get("linkBack") or None) and not (
                                im.get("creditHref") is None and not b.get("linkBack")):
                            die("G3 an image credit link that is not the grant's link back")
                        if im["kind"] != image_kind(im["alt"]) or im["alt"] != b["alt"]:
                            die("G3 an image label or alt text differs from the governed record")
                    continue
                # Re-derived from the rights record, independently of product_nav().
                R = rights_row(m["m"]) or {}
                perm = R.get("permission") or {}
                dom = (R.get("permitted_domain") or "").lower()
                if X.get("img") and (R.get("public_visibility") != "PUBLISHABLE"
                                     or perm.get("state") != "GRANTED"):
                    die("G3 images for a maker whose rights record is not PUBLISHABLE: " + m["m"])
                # Re-derived from the link evidence, independently of product_nav().
                if X.get("href"):
                    E = links_doc()["links"].get(p[0]) or {}
                    doms = (links_doc()["makerDomains"].get(m["m"]) or {}).get("domains") or []
                    if E.get("state") != "VERIFIED" or E.get("url") != X["href"] or E.get("organisation") != m["m"]:
                        die("G3 a product link not VERIFIED for this product and maker: " + p[0])
                    if _host(X["href"]) not in doms:
                        die("G3 a product link off the maker's own domain: " + X["href"])
                if X.get("img"):
                    allowed = {a["url"] for a in R.get("approved_assets") or []}
                    for im in X["img"]:
                        if im["src"] not in allowed: die("G3 an image not in the maker's approved assets: " + im["src"][:80])
                        if im["credit"] != R.get("required_credit"): die("G3 an image without the required credit")
                        if im["kind"] == "Visualisation" and not im["alt"].startswith("Visualisation"):
                            die("G3 a visualisation not labelled as one")
                if X.get("href"):
                    host = _host(X["href"])
                    if not host or not X["href"].startswith("https://") or host.replace("www.", "", 1) != X.get("site"):
                        die("G3 product link label does not match its destination: " + X["href"])
                    if not re.fullmatch(r"https://[A-Za-z0-9.-]+/[A-Za-z0-9._~/%+-]*", X["href"]):
                        die("G3 product link carries a query, fragment or unexpected character: " + X["href"])
    if "http" in js or "window.open" in js or "your-plot.html" in js:
        die("G3 the shared script may compose links only from configuration")
    if "http" in js or "window.open" in js or "your-plot.html" in js:
        die("G3 the shared script may compose links only from configuration")
    for t in tabs:
        c, S = t["cfg"], SOURCES[t["T"]["source"]]
        if c["productLink"] != S["productPage"]: die("G3 %s product link is not its source's product page" % c["key"])
        if c["productLink"] and c["productLink"] != "your-plot.html?product={id}":
            die("G3 product link must be the governed deep link")
        if c.get("route"):
            if c["route"]["href"] not in ALLOWED_ROUTES: die("G3 route not an allowed PlotNua journey")
            if not (ROOT / re.split(r"[?#]", c["route"]["href"])[0]).exists(): die("G3 route target missing")
    # G4 no storage, fetch, analytics or URL state in the shared script
    for bad in ("localStorage", "sessionStorage", "indexedDB", "fetch(", "XMLHttpRequest",
                "gtag", "dataLayer", "history.", "document.cookie", "sendBeacon",
                "location.href", "location.assign", "location.replace", "location.search",
                "location.reload", "pushState", "replaceState"):
        if bad in js: die("G4 forbidden in the shared script: " + bad)
    # NARROWED 14 Oct 2026: the one URL READ permitted is the fragment, exactly
    # once, and it is never written.
    if js.count("location.") != 1 or js.count("window.location.hash || ''") != 1:
        die("G4 the script may read window.location.hash once and touch no other URL state")
    if re.search(r"location\.hash\s*=[^=]", js): die("G4 the script writes the URL fragment")
    if "/^#p-(rec[A-Za-z0-9]{14})$/" not in js: die("G4 the fragment is not matched against the product-id pattern")
    # G5 A-Z directory; the only order at rest is a shuffle
    for c in cfgs:
        names = [m["m"].lower() for m in c["makers"]]
        if names != sorted(names): die("G5 directory is not A to Z")
    if "Math.random" not in js or ".sort(" in js: die("G5 initial order must be a shuffle, never a sort")
    # G6 no endorsement vocabulary: page text, configuration strings, script strings
    cfg_text = " ".join([" ".join(c["nouns"]) + " " + " ".join((c.get("route") or {}).values()) + " " +
                         c.get("availabilityNote", "") + " " +
                         " ".join(p[4] for m in c["makers"] for p in m["p"] if len(p) > 4) for c in cfgs])
    cfg_text += " " + " ".join(" ".join(str(v) for v in m["o"].values()) for c in cfgs for m in c["makers"] if m.get("o"))
    cfg_text += " " + " ".join(m["cn"] for c in cfgs for m in c["makers"] if m.get("cn"))
    cfg_text += " " + " ".join(n for c in cfgs for m in c["makers"] for p in m["p"]
                               if len(p) > 5 for n in (p[5].get("notes") or []) + (p[5].get("tnotes") or []))
    # G15: every register note is shown exactly where it belongs, and nowhere else.
    MN, PN = notes_register()
    shown_p = {p[0]: (p[5].get("notes") if len(p) > 5 else None) for c in cfgs for m in c["makers"] for p in m["p"]}
    for pid, lst in PN.items():
        if pid in shown_p and shown_p[pid] != lst: die("G15 %s does not show its register notes" % pid)
    shown_t = {p[0]: (p[5].get("tnotes") if len(p) > 5 else None) for c in cfgs for m in c["makers"] for p in m["p"]
               if len(p) > 4 and p[4] and p[4] != PRICE_UNVERIFIED}
    for pid, lst in time_limited_notes().items():
        if pid in shown_t and shown_t[pid] != lst: die("G15 %s does not show its time-limited notes" % pid)
    if time_limited_notes() and "X.tnotes" not in js: die("G15 the script does not render time-limited notes")
    for c in cfgs:
        for m in c["makers"]:
            if m["m"] in MN and m.get("cn") != MN[m["m"]]: die("G15 %s does not show its provenance line" % m["m"])
    if (MN or PN) and ("X.notes" not in js or "im.label" not in js):
        die("G15 the script does not render notes or image labels")
    # G14 supplier-published currency: a non-euro figure only for a record the
    # founder's currency register lists, in exactly its published currency,
    # never converted; the maker that shows one carries the register's note,
    # and no other maker carries a note.
    CORR, NOTES = currency_register()
    GOV_CUR = {pid: (r.get("currency") or "").upper() for pid, r in garden_index().items()}
    WITHHELD = {pid for pid, r in garden_index().items()
                if ((r.get("priceEvidence") or {}).get("presentationHold") or {}).get("figure") == "withheld"}
    for c in cfgs:
        for m in c["makers"]:
            shown = [p for p in m["p"] if len(p) > 4 and p[4]]
            for p in shown:
                # 10 Dec 2026: the stock suffix (garden_stock_line) is not part of the price wording.
                pl = p[4][:-len(OOS_SUFFIX)] if p[4].endswith(OOS_SUFFIX) else p[4]
                if pl in (PRICE_UNAVAILABLE, PRICE_ENQUIRY):
                    continue   # garden-room labels with no figure (DISC-008 pricing correction)
                if pl == PRICE_UNVERIFIED:
                    # Stage 3D-D2: an ineligible price shows no figure at all.
                    if re.search(r"[\d€£$]", pl) or (len(p) > 5 and p[5].get("fu")):
                        die("G14 an unverified price shows a figure or an expiry: %s" % p[0])
                    continue
                if p[0] in WITHHELD:
                    if re.search(r"[\d€£$]", pl): die("G14 a withheld figure is shown: %s" % p[0])
                    continue   # Stage 3C: a withheld figure (price-presentation hold) shows no figure at all
                cur = "GBP" if "£" in pl else "EUR" if "€" in pl else "USD" if "$" in pl else None
                if cur is None: die("G14 a price with no recognised currency: %s" % p[0])
                # the record's own governed currency (garden rooms), else the register's, else EUR
                want = CORR[p[0]]["publishedCurrency"] if p[0] in CORR else GOV_CUR.get(p[0], "EUR")
                if cur != "EUR" and p[0] not in CORR and not pl.endswith(REGION_NOTE.get(cur, "\0")):
                    die("G14 %s shows a %s figure without its region note" % (p[0], cur))
                if cur != want: die("G14 %s is shown in %s, its published currency is %s" % (p[0], cur, want))
                if p[0] in CORR and "{:,.0f}".format(CORR[p[0]]["amount"]) not in p[4]:
                    die("G14 %s does not show the evidenced amount" % p[0])
            has = any(p[0] in CORR for p in shown)
            if has and m.get("cn") != NOTES.get(m["m"]): die("G14 %s lacks the register's currency note" % m["m"])
            if not has and m.get("cn") and m.get("cn") != notes_register()[0].get(m["m"]):
                die("G14 %s carries a currency note but shows no register-listed price" % m["m"])
    if CORR and "m.cn" not in js: die("G14 the script does not render the currency note")
    texts = (vtext + " " + cfg_text + " " + " ".join(re.findall(r"'([^']*)'", js))).lower()
    for w in BANNED:
        if w in texts: die("G6 banned word: " + w.strip())
    # G13 referral offers: governed source, own drawer only, disclosed, verified link
    OFF = offers()
    for c in cfgs:
        for m in c["makers"]:
            if m.get("o") and m["o"] != OFF.get(m["m"]): die("G13 an offer not from the governed offers file: " + m["m"])
            if not m.get("o") and m["m"] in OFF: die("G13 a governed offer missing from its maker: " + m["m"])
    def fn(name):
        return js.split("function " + name + "(", 1)[1].split("\n    function ", 1)[0] if ("function " + name + "(") in js else ""
    dfn, ofn = fn("drawer"), fn("offer")
    if js.count("m.o") != ofn.count("m.o"): die("G13 the script may read an offer only in offer()")
    if js.count("mx-offer") != ofn.count("mx-offer"): die("G13 offer markup outside offer()")
    if js.count("offer(m)") != 2 or dfn.count("offer(m)") != 1:
        die("G13 offer() must be called exactly once, from the maker's drawer")
    cfn = fn("copyCode")
    if "clipboard" in js.replace(cfn, "") or "execCommand" in js.replace(cfn, ""):
        die("G13 clipboard access outside copyCode()")
    if "readText" in js or "clipboard.read" in js: die("G13 the script may write the clipboard, never read it")
    if offer_makers(tabs):
        flat = re.sub(r"\s+", " ", blk)
        if APPROVED_DISCLOSURE not in flat or current_relationships(offer_makers(tabs)) not in flat or NO_ARRANGEMENT in blk \
           or "no commercial arrangement with any other maker" in flat:
            die("G13 a page listing a maker with an offer must disclose it in the footer")
        if "PlotNua earns a commission on qualifying purchases. This does not affect recommendations." not in js:
            die("G13 the drawer must carry the commission disclosure")
    elif NO_ARRANGEMENT not in blk:
        die("G13 the no-arrangement wording changed on a page with no offers")
    if P.get("azIndex") and any(o["code"] in az_index(tabs) for o in OFF.values()):
        die("G13 an offer code reached the A-Z index")
    # G7 no special supplier placement; TRIQ stays published and in Search
    if "mx-info" in blk or "Manufacturer information" in blk: die("G7 a manufacturer box is back")
    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    for f in ip:
        if f in blk: die("G7 supplier information page linked from the explorer: " + f)
        if not (ROOT / f).exists(): die("G7 supplier information page missing: " + f)
        if "https://plotnua.ie/" + f not in sitemap: die("G7 supplier information page left the sitemap: " + f)
    if "triq-cube.html" not in ip: die("G7 TRIQ QUBE (triq-cube.html) must stay in Search (SUPPLIER_INFO_PAGES)")
    # G8 no area figure in the page's own prose (Cluster 1 L1)
    if re.search(r"\d\s*(m²|m&sup2;|square metres)", visible): die("G8 an area figure would reach the page")
    # G12 (SEO-C2.1) the A-Z index is exactly the configuration, A to Z, and on the page
    if P.get("azIndex"):
        az = az_index(tabs)
        if blk.count(az) != 1 or blk.count('id="maker-index"') != 1: die("G12 the A-Z index is missing or repeated")
        for t in tabs:
            c = t["cfg"]
            lab = html.escape(c["nouns"][0].capitalize())
            seg = az.split(f'aria-label="{lab} makers, A to Z">', 1)[1].split("</ul>", 1)[0]
            names = [html.unescape(x) for x in re.findall(r'<a href="#p-rec[A-Za-z0-9]{14}">([^<]*)</a>', seg)]
            if names != [m["m"] for m in c["makers"]]: die("G12 %s index is not exactly the directory's makers" % c["key"])
            if [n.lower() for n in names] != sorted(n.lower() for n in names): die("G12 index is not A to Z")
            ids = re.findall(r'href="#p-(rec[A-Za-z0-9]{14})"', seg)
            listed = {p[0] for m in c["makers"] for p in m["p"]}
            if any(i not in listed for i in ids): die("G12 an index link names a product this tab does not list")
            if ids != [m["p"][0][0] for m in c["makers"]]: die("G12 an index link does not open its own maker")
            nums = [int(x) for x in re.findall(r'</a> <span>(\d+) ', seg)]
            if nums != [len(m["p"]) for m in c["makers"]]: die("G12 an index count differs from the directory")
        if re.search(r"<img|https?://|price|€|&euro;", az, re.I): die("G12 the index carries an image, link out or price")
        # G12b (SEO-GR4): the only other links in the index are approved profile pages, one per maker
        # line that has one, never a line without one, and each to a published page about that maker.
        pf = re.findall(r'<li><a href="#p-rec[A-Za-z0-9]{14}">([^<]*)</a> <span>[^<]*</span>(?: <a class="mx-az-pf" href="([^"]+)">([^<]*)</a>)?</li>', az)
        if len(pf) != sum(len(t["cfg"]["makers"]) for t in tabs): die("G12b an index line has an unexpected shape")
        for name, href, text in pf:
            name = html.unescape(name)
            want = PROFILE_PAGES.get(name)
            if (href or None) != (want[0] if want else None) or (want and html.unescape(text) != want[1]):
                die("G12b the profile link for %s is not the approved one" % name)
            if want: profile_ok(name)
        if len(re.findall(r'href="', az)) != len(pf) + sum(1 for x in pf if x[1]):
            die("G12b the index carries a link that is neither a maker nor its approved profile")
        if mode_check() and page_text(fname).count(az) != 1:
            die("G12 the page on disk does not carry the generated A-Z index (run --apply)")
    elif 'id="maker-index"' in blk:
        die("G12 an A-Z index on a page that has not opted in")
    # G13b (22 Oct 2026, coordinated release): the page on disk carries exactly the directory this build
    # generates -- so a page built with PN_PREVIEW_OFFERS=1 (a PREVIEW offer, its code and its footer
    # wording) can never be committed and published by a normal build or check.
    if mode_check() and not (OFFER_PREVIEW) and page_text(fname).count(new_block) != 1:
        die("G13 the page on disk does not carry the generated directory (offers and commercial wording); run --apply without PN_PREVIEW_OFFERS")
    # G9 nothing outside the block and the stylesheet link changes; placement
    rest_before = src[:start] + src[end:]
    rest_after = out.replace(new_block, "", 1).replace(P["css_anchor"] + "\n" + CSS_LINK, P["css_anchor"], 1)
    if rest_before != rest_after: die("G9 something outside the block and stylesheet link changed")
    for keep in P["keep_links"]:
        if rest_before.count(keep) < 1 or out.replace(new_block, "", 1).count(keep) != rest_before.count(keep):
            die("G9 Property Check link changed")
    if not (out.index(P["after"]) < out.index('id="explore-makers"') < out.index(P["before"])): die("G9 placement")
    if out.count('id="explore-makers"') != 1: die("G9 duplicate section id")
    # G11b exactly one stylesheet link and one script; the link sits in <head>
    if out.count(CSS_LINK) != 1 or out.count(JS_TAG) != 1: die("G11 shared assets must be included exactly once")
    if out.index(CSS_LINK) > out.index("</head>"): die("G11 stylesheet link must be in <head>")
    print(f"  {fname}: " + ", ".join(f'{c["key"]} {c["figures"]}' for c in cfgs) + f", researched makers {researched}")
    return out

def mode_check():
    return (sys.argv[1] if len(sys.argv) > 1 else "--check") == "--check"

def page_text(fname):
    return (ROOT / fname).read_text(encoding="utf-8")

def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "--check"
    for fname in RETIRED_PAGES:
        t = (ROOT / fname).read_text(encoding="utf-8")
        if "data-pn-maker-explorer" in t or 'id="mx-data"' in t or "maker-explorer.js" in t:
            die("%s is retired from the Maker Explorer but carries one" % fname)
    for fname, P in PAGES.items():
        page = ROOT / fname
        out = build(fname, P, page.read_text(encoding="utf-8"))
        if mode == "--apply":
            page.write_text(out, encoding="utf-8")
    # 21 Dec 2026: Living in the Garden's on-page gallery shows the same governed display names (its builder reads them
    # from here), so an override is in use while either lists its product.
    _lg = re.search(r'<script type="application/json" id="dg-data">(.*?)</script>', (ROOT / "discovery-living-in-the-garden.html").read_text(encoding="utf-8"), re.S)
    if _lg:
        _d = json.loads(_lg.group(1).replace("<\\/", "</"))
        for _p in _d["products"] + _d["homes"]["products"]:
            if _p["id"] in DISPLAY_NAME_BY_ID:
                if _p["name"] != DISPLAY_NAME_BY_ID[_p["id"]]["display"]: die("Living in the Garden gallery: %s is not shown by its governed display name" % _p["id"])
                SEEN_OVERRIDES.add(_p["id"])
    if not set(DISPLAY_NAME_BY_ID) <= SEEN_OVERRIDES:
        die("display-name override for a product that is not publicly listed: %s"
            % sorted(set(DISPLAY_NAME_BY_ID) - SEEN_OVERRIDES))
    print(("APPLIED" if mode == "--apply" else "CHECK OK") + f" — G1-G14 pass for {len(PAGES)} page(s)")

if __name__ == "__main__":
    main()
