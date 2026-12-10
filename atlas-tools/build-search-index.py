#!/usr/bin/env python3
"""
BOUNDED BUILDER · search-index-v1.json
===============================================================================
Generates the PlotNua search index from the ALREADY-PUBLISHED governed corpus,
under the frozen contract in governance/SEARCH-V1-CONTRACT.md.

ONE DIRECTION ONLY. This builder READS the universe and the sitemap and WRITES
one file. It never writes to the universe, the detail artefacts, the rights
files, any page, or Airtable. Search is downstream of Atlas by construction.

THE GATE IS AN ALLOWLIST. A route enters the index only if its URL is present
in sitemap.xml. Not "if not noindex": under a denylist a supplier preview added
next month would silently inherit indexability. There are 106 private previews
on disk and robots.txt is Allow:/ with no Disallow, so their privacy rests
entirely on per-page meta tags. A generated index is a NEW crawlable artefact,
and a preview URL inside it would be discoverable from the index file itself.

    python3 build-search-index.py            build
    python3 build-search-index.py --check    guards only, write nothing
"""

import gzip
import hashlib
import json
import unicodedata
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "search-index-v1.json"
UNIVERSE = ROOT / "garden-room-recommendation-universe-v1.json"
SITEMAP = ROOT / "sitemap.xml"
TOPICMAP = ROOT / "atlas-tools" / "search-topic-map.json"

CHECK = "--check" in sys.argv
# G10 PERFORMANCE BUDGET (Amendment A4, founder approval 10 Nov 2026). Three guards on what a
# visitor's phone actually pays, replacing the single 180 KB raw-size guard. NONE of them is a
# corpus ceiling: no eligible record may be omitted, truncated or suppressed to fit any of them.
#   G10a  the compressed index (gzip level 9, mtime 0: deterministic) <= 40 KB  (the download)
#   G10b  the uncompressed index                                       <= 256 KB (parse and memory)
#   G10c  searchable records                                           <= 1,100  (per-keystroke scan time)
GZIP_GUARD = 40 * 1024
RAW_GUARD = 256 * 1024
RECORD_GUARD = 1100
# Early warnings (A4): architecture review (Option C, a sharded index) is due when any is reached.
# They print and never fail the build. The third trigger, 95th-percentile query latency above
# 100 ms at 6x CPU throttling, is measured by atlas-tools/bench-search-mobile.py.
WARN_RECORDS = 1000
WARN_GZIP = 36 * 1024

# The universe this contract was frozen against.
# RE-FROZEN deliberately, never silently. Since 14 Oct 2026 a supplier update
# moves this pin only through atlas-tools/publish-targeted-update.py, after
# its boundary check has proved every record outside the update byte-
# identical; each such re-freeze is logged in governance/SEARCH-V1-CONTRACT.md
# (TARGETED-UPDATE RE-FREEZES) with the update's report.
BASE_UNIVERSE_SHA = "75cbf5d9031de6e11b7749a409c456233bc5e3f06f248bc05be021cbe048d393"

ALLOWED_FIELDS = {
    "possibility": {"id", "type", "title", "standfirst", "topics", "route"},
    # NO per-record "route". THE SIZE GUARD FORCED THIS, and it was right to.
    # With a route string on all 573 products the index reached 180.9 KB and
    # G10 refused the build. The contract says 180 KB is NOT a corpus ceiling
    # and no eligible record may be dropped to fit — so nothing was dropped.
    # Instead the REDUNDANCY went: the route is fully derivable from the id, so
    # the template is stored ONCE in the envelope (routes.product) and the
    # runtime composes it. 28.5 KB of duplicated strings removed, zero data
    # lost — every record, price, tier and caveat is still here.
    "product": {"id", "type", "name", "organisation", "productType", "price",
                "priceBasis", "tier", "caveats",
                # STAGE 3D-D2 (founder approval 7 Nov 2026): "fu" is the R-MATCH
                # priceFreshUntil of a shown figure; "ps": "nv" marks a product whose
                # Atlas price is not currently verified. Short keys: G10.
                "fu", "ps",
                # 14 Oct 2026: a product with NO PlotNua product page (the
                # wellness corpus) routes to the Garden Retreat maker explorer
                # that lists it, and R1 proves that page lists that exact id.
                # 4 Nov 2026 (SEARCH-V1 amendment A1, founder authorisation):
                # that route is no longer a per-record string. It is the second
                # envelope template, routes.wellness, named by the short key
                # "rt": "wellness"; the runtime composes it exactly as it did the
                # stored string. No product carries a per-record "route" any more.
                "rt",
                # 10 Nov 2026 (AMENDMENT A5, starting prices): "pf": 1 marks a shown
                # price that the source records explicitly as a starting price (Atlas
                # Price Type "Starting From"); search.js then reads it "From €X".
                # Never inferred: a range floor or any other price type has no "pf".
                "pf"},
    # NO "route": a supplier expands inside Search (D-7) and cannot navigate.
    # Likewise no "productIds": a supplier's products are exactly the product
    # records whose organisation matches its name, which the runtime already
    # has in memory. 14.0 KB of duplication removed, same expansion behaviour.
    "supplier": {"id", "type", "name", "productCount", "priceRange",
                 "tiersPresent", "caveats", "fu"},
    "journey": {"id", "type", "title", "possibilityId", "route"},
}

# Forbidden anywhere in the emitted index. 'image' covers imagery, imageUrl and
# assetRecord spellings in one pass; G8 asserts the absence rather than
# checking a credit, because Search V1 is text-only and therefore cannot leak
# unauthorised imagery at all.
FORBIDDEN_KEY_SUBSTRINGS = (
    "qualification", "priceevidence", "evidencesignal", "hardblocker",
    "organisationevidence", "feature", "imag", "asset", "score", "rank",
    "confidence", "recordid",
)

NOT_A_POSSIBILITY = {
    "about.html", "contact.html", "privacy.html", "terms.html",
    "cookie-policy.html", "discoveries.html", "search.html",
}

# DECLARED ROUTES — the only permitted exemption from the sitemap allowlist.
#
# GUARD G1 FIRED ON THE FIRST RUN and it was right: 'your-plot.html' is NOT in
# sitemap.xml. The sitemap says so in its own comment ("your-plot.html is NOT
# listed. LAUNCH-INT-002 listed it at low priority..."), because Results/My Plot
# is deliberately noindex and unlisted. An earlier audit note of mine claimed it
# WAS in the sitemap; that was a false positive from a loose substring test over
# the whole file, and the guard caught my error, not a product fault.
#
# But Results is a real, legitimate destination: it is linked from all 18 public
# pages today. So the exemption is declared here, with a reason, and it is made
# SELF-LIMITING by G1b: a declared route must be reachable from a sitemap page
# TODAY. No private preview is linked from anywhere, so no preview can ever
# qualify for this exemption, however it is spelled.
DECLARED_ROUTES = {
    "your-plot.html":
        "Results / My Plot. Deliberately noindex and unlisted, by the sitemap's "
        "own recorded decision, but linked from all 18 public pages. It is the "
        "supplier-grouped destination for product and supplier results; no "
        "product deep-link is invented, because addressable product URLs depend "
        "on the pending JC-2/JC-4 work.",
}

# Property Check journeys, keyed to the possibility they belong to. Journeys are
# noindex by design and are indexed as ROUTES ONWARD only, never as content.
JOURNEYS = {
    "disc025-borrowed-garden-check.html": "discovery-the-borrowed-garden.html",
    "disc026-power-station.html": "discovery-house-as-power-station.html",
    "disc022-hidden-cars-check.html": "discovery-hidden-cars.html",
    "disc029-hidden-bins-check.html": "discovery-hidden-bins.html",
    "disc014-driveway-income.html": "discovery-driveway-income.html",
    "disc005-home-exchange.html": "discovery-home-exchange.html",
    "disc027-neighbourhood-parcel-house.html": "discovery-neighbourhood-parcel-house.html",
    # DISC-024 consolidated into DISC-023 at the Discovery-page level (13 Oct 2026):
    # the check is unchanged and now routes onward to A Home for Art.
    "disc024-open-your-home-to-art.html": "discovery-a-home-for-art.html",
    "disc023-buy-original-irish-art.html": "discovery-a-home-for-art.html",
}


def die(msg):
    print("\nREFUSED: " + msg)
    sys.exit(1)


def sha(b):
    return hashlib.sha256(b if isinstance(b, bytes) else b.encode("utf-8")).hexdigest()


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", str(s or "").lower()).strip("-")


def norm_space(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def walk_keys(o, path=""):
    if isinstance(o, dict):
        for k, v in o.items():
            yield path + "/" + str(k)
            yield from walk_keys(v, path + "/" + str(k))
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from walk_keys(v, path + "/*")

# BOUNDED HTML-ENTITY DECODE.
#
# RELEASE-BLOCKING DEFECT, founder review: Search rendered "&mdash;" and
# "m&sup2;" as literal text. Diagnosed before fixing — the entities do NOT come
# from Atlas. Measured: ZERO of the 573 products carries an entity in any
# field. They come from page-derived strings only: journey <title>s like
# "Home Exchange &mdash; PlotNua" and the Living in the Garden <meta
# description>, which says "32 to 45 m&sup2;". Those are HTML source, where an
# entity is correct; it only became wrong when Search escaped it as text.
#
# FIXED AT BUILD TIME, NOT AT RUNTIME, and deliberately so. The runtime escapes
# everything it prints and renders no innerHTML from indexed strings; decoding
# there would have meant either unescaping indexed data into innerHTML (an
# injection route through a generated file) or a second escape/unescape pass.
# Decoding here means the index holds real characters and the runtime stays pure
# text. html.unescape() is NOT used: it decodes the full HTML5 table, which is a
# far wider surface than this corpus needs. This map is the entities actually
# present, plus numeric refs, and G14 refuses the build if any entity survives.
ENTITIES = {
    "&mdash;": "\u2014", "&ndash;": "\u2013", "&rsquo;": "\u2019",
    "&lsquo;": "\u2018", "&rdquo;": "\u201d", "&ldquo;": "\u201c",
    "&sup2;": "\u00b2", "&sup3;": "\u00b3", "&deg;": "\u00b0",
    "&euro;": "\u20ac", "&nbsp;": " ", "&hellip;": "\u2026",
    "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'",
}


def decode_entities(s):
    out = str(s or "")
    # &amp; last would double-decode "&amp;mdash;" into an em dash; named
    # entities first, then numeric, then &amp; — so "&amp;" becomes "&" and is
    # never re-read as the start of another entity.
    for k, v in ENTITIES.items():
        if k != "&amp;":
            out = out.replace(k, v)
    out = re.sub(r"&#(\d{1,6});", lambda m: chr(int(m.group(1))), out)
    out = re.sub(r"&#x([0-9a-fA-F]{1,5});", lambda m: chr(int(m.group(1), 16)), out)
    return out.replace("&amp;", "&")


def is_price(v):
    """A price is any real number, int OR FLOAT, but never a bool.

    DEFECT FOUND AND FIXED DURING THE BUILD. The first version tested
    isinstance(v, int), which silently dropped the price of 5 products that are
    priceSafeForMatching and carry a perfectly good float: Dominator Pressure
    Treated Office at 10394.99, three Classic/Thoresby Insulated Garden Rooms,
    and one more. 289 prices were emitted where 294 were eligible.

    That is precisely the silent corpus reduction the frozen contract forbids —
    and it would have been invisible, because the guard that checks "price only
    where safe" passes happily when a price is MISSING. The guard was not wrong;
    the extraction was. G7b below now asserts the converse: every price-safe
    product MUST carry its price."""
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _dublin_today():
    """STAGE 3D-D2 — the calendar day R-MATCH expiry is judged on: Europe/Dublin,
    the same day the generator and the browser use. PLOTNUA_PRICE_AS_OF (YYYY-MM-DD)
    overrides it for tests only."""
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
    """STAGE 3D-D2 — a garden-room record carries priceFreshUntil (R-MATCH, set
    centrally by the generator) and is current only through that day. A record with
    no such key belongs to a corpus R-MATCH does not govern (Additional Home,
    wellness), which keeps its own, unchanged, rule."""
    if "priceFreshUntil" not in r:
        return True
    fu = r.get("priceFreshUntil")
    return isinstance(fu, str) and PRICE_TODAY <= fu


STARTING_FROM = "Starting From"   # the Atlas Price Type value, verbatim (AMENDMENT A5)


def euro_price(r):
    """STAGE 3D-B1 (6 Nov 2026) — THE ONE PRICE RULE FOR SEARCH.

    search.js formats every price as euro and filters "under €N" against it, so a
    price may enter the index ONLY if it is price-safe AND recorded in EUR. Before
    this rule the garden-room and Additional Home corpora tested priceSafeForMatching
    alone, which is currency-blind: 43 GBP and 3 USD garden-room prices were shown
    with a euro sign and matched euro filters (Berko's GBP 26,000 appeared in
    "garden room under €30,000"). The wellness corpus already applied this rule
    (founder currency register, 22 Oct 2026). Nothing is converted; the product
    stays searchable by name and keeps its currency in the universe, Your Plot and
    the maker explorer, which display it correctly."""
    return (bool(r.get("priceSafeForMatching")) and is_price(r.get("price"))
            and r.get("currency") == "EUR" and price_current(r))


# ---------------------------------------------------------------- read sources
print("\n  BOUNDED BUILDER · search-index-v1.json\n")

if not UNIVERSE.exists():
    die("the recommendation universe is missing")
uni_bytes = UNIVERSE.read_bytes()
UNI_SHA = sha(uni_bytes)
print("  universe sha256  %s" % UNI_SHA)
if UNI_SHA != BASE_UNIVERSE_SHA:
    die("the universe is %s..., contract was frozen against %s... — refusing to "
        "build against an unexpected corpus. Re-freeze the contract deliberately."
        % (UNI_SHA[:16], BASE_UNIVERSE_SHA[:16]))

U = json.loads(uni_bytes)
rows = U.get("products") or U.get("rows") or []
if not rows:
    die("the universe carries no products")

# ── SECOND DECLARED CORPUS · ADDITIONAL HOME ───────────────────────────────
# Founder decision, 11 October 2026. Search V1 was frozen against the Garden
# Room universe alone and the Additional Home corpus arrived after it. The
# consequence was measured, not guessed: searching "biobuilds" returned
# nothing, because 0 of the index's 659 records mentioned BIOBUILDS — and the
# same was true of every Additional Home supplier and all 138 of their
# products.
#
# ONE DIRECTION, UNCHANGED. The index is still generated FROM published
# universes and never writes back. This declares a second SOURCE. It adds no
# engine, no schema field, no route, no relevance rule, and search.js is not
# touched.
#
# THE PUBLICATION GATE IS APPLIED HERE, reading the same single field the
# runtime reader reads, and qualification second: PUBLISHABLE *and* ELIGIBLE.
# A HELD product is one Atlas cannot yet stand behind and search is a
# discovery surface, so HELD stays out. That excludes Nest 24 BY RULE rather
# than by name, and it is why Sanctuary and Bloom will enter on their own
# merits after regeneration or not at all.
#
# ADAPTED, NOT REMODELLED. The Garden Room emitter below is the only product
# emitter, so each Additional Home product is mapped into the shape it already
# reads. The tier comes from the record's own Class 3A caveats; nothing is
# invented and nothing is promoted.
#
# NOT SHA-PINNED, AND THE REASON IS DELIBERATE. The Garden Room pin exists
# because the contract was frozen against that exact corpus. The Additional
# Home corpus is expected to be regenerated as Atlas changes, so pinning it
# would refuse the founder's own regeneration. Its sha256 is RECORDED in the
# envelope instead, so any index can be traced to the corpus that produced it,
# and it is re-read at the end of the build to prove it did not move mid-build.
AH_UNIVERSE = ROOT / "additional-home-universe-v1.json"
ah_rows = []
AH_SHA = None
if AH_UNIVERSE.exists():
    ah_bytes = AH_UNIVERSE.read_bytes()
    AH_SHA = sha(ah_bytes)
    print("  AH universe sha  %s" % AH_SHA)
    AH = json.loads(ah_bytes)
    for q in (AH.get("products") or []):
        if q.get("publicVisibility") != "PUBLISHABLE":
            continue
        if ((q.get("qualification") or {}).get("state")) != "ELIGIBLE":
            continue
        caveats = list((q.get("class3a") or {}).get("caveats") or [])
        qprice = (q.get("price") or {})
        amount = qprice.get("amount")
        safe = qprice.get("state") == "VERIFIED_NUMERIC_PRICE" and amount is not None
        ah_rows.append({
            "id": q.get("id"),
            "productName": q.get("productName"),
            "organisation": q.get("organisation"),
            "productType": q.get("productCategory") or "Additional Home",
            "qualificationTier": "WITH_CAVEAT" if caveats else "HIGH_CONFIDENCE",
            "noPublishedIrishRoute": False,
            "qualification": {"status": "ELIGIBLE"},
            "organisationEvidence": None,
            "priceSafeForMatching": bool(safe),
            "price": amount if safe else None,
            "currency": qprice.get("currency"),
            "priceBasis": qprice.get("basis") or None,
            "priceType": qprice.get("priceType"),        # A5: read only to mark "pf"
        })
    print("  AH products      %d  (of %d in the corpus, gate + ELIGIBLE only)"
          % (len(ah_rows), len(AH.get("products") or [])))
# DELIBERATELY NOT FOLDED INTO `rows`. The supplier emitter aggregates `rows`
# by organisation, so appending here silently re-aggregated 20 existing Garden
# Room supplier records — measured as 20 removed / 46 added against the
# committed index, when this change must be additions only. Only the PRODUCT
# emitter reads the second corpus. The supplier corpus stays exactly as the
# frozen contract left it, which is also why no BIOBUILDS supplier record
# appears: that would need organisation evidence the Additional Home corpus
# does not carry, and inventing it is not an option.

# ── THIRD DECLARED CORPUS · WELLNESS / SAUNA ───────────────────────────────
# Founder decision, 14 October 2026: "OGNYX public integration — PROCEED".
# Same rules as the second corpus: the PUBLICATION GATE is applied here
# (publicVisibility == PUBLISHABLE, read from the record) and qualification
# second (ELIGIBLE). Adapted into the one product shape, never remodelled.
#
# THE ROUTE IS THE DIFFERENCE, AND IT IS STATED. your-plot.html?product=
# resolves the Garden Room pool only, so it would drop a homeowner on the
# entry screen -- the exact release blocker R1 exists for. A wellness product
# is listed in Garden Retreat's maker explorer, so that is where its result
# goes, and R1 below proves the page lists that exact id.
WL_UNIVERSE = ROOT / "wellness-universe-v1.json"
WL_PAGE = "discovery-garden-retreat.html"
WL_ROUTE = WL_PAGE + "#explore-makers"
# 14 Oct 2026 (pre-launch corrections): each wellness product routes to its
# own entry in the explorer, WL_PAGE#p-<its own record id>, which the explorer
# opens. R1 proves the page lists that exact id.
def wl_route(rid):
    return WL_PAGE + "#p-" + rid
# SEARCH-V1 amendment A1 (4 Nov 2026): the same destination as a template, stored
# once in the envelope. {id} is the governed record id with "prod-" stripped.
WL_TEMPLATE_KEY = "wellness"
WL_TEMPLATE = WL_PAGE + "#p-{id}"
wl_rows = []
# product id -> last current day of a time-limited (introductory) price, from the founder's notes register (G15)
WL_PRICE_UNTIL = {}
_notes_reg = ROOT / "atlas-tools" / "maker-product-notes.json"
if _notes_reg.exists():
    for _pid, _lst in (json.loads(_notes_reg.read_text(encoding="utf-8")).get("productNotes") or {}).items():
        for _n in _lst:
            if _n.get("validUntil"):
                WL_PRICE_UNTIL[_pid] = min(WL_PRICE_UNTIL.get(_pid, _n["validUntil"]), _n["validUntil"])
WL_SHA = None
if WL_UNIVERSE.exists():
    wl_bytes = WL_UNIVERSE.read_bytes()
    WL_SHA = sha(wl_bytes)
    print("  WL universe sha  %s" % WL_SHA)
    WL = json.loads(wl_bytes)
    if not WL.get("publicationGate"):
        die("the wellness universe does not declare the publication gate")
    for q in (WL.get("products") or []):
        if q.get("publicVisibility") != "PUBLISHABLE":
            continue
        if ((q.get("qualification") or {}).get("state")) != "ELIGIBLE":
            continue
        qp = q.get("price") or {}
        # Search shows and filters prices in euro only (search.js formats every
        # figure as EUR). A price its supplier publishes in another currency
        # (the founder's currency register, 22 Oct 2026: TimberIN, GBP) is
        # therefore not a matching price here: no figure, no euro filter. It is
        # never converted; the Garden Retreat directory shows it in GBP.
        safe = (qp.get("state") == "VERIFIED_NUMERIC_PRICE" and is_price(qp.get("amount"))
                and qp.get("currency") == "EUR")
        # TIME-LIMITED PRICES (G15, founder instruction 1 Dec 2026): an introductory price
        # in atlas-tools/maker-product-notes.json is current only through its validUntil
        # day, exactly as the Garden Retreat explorer shows it. While current the figure
        # carries that day as "fu" (search.js refuses it afterwards); once passed it is not
        # a matching price and the card says "Price not currently verified".
        tl = WL_PRICE_UNTIL.get(q.get("id"))
        if tl and safe and PRICE_TODAY > tl:
            safe = False
        wl_rows.append({
            "id": q.get("id"),
            "productName": q.get("productName"),
            "organisation": q.get("organisation"),
            # Atlas records no type for some wellness products; the universe's
            # closed kind tokens name what they are, so "hot tub" finds a
            # dual-use tub (14 Oct 2026, Garden Retreat restructure).
            "productType": q.get("productType") or " or ".join(
                {"sauna": "Outdoor sauna", "hot-tub": "Hot tub", "cold-plunge": "Cold plunge",
                 "combination": "Sauna and hot tub building"}[k] for k in (q.get("kinds") or [])),
            # Irish availability is not confirmed for these products, which is
            # a caveat, never a high-confidence claim.
            "qualificationTier": ("HIGH_CONFIDENCE"
                                  if (q.get("irish") or {}).get("state") == "CONFIRMED"
                                  else "WITH_CAVEAT"),
            "noPublishedIrishRoute": False,
            "qualification": {"status": "ELIGIBLE"},
            "organisationEvidence": None,
            "priceSafeForMatching": bool(safe),
            "price": qp.get("amount") if safe else None,
            "currency": qp.get("currency"),
            # The garden-room corpus's own token, not the explorer's sentence.
            # search.js never displays priceBasis; the full basis (VAT
            # position included) is published in the wellness universe and
            # shown in the Garden Retreat directory. 14 Oct 2026: carrying 120
            # copies of that sentence here was the redundancy that took the
            # index past G10 when the 59 shared-maker products joined, and G10
            # forbids dropping records -- so the redundancy went, not records.
            "priceBasis": "Verified" if safe else None,
            "priceType": qp.get("type"),                # A5: read only to mark "pf"
            **({"priceFreshUntil": tl, "priceState": "eligible"} if tl and qp.get("state") == "VERIFIED_NUMERIC_PRICE" else {}),
        })
    print("  WL products      %d  (of %d in the corpus, gate + ELIGIBLE only)"
          % (len(wl_rows), len(WL.get("products") or [])))

sitemap_text = SITEMAP.read_text(encoding="utf-8")
ALLOW = set(re.findall(r"<loc>https://plotnua\.ie/([^<]*)</loc>", sitemap_text))
ALLOW = {p for p in ALLOW if p.endswith(".html")}
if not ALLOW:
    die("the sitemap yielded no .html allowlist — refusing to build an ungated index")
print("  sitemap allowlist %d html routes" % len(ALLOW))

TM = json.loads(TOPICMAP.read_text(encoding="utf-8"))
for e in TM.get("entries", []):
    if e.get("status") != "APPROVED":
        die("topic-map entry %r is %r, not APPROVED" % (e.get("phrase"), e.get("status")))
    for t in e.get("targets", []):
        if t not in ALLOW:
            die("topic-map entry %r targets %r, which is not in the sitemap allowlist"
                % (e.get("phrase"), t))
print("  topic map         v%s, %d approved entries"
      % (TM.get("version"), len(TM.get("entries", []))))

try:
    COMMIT = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, check=True,
                            capture_output=True, text=True).stdout.strip()
except Exception:
    COMMIT = "unknown"


# ------------------------------------------------------------------- page text
def page_fields(fname):
    """Title and standfirst from CURATED positions only. Body prose is never
       read: 'parking' matches discovery-hidden-bins and
       discovery-your-home-on-screen on incidental body text, and 'spare
       garden' matches about.html. Full-body indexing produces junk, measured."""
    p = ROOT / fname
    t = p.read_text(encoding="utf-8", errors="replace")
    t = re.sub(r"<script.*?</script>", " ", t, flags=re.S | re.I)
    t = re.sub(r"<style.*?</style>", " ", t, flags=re.S | re.I)
    t = re.sub(r"<!--.*?-->", " ", t, flags=re.S)
    m = re.search(r"<title>(.*?)</title>", t, re.S)
    title = norm_space(m.group(1)).split("|")[0].strip() if m else fname
    d = re.search(r'<meta[^>]*name=["\']description["\'][^>]*content=["\']([^"\']*)', t, re.I)
    standfirst = norm_space(d.group(1)) if d else ""
    # Decoded here, at the only point where HTML source becomes index data.
    return decode_entities(title), decode_entities(standfirst)


# ------------------------------------------------------------------- build recs
records = []

# ---- possibilities: public Discoveries only, from the allowlist --------------
topics_for = {}
for e in TM.get("entries", []):
    for t in e.get("targets", []):
        topics_for.setdefault(t, []).append(e["phrase"])

possibility_route_by_file = {}
for fname in sorted(ALLOW):
    if fname in NOT_A_POSSIBILITY or not fname.startswith("discovery-"):
        continue
    if not (ROOT / fname).exists():
        die("sitemap lists %s but the file does not exist" % fname)
    title, standfirst = page_fields(fname)
    if title.strip().lower().startswith("moved"):
        die("G3a %s is a 'Moved' redirect stub and must not be a possibility" % fname)
    rid = "poss-" + slug(fname.replace("discovery-", "").replace(".html", ""))
    possibility_route_by_file[fname] = rid
    records.append({
        "id": rid, "type": "possibility", "title": title,
        "standfirst": standfirst, "topics": sorted(topics_for.get(fname, [])),
        "route": fname,
    })
print("  possibilities     %d" % len(possibility_route_by_file))

# ---- published PlotNua guide pages ------------------------------------------
# SEO Phase 2 (founder approval, 17 Oct 2026): an indexable PlotNua guide that is
# not a Discovery must still be findable through Search. Same rule as the
# supplier information pages below: SAME RECORD SHAPE (possibility), NO NEW
# TYPE, title and standfirst from the page's own curated <title> and meta
# description only, and the page must be in the sitemap and indexable.
GUIDE_PAGES = {
    "garden-room-prices-ireland.html": "poss-garden-room-prices-ireland",
    # Two factual maker guides, founder-approved 26 Oct 2026. Informational
    # records only: no supplier ranking, product fields or eligibility change.
    "all-in-one-cabins-garden-rooms.html": "poss-all-in-one-cabins-garden-rooms",
    "concept-modular-garden-offices.html": "poss-concept-modular-garden-offices",
    # Shomera text-only editorial guide, founder approved 26 Oct 2026.
    "shomera-garden-rooms.html": "poss-shomera-garden-rooms",
    # Garden Offices in Ireland guide (SEO GR7-GR14, published 9 Nov 2026), added to
    # Search by founder approval, 11 Nov 2026. Same rule, same record shape, no priority.
    "garden-offices-ireland.html": "poss-garden-offices-ireland",
    # Garden Saunas in Ireland guide (founder instruction, 12 Nov 2026: add to internal Search;
    # release preparation, not yet released). Same rule, same record shape, no priority.
    "garden-saunas-ireland.html": "poss-garden-saunas-ireland",
}
for fname, rid in sorted(GUIDE_PAGES.items()):
    if fname not in ALLOW:
        die("G16 guide page %r is not in sitemap.xml" % fname)
    src = (ROOT / fname).read_text(encoding="utf-8")
    if re.search(r'<meta[^>]*name=["\']robots["\'][^>]*noindex', src, re.I):
        die("G16 guide page %r is noindex, so it is not a published page" % fname)
    title, _ = page_fields(fname)
    # Quote-matched read: page_fields' shared pattern stops at an apostrophe
    # ("PlotNua's"). Kept local so no existing record changes.
    d = re.search(r'<meta[^>]*name="description"[^>]*content="([^"]*)"', src, re.I)
    if not d:
        die("G16 guide page %r has no meta description" % fname)
    standfirst = decode_entities(norm_space(d.group(1)))
    records.append({
        "id": rid, "type": "possibility", "title": title,
        "standfirst": standfirst, "topics": sorted(topics_for.get(fname, [])),
        "route": fname,
    })
print("  guide pages       %d  (published guides, possibility shape)" % len(GUIDE_PAGES))

# ---- published supplier information pages -----------------------------------
# FOUNDER DECISION, 13 October 2026: a supplier information page that PlotNua
# has PUBLISHED (sitemap-listed, indexable) must be findable through Search.
# Measured before the change: "triq" returned "No results" while
# https://plotnua.ie/triq-cube.html was live.
#
# SAME RECORD SHAPE, NO NEW TYPE. Each page is emitted as a record of the
# existing "possibility" shape (id, type, title, standfirst, topics, route):
# the only shape that carries a navigable route and a line of text, so
# search.js, its relevance rule and its renderer are untouched.
#
# CURATED, NOT SCRAPED. Title and standfirst are declared here word for word
# (founder wording) and checked against the page, never lifted from body copy.
# Deliberately NOT a product record: no Atlas id, no price, no tier, no
# organisation field, and no route to Results / My Plot / Compare. The TRIQ
# QUBE is not an Atlas product and stays out of recommendations until its
# Irish availability is established.
#
# PRODUCT NAME CORRECTION, 13 October 2026: TRIQBRIQ AG confirmed the name is
# "TRIQ QUBE", not "TRIQ CUBE". The visible title uses TRIQ QUBE. The former
# spelling is kept ONLY as a search alias ("former_names" -> topics), which
# search.js matches on but never displays, so a homeowner who searches the old
# spelling still finds the page and only ever sees the correct name. The record
# id and route keep "triq-cube" (identifiers; the URL is unchanged).
SUPPLIER_INFO_PAGES = {
    "triq-cube.html": {
        "id": "info-triq-cube",
        "title": "TRIQ QUBE by TRIQBRIQ AG",
        "standfirst": ("9 m\u00b2 timber garden office. Manufacturer information. "
                       "Irish availability not yet confirmed."),
        # Words the page itself must carry, so the record can never describe a
        # page that says something else.
        "page_must_contain": ["TRIQ&nbsp;QUBE by TRIQBRIQ&nbsp;AG", "9&nbsp;m\u00b2",
                              "Irish availability not yet confirmed"],
        # Superseded spellings: searchable, never shown, never on the page.
        "former_names": ["TRIQ CUBE"],
    },
}
# SEO-GR5b (8 Nov 2026): the published supplier profiles (six, then Arctic Wellness on 10 Nov 2026), held apart from
# SUPPLIER_INFO_PAGES on purpose. build-maker-explorer.py reads SUPPLIER_INFO_PAGES
# for its G7 (no manufacturer-information page linked from an explorer), while the
# explorer's own A-Z index links four of these profiles under its G12b (SEO-GR4).
# Two lists keep both guards meaning what they say. Both lists pass through the
# SAME G15 checks below and produce the same possibility-shape info- record.
SUPPLIER_PROFILE_PAGES = {
    # A profile is supplier INFORMATION about a page, not an Atlas record: it carries no
    # price, tier, product count, verification state or endorsement, and it
    # never replaces the supplier summary (type "supplier"), which stays as it
    # was. The title says plainly what the result opens; every standfirst word
    # is pinned to the profile page by page_must_contain.
    "suppliers/the-mobile-pods.html": {
        "id": "info-the-mobile-pods",
        "title": "Supplier profile: The Mobile Pods",
        "standfirst": "Timber-frame garden pods and compact garden homes, built to order in Ireland.",
        "page_must_contain": ["The Mobile Pods", "garden pods", "compact garden homes", "to order in Ireland"],
    },
    "suppliers/gardenhouse24.html": {
        "id": "info-gardenhouse24",
        "title": "Supplier profile: Gardenhouse24",
        "standfirst": "Nordic-spruce garden rooms, log cabins, outdoor saunas and hot tubs.",
        "page_must_contain": ["Gardenhouse24", "Nordic-spruce", "log cabins", "saunas", "hot tubs"],
    },
    "suppliers/elm-landscaping.html": {
        "id": "info-elm-landscaping",
        "title": "Supplier profile: Elm Landscaping",
        "standfirst": "A Co. Clare landscaping company that also supplies garden rooms and log cabins.",
        "page_must_contain": ["Elm Landscaping", "Co. Clare", "garden rooms and log cabins"],
    },
    "suppliers/garden-room-ireland.html": {
        "id": "info-garden-room-ireland",
        "title": "Supplier profile: Garden Room Ireland",
        "standfirst": "Insulated steel-clad garden rooms, built in Dublin.",
        "page_must_contain": ["Garden Room Ireland", "insulated steel-clad garden rooms", "Dublin"],
    },
    "suppliers/don-modular-homes.html": {
        "id": "info-don-modular-homes",
        "title": "Supplier profile: Don Modular Homes",
        "standfirst": "One steel-framed, factory-finished design, from a garden room to a four-bedroom home.",
        "page_must_contain": ["Don Modular Homes", "steel-framed", "factory-finished", "four-bedroom home"],
    },
    "suppliers/superior-pergola-ireland.html": {
        "id": "info-superior-pergola-ireland",
        "title": "Supplier profile: Superior Pergola Ireland",
        "standfirst": "Made-to-measure aluminium pergolas, verandas and porches.",
        # SEO and analytics package (26 Nov 2026): the page's new meta description no longer says "made-to-measure";
        # the standfirst's claim is now pinned to the page's own product text ("made to measure").
        "page_must_contain": ["Superior Pergola Ireland", "made to measure",
                              "aluminium pergolas, verandas and porches"],
    },    # Arctic Wellness showcase (founder brief, 10 Nov 2026: complete its search integration).
    "suppliers/arctic-wellness.html": {
        "id": "info-arctic-wellness",
        "title": "Supplier profile: Arctic Wellness",
        "standfirst": "Saunas and ice baths, supplied and installed across Ireland from Dublin.",
        "page_must_contain": ["Arctic Wellness", "saunas, ice baths", "Supplied and installed across Ireland", "Dublin"],
    },
}
info_recs = []
for fname, spec in sorted(list(SUPPLIER_INFO_PAGES.items()) + list(SUPPLIER_PROFILE_PAGES.items())):
    if fname not in ALLOW:
        die("G15 supplier information page %r is not in sitemap.xml" % fname)
    src = (ROOT / fname).read_text(encoding="utf-8")
    if re.search(r'<meta[^>]*name=["\']robots["\'][^>]*noindex', src, re.I):
        die("G15 %r is noindex, so it is not a published page" % fname)
    for old in spec.get("former_names", []):
        vis = re.sub(r"<!--.*?-->|<script.*?</script>", "", src, flags=re.S)
        if re.search(re.escape(old).replace("\\ ", r"(\s|&nbsp;)+"), vis, re.I) or old in spec["title"] or old in spec["standfirst"]:
            die("G15 superseded name %r is still visible on %r or in its record" % (old, fname))
    for must in spec["page_must_contain"]:
        if must not in src:
            die("G15 %r no longer carries %r; the search record would misdescribe it"
                % (fname, must))
    info_recs.append({
        "id": spec["id"], "type": "possibility", "title": spec["title"],
        "standfirst": spec["standfirst"],
        "topics": sorted(n.lower() for n in spec.get("former_names", [])), "route": fname,
    })
records.extend(info_recs)
print("  supplier info     %d  (published supplier information pages, possibility shape)"
      % len(info_recs))

# ---- products ----------------------------------------------------------------
# THE PRODUCT DEEP LINK.
#
# FOUNDER REVIEW CAUGHT A RELEASE BLOCKER, and the cause was this constant. It
# used to be the bare string "your-plot.html" with a comment claiming
# "supplier-grouped Results" beside it. The page boots to showScreen(els.entry),
# so every product result sent the homeowner to the Eircode landing screen:
# Search found the exact product and then threw the find away. The comment said
# one thing and the value did another, and G12 — "the file exists" — could not
# see the difference. G12 is no longer sufficient on its own; R2 below asserts a
# route reaches the ENTITY the result claims.
#
# The id is the governed universe record id (an Airtable rec… id), already the
# key Resolve, Progress, Compare and openProductDetail() use. No product-name
# string is ever an identifier.
PRODUCT_HOST = "your-plot.html"
PRODUCT_ROUTE_FMT = PRODUCT_HOST + "?product=%s"
if PRODUCT_HOST not in ALLOW and PRODUCT_HOST not in DECLARED_ROUTES:
    die("the product host %r is neither sitemap-listed nor a declared route"
        % PRODUCT_HOST)

# THE CROSS-CORPUS COLLISION, AND WHY SOME ADDITIONAL HOME PRODUCTS STAY OUT.
# R3 below asserts that a supplier control expanding inside Search delivers
# exactly the productCount it promises. search.js groups products by
# ORGANISATION NAME, so an Additional Home product belonging to an
# organisation that already has a Garden Room supplier record would appear
# under that control without being counted in it — measured: 'All About
# Outdoors' promised 4 and expanded to 5, because PROD-000425 Van XL is an
# Additional Home product of the same organisation.
#
# There are only three ways out, and two are refused:
#   - count them into the supplier record  -> re-aggregates Garden Room
#     suppliers, which the founder forbade;
#   - loosen R3                            -> lets a control promise less
#     than it delivers, which is the defect R3 exists to prevent;
#   - leave those products out of the index, and SAY SO.
# The third is taken. It costs nothing for BIOBUILDS, which has no Garden Room
# supplier record, so every founder acceptance criterion is still met; and the
# excluded count is printed on every build so the omission can never become
# invisible. Removing this filter is a one-line change the day supplier
# records are allowed to span both corpora.
_gr_orgs = {norm_space(r.get("organisation")) for r in rows}
# THE WELLNESS CORPUS IS NOT WITHHELD (founder decision, 14 Oct 2026, "final
# publication consistency corrections"): a maker appearing in the garden-room
# universe must not exclude its eligible wellness products. Search eligibility
# is decided per product by the wellness publication rules above (ELIGIBLE and
# PUBLISHABLE). R3 still holds because the supplier record for such a maker
# counts BOTH corpora (see the supplier emitter): the control promises exactly
# what its expansion shows. The Additional Home rule below is unchanged.
_wl_by_org = {}
for r in wl_rows:
    _wl_by_org.setdefault(norm_space(r.get("organisation")), []).append(r)
_wl_shared = sorted(o for o in _wl_by_org if o in _gr_orgs)
if _wl_shared:
    print("  WL shared makers %d  (%s: wellness products searchable, counted in "
          "the maker's supplier record)" % (len(_wl_shared), ", ".join(_wl_shared)))
_ah_collide = [r for r in ah_rows if norm_space(r.get("organisation")) in _gr_orgs]
ah_rows = [r for r in ah_rows if norm_space(r.get("organisation")) not in _gr_orgs]
if _ah_collide:
    print("  AH withheld      %d  (organisation already has a Garden Room "
          "supplier record; see the R3 note: %s)"
          % (len(_ah_collide),
             ", ".join(sorted({norm_space(r.get("organisation")) for r in _ah_collide}))))

prod_recs = []
AH_REC_IDS = {"prod-" + str(r.get("id")) for r in ah_rows}
WL_REC_IDS = {"prod-" + str(r.get("id")) for r in wl_rows}
for r in rows + ah_rows + wl_rows:
    tier = r.get("qualificationTier")
    if tier not in ("HIGH_CONFIDENCE", "WITH_CAVEAT"):
        die("product %r carries tier %r, which is outside the closed vocabulary"
            % (r.get("productName"), tier))
    caveats = []
    if r.get("noPublishedIrishRoute"):
        caveats.append("no-published-irish-route")
    rec_id = str(r.get("id") or r.get("productId") or "")
    if not re.fullmatch(r"rec[A-Za-z0-9]{14,17}", rec_id):
        die("product %r has no governed record id (%r); a name string must never "
            "be used as an identifier" % (r.get("productName"), rec_id))
    rec = {
        "id": "prod-" + rec_id,
        "type": "product",
        "name": norm_space(r.get("productName") or r.get("name")),
        "organisation": norm_space(r.get("organisation")),
        "productType": norm_space(r.get("productType")),
        "tier": tier,
        "caveats": caveats,
    }
    if rec["id"] in WL_REC_IDS:
        rec["rt"] = WL_TEMPLATE_KEY
    # G7 at source: a price key exists ONLY where the universe says the price is
    # safe for matching. 279 of 573 are not, and those carry no price at all, so
    # there is nothing for a filter or a card to show wrongly.
    if euro_price(r):
        rec["price"] = r["price"]
        if r.get("priceBasis"):
            rec["priceBasis"] = norm_space(r.get("priceBasis"))
        # STAGE 3D-D2 — the day after which search.js refuses this figure and every
        # comparison with it, whenever the index itself was built.
        if r.get("priceFreshUntil"):
            rec["fu"] = r["priceFreshUntil"]
        # AMENDMENT A5 (10 Nov 2026): explicitly recorded starting prices only.
        if norm_space(r.get("priceType") or "") == STARTING_FROM:
            rec["pf"] = 1
    elif r.get("priceState") == "not-verified" or (r.get("priceState") == "eligible" and not price_current(r)):
        # A price exists in Atlas but is not currently verified: no figure, no filter,
        # and the card says so (search.js "Price not currently verified").
        rec["ps"] = "nv"
    prod_recs.append(rec)
records.extend(prod_recs)
print("  products          %d  (%d with an evidenced price)"
      % (len(prod_recs), sum(1 for p in prod_recs if "price" in p)))

# ---- suppliers: the eligibility RULE; the count is its output ----------------
pool_orgs = set()
pool_path = ROOT / "atlas-recognition-pool.json"
if pool_path.exists():
    pool = json.loads(pool_path.read_text(encoding="utf-8"))
    pool_orgs = {norm_space(x.get("organisation")) for x in pool
                 if isinstance(x, dict) and x.get("organisation")}

preview_slugs = {p.name.replace("-preview.html", "")
                 for p in ROOT.glob("*-preview.html")}

by_org = {}
for r in rows:
    by_org.setdefault(norm_space(r.get("organisation")), []).append(r)

sup_recs = []
for org, rs in sorted(by_org.items()):
    if not org:
        continue
    # S1 present in the universe (true by construction) and S2 eligible.
    if not any((x.get("qualification") or {}).get("status", "").startswith("ELIGIBLE")
               for x in rs):
        continue
    # S3 organisationEvidence held.
    if not any(x.get("organisationEvidence") for x in rs):
        continue
    # S4 not present SOLELY in the recognition pool. An organisation that is in
    # the universe is by definition not pool-only, so this clause can only
    # exclude, never include: the pool is never a publication source.
    if org in pool_orgs and org not in by_org:
        continue
    # S5 no private-preview-only provenance. Belt and braces: the org is already
    # in the universe, so having a preview as WELL is fine (Powersheds does);
    # what is refused is an org KNOWN ONLY from a preview, which cannot reach
    # here at all. The assertion stays so the rule is readable in code.
    # A maker with eligible wellness products too: the record speaks for
    # every product its expansion shows (R3), so count and price range cover
    # both corpora. Whether the supplier record EXISTS is still decided by the
    # garden-room rows alone (S1-S5 above).
    rs = rs + _wl_by_org.get(org, [])
    caveats = []
    if all(x.get("noPublishedIrishRoute") for x in rs):
        caveats.append("no-published-irish-route")
    prices = [x["price"] for x in rs if euro_price(x)]
    # STAGE 3D-D2 — a range lasts only as long as its earliest-expiring garden price.
    fus = [x["priceFreshUntil"] for x in rs if euro_price(x) and x.get("priceFreshUntil")]
    rec = {
        "id": "sup-" + slug(org),
        "type": "supplier",
        "name": org,
        "productCount": len(rs),
        "tiersPresent": sorted({x.get("qualificationTier") for x in rs}),
        "caveats": caveats,
        # D-7, FOUNDER APPROVED: a supplier EXPANDS INSIDE SEARCH and never
        # navigates. So a supplier record carries NO route — not an unused one.
        # A supplier link cannot exist, because there is nothing to link to.
        # R2 asserts the absence.
    }
    if prices:
        rec["priceRange"] = [min(prices), max(prices)]
        if fus:
            rec["fu"] = min(fus)
    sup_recs.append(rec)
records.extend(sup_recs)
print("  suppliers         %d  (%d caveated: no published Irish route)"
      % (len(sup_recs), sum(1 for s in sup_recs if s["caveats"])))

# ---- journeys: routes onward only -------------------------------------------
jrn = []
for jfile, pfile in sorted(JOURNEYS.items()):
    if not (ROOT / jfile).exists():
        continue
    if pfile not in possibility_route_by_file:
        continue
    title, _ = page_fields(jfile)
    jrn.append({
        "id": "jrn-" + slug(jfile.replace(".html", "")),
        "type": "journey",
        "title": title,
        "possibilityId": possibility_route_by_file[pfile],
        "route": jfile,
    })
records.extend(jrn)
print("  journeys          %d" % len(jrn))


# ---- A6 · SUPPLIER RECOGNITION ALIASES (founder approval, 12 Nov 2026) --------
# One envelope block for every category, so a pasted web address ("https://www.
# sproutpod.ie/"), a bare or www. domain, or a trading name written as one word
# ("SproutPod") reaches the records Search ALREADY publishes for that supplier.
#
#   aliases.k   key -> index into aliases.t
#   aliases.t   [{"o": organisation name, "p": [published page record ids]?}]
#
# It never creates a record, a card or a route, never orders anything by itself,
# and never decides eligibility: an alias is emitted ONLY for an organisation that
# already has an emitted product or supplier record, or a published G15/G16 page
# about it. S1-S5, G15 and G16 decide publication; this block only names who
# already answers. Sources (governed, atlas-tools/search-supplier-aliases.json,
# written by build-search-aliases.py from Atlas): Organisations.Website and
# founder-confirmed Image Permission Outreach Permitted Domains, plus the
# founder-approved tradingNames / excludedNames lines. Retail-channel aliases are
# deferred and refused.
ALIAS_FILE = ROOT / "atlas-tools" / "search-supplier-aliases.json"
# A published page record -> the Atlas organisation it is about (G15 profiles and
# information pages, G16 maker guides). Declared here, next to those lists, so a
# page about one supplier can never answer for another.
PAGE_ORG = {
    "info-arctic-wellness": "Arctic Wellness",
    "info-don-modular-homes": "Don Modular Homes",
    "info-elm-landscaping": "Elm Landscaping (Garden Rooms)",
    "info-garden-room-ireland": "Garden Room Ireland",
    "info-gardenhouse24": "Gardenhouse24 Ireland",
    "info-superior-pergola-ireland": "Superior Pergola Ireland",
    "info-the-mobile-pods": "The Mobile Pods",
    "info-triq-cube": "TRIQBRIQ AG",
    "poss-all-in-one-cabins-garden-rooms": "All In One Cabins",
    "poss-concept-modular-garden-offices": "Concept Modular",
    "poss-shomera-garden-rooms": "Shomera",
}
A6_GRANTED = re.compile(r"^Granted( with Conditions)? — Founder Confirmed$")
A6_HOST = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$")
A6_MIN_KEY = 4


def a6_fold(s):
    return "".join(c for c in unicodedata.normalize("NFD", str(s))
                   if not unicodedata.combining(c)).lower()


def a6_compact(s):
    return re.sub(r"[^a-z0-9]", "", a6_fold(s))


def a6_host(url):
    m = re.match(r"^\s*(?:[a-z][a-z0-9+.-]*://)?(?:www\.)?([^/?#:\s]+)", a6_fold(url or "").strip())
    return m.group(1).rstrip(".") if m else None


A6 = json.loads(ALIAS_FILE.read_text(encoding="utf-8"))
if A6.get("schema") != "plotnua.search.aliases":
    die("A6 %s is not a plotnua.search.aliases file" % ALIAS_FILE.name)
if A6.get("channels"):
    die("A6 retail-channel aliases are deferred by founder decision (12 Nov 2026)")
a6_emitted = ({r["organisation"] for r in records if r["type"] == "product"} |
              {r["name"] for r in records if r["type"] == "supplier"})
a6_pages = {r["id"] for r in records if r["type"] == "possibility"}
for pid, org in PAGE_ORG.items():
    if pid not in a6_pages:
        die("A6 PAGE_ORG names %r, which is not a published page record" % pid)
a6_known = {e["name"] for e in A6["organisations"]}
for org in sorted(set(PAGE_ORG.values()) - a6_known):
    die("A6 PAGE_ORG organisation %r is not in the alias file" % org)
a6_targets, a6_keys, a6_owner = [], {}, {}


def a6_target(org):
    for i, t in enumerate(a6_targets):
        if t["o"] == org:
            return i
    pages = sorted(pid for pid, o in PAGE_ORG.items() if o == org)
    t = {"o": org}
    if pages:
        t["p"] = pages
    a6_targets.append(t)
    return len(a6_targets) - 1


def a6_add(key, org, why):
    if key in a6_owner and a6_owner[key] != org:
        die("A6b DUPLICATE ALIAS %r would answer for both %r and %r (%s). Resolve it in "
            "search-supplier-aliases.json (excludedNames), never by dropping a record"
            % (key, a6_owner[key], org, why))
    a6_owner[key] = org
    a6_keys[key] = a6_target(org)


a6_published = a6_emitted | set(PAGE_ORG.values())
a6_skipped = 0
for e in A6["organisations"]:
    org = e["name"]
    if org not in a6_published:
        a6_skipped += 1
        continue
    # A6a: every host is re-derived here from the Atlas value itself, never taken on trust.
    hosts = []
    h = a6_host(e["website"])
    if h:
        if not A6_HOST.match(h):
            die("A6a %r Website %r does not give a hostname" % (org, e["website"]))
        hosts.append(h)
    for d in e["permittedDomains"]:
        if not A6_GRANTED.match(d.get("outcome") or ""):
            die("A6a %r permitted domain %r is not a founder-confirmed grant" % (org, d.get("domain")))
        if not A6_HOST.match(d.get("domain") or "") or a6_host(d["domain"]) != d["domain"]:
            die("A6a %r permitted domain %r is not a bare hostname" % (org, d.get("domain")))
        hosts.append(d["domain"])
    for h in sorted(set(hosts)):
        a6_add(h, org, "host")
    excl = {a6_compact(x["name"]) for x in A6.get("excludedNames", []) if x["organisation"] == org}
    names = {org, re.sub(r"\s*\(.*?\)\s*", " ", org).strip()}
    names |= set(re.findall(r"\((.*?)\)", org))
    names |= {re.sub(r"\s+(ltd|limited|ag|group)$", "", n, flags=re.I) for n in list(names)}
    for n in sorted(names):
        k = a6_compact(n)
        if len(k) >= A6_MIN_KEY and k not in excl:       # A6d: no key under 4 characters
            a6_add(k, org, "name %r" % n)
for t in A6.get("tradingNames", []):
    # A6c: a hand-declared alias must answer with published records and carry evidence.
    if t["organisation"] not in a6_published:
        die("A6c trading name %r names %r, which has no published record"
            % (t["name"], t["organisation"]))
    if not t.get("evidence"):
        die("A6c trading name %r carries no evidence" % t["name"])
    k = a6_compact(t["name"])
    if len(k) < A6_MIN_KEY:
        die("A6d trading name %r is shorter than %d characters" % (t["name"], A6_MIN_KEY))
    a6_add(k, t["organisation"], "trading name %r" % t["name"])
# A6e: nothing private and nothing pool-only may be named by an alias.
for k, ti in a6_keys.items():
    o = a6_targets[ti]["o"]
    if o not in a6_published:
        die("A6e alias %r names %r, which has no published record" % (k, o))
    if norm_space(o) in pool_orgs and o not in a6_emitted:
        die("A6e alias %r names recognition-pool-only organisation %r" % (k, o))
ALIASES = {"k": dict(sorted(a6_keys.items())), "t": a6_targets}
print("  aliases           %d keys -> %d organisations (%d Atlas organisations have no published "
      "record and get none)" % (len(a6_keys), len(a6_targets), a6_skipped))

counts = {k: sum(1 for r in records if r["type"] == k)
          for k in ("possibility", "product", "supplier", "journey")}

index = {
    "schema": "plotnua.search.index",
    "version": "1",
    "generated": subprocess.run(["date", "-u", "+%Y-%m-%dT%H:%M:%SZ"],
                                capture_output=True, text=True).stdout.strip(),
    "sourceCommit": COMMIT,
    "sourceUniverseSha256": UNI_SHA,
    "sourceAdditionalHomeSha256": AH_SHA,
    "sourceWellnessSha256": WL_SHA,
    "synonymMapVersion": TM.get("version"),
    "counts": counts,
    # THE ROUTE TEMPLATE, stored once instead of 573 times. {id} is the governed
    # record id with the "prod-" prefix stripped. Suppliers appear nowhere here,
    # because a supplier has no route at all.
    # Amendment A1 (4 Nov 2026): the wellness destination is the second template.
    "routes": {"product": PRODUCT_ROUTE_FMT.replace("%s", "{id}"), WL_TEMPLATE_KEY: WL_TEMPLATE},
    # A6 (12 Nov 2026): supplier recognition. Envelope only; no record changes.
    "aliases": ALIASES,
    "records": records,
}

out_text = json.dumps(index, ensure_ascii=False, separators=(",", ":"))


def eff_route(r):
    """The destination a record resolves to, exactly as search.js composes it:
    its own "route", or (amendment A1) the envelope template its "rt" names.
    Product deep links through routes.product are asserted separately in R1/R4."""
    if "route" in r:
        return r["route"]
    if "rt" in r:
        tpl = index["routes"].get(r["rt"])
        if tpl is None:
            die("R1 record %r names route template %r, which the envelope does not carry"
                % (r["id"], r["rt"]))
        return tpl.replace("{id}", r["id"][5:] if r["id"].startswith("prod-") else r["id"])
    return None

# ===================================================================== GUARDS
# ORDERING NOTE. G13 is the catch-all and runs LAST, deliberately, so a precise
# diagnosis wins over a generic one and every specific guard stays
# independently fireable rather than masked.
print()
blob = out_text

# G1 allowlist
PERMITTED = set(ALLOW) | set(DECLARED_ROUTES) | set(JOURNEYS)
# A route may now carry a query string (the product deep link), so the ALLOWLIST
# gates the PAGE and R1-R4 below gate the parameter. Splitting them keeps the
# allowlist exactly as strict as it was: the page must still be sitemap-listed
# or explicitly declared.
page_of = lambda route: route.split("?", 1)[0].split("#", 1)[0]
for r in records:
    if eff_route(r) is None:
        continue                      # suppliers carry no route, by design (D-7)
    if page_of(eff_route(r)) not in PERMITTED:
        die("G1 allowlist: record %r routes to %r, whose page is neither in "
            "sitemap.xml nor a declared route" % (r["id"], eff_route(r)))
print("  G1  allowlist: every route's PAGE is sitemap-listed or declared  OK")

# G1b THE EXEMPTION IS SELF-LIMITING. Every non-sitemap route actually used must
# be linked from at least one sitemap page TODAY. Private previews are linked
# from nothing, so no preview can ever qualify for the exemption, whatever it is
# called. This is what stops DECLARED_ROUTES becoming a back door.
used_exempt = {page_of(eff_route(r)) for r in records
               if eff_route(r) is not None and page_of(eff_route(r)) not in ALLOW}
for route in sorted(used_exempt):
    if route not in DECLARED_ROUTES and route not in JOURNEYS:
        die("G1b %r is exempt but undeclared" % route)
    linked_from = [p for p in sorted(ALLOW)
                   if (ROOT / p).exists()
                   and ('href="%s"' % route) in (ROOT / p).read_text(
                       encoding="utf-8", errors="replace")
                   or (ROOT / p).exists()
                   and ('href="%s?' % route) in (ROOT / p).read_text(
                       encoding="utf-8", errors="replace")]
    if not linked_from:
        die("G1b declared route %r is not linked from any sitemap page, so it is "
            "not a reachable public destination and must not be a search result"
            % route)
print("  G1b %d exempt route(s), each reachable from a public page today  OK"
      % len(used_exempt))

# G2 previews
low = blob.lower()
if "-preview.html" in low:
    die("G2 PRIVATE PREVIEW LEAK: '-preview.html' appears in the index")
if "supplier-preview-system" in low:
    die("G2 PRIVATE PREVIEW LEAK: the preview template path appears in the index")
# SEO-GR5b (8 Nov 2026), CONTRACT AMENDMENT A3 (founder-approved 8 Nov 2026,
# effective from the SEO-GR5b release). Two PUBLISHED supplier profiles share a slug with
# a private preview: suppliers/elm-landscaping.html with
# elm-landscaping-preview.html, and suppliers/garden-room-ireland.html with
# garden-room-ireland-preview.html. The slug test cannot tell a published page
# from its private preview, so it read the published route as a leak. The
# exemption is exact and counted: each G15 route, which G15 has already proved
# sitemap-listed and indexable, is excused ONCE, as the exact JSON
# '"route":"<route>"'. Any other appearance of a preview slug anywhere in the
# index, including a second copy of the same route, still refuses the build;
# the '-preview.html' and template checks above are untouched.
g2_low = low
for r in info_recs:
    frag = ('"route":"%s"' % r["route"]).lower()
    if frag in g2_low:
        g2_low = g2_low.replace(frag, '"route":""', 1)
for s in preview_slugs:
    if len(s) > 6 and ("/" + s) in g2_low:
        die("G2 PRIVATE PREVIEW LEAK: preview slug %r appears as a path" % s)
print("  G2  no private preview, by filename, path or template  OK")

# G3 retired / orphan
RETIRED = ["discovery-an-extra-room", "discovery-artist-studio",
           "discovery-garden-power", "discovery-potential-asset",
           "discovery-room-to-grow", "discovery-start-something",
           "discoveryartiststudio", "gardenpower.discovery", "potentialasset",
           "campaign-look-again", "startsomething.discovery",
           "discoverygardenpower", "discoverygardenretreat",
           "discoveryhomeexchange", "discoverypotentialasset",
           "discoverystartsomething", "thanks.html", "image-permission"]
for s in RETIRED:
    if s in low:
        die("G3 retired/orphan page %r appears in the index" % s)
if "moved" in {str(r.get("title", "")).strip().lower() for r in records}:
    die("G3 a 'Moved' redirect stub reached the index")
print("  G3  no retired Discovery, no legacy orphan  OK")

# G4 universe unmoved
if AH_SHA is not None and sha(AH_UNIVERSE.read_bytes()) != AH_SHA:
    die("the Additional Home corpus changed during the build")
if WL_SHA is not None and sha(WL_UNIVERSE.read_bytes()) != WL_SHA:
    die("the Wellness corpus changed during the build")
if sha(UNIVERSE.read_bytes()) != UNI_SHA:
    die("G4 the universe changed DURING the build")
if index["sourceUniverseSha256"] != UNI_SHA:
    die("G4 the envelope does not record the universe sha256")
print("  G4  universe byte-identical across the build, recorded  OK")

# G8 text-only: no imagery field, and no image-bearing value
for key in walk_keys(index["records"]):
    leaf = key.rsplit("/", 1)[-1].lower()
    if "imag" in leaf or "asset" in leaf or "photo" in leaf or "credit" in leaf:
        die("G8 imagery-shaped field %s present; Search V1 is text-only" % key)
if re.search(r"\.(jpg|jpeg|png|webp|avif|svg|gif)\b", low):
    die("G8 an image file reference appears in the index; Search V1 is text-only")
if "cdn.shopify.com" in low or "data:image" in low:
    die("G8 an image origin appears in the index")
print("  G8  text-only: no imagery field, no image reference, no image origin  OK")

# G5 forbidden fields
for key in walk_keys(index["records"]):
    leaf = key.rsplit("/", 1)[-1].lower()
    for bad in FORBIDDEN_KEY_SUBSTRINGS:
        if bad in leaf:
            die("G5 forbidden field %r present at %s" % (bad, key))
print("  G5  no qualification/evidence/features/imagery/score/rank field  OK")

# G6 tiers
tiers = {r["tier"] for r in records if r["type"] == "product"}
if tiers != {"HIGH_CONFIDENCE", "WITH_CAVEAT"}:
    die("G6 product tiers are %r, expected exactly the two literals" % tiers)
# G6 AMENDED 11 October 2026 BY FOUNDER DECISION: TWO DECLARED CORPORA,
# VALIDATED INDEPENDENTLY. The assertion used to compare the whole index
# against the Garden Room universe alone, which a second corpus cannot satisfy
# by construction — it refused the build with
#   "universe {'WITH_CAVEAT': 434, 'HIGH_CONFIDENCE': 139}
#    vs index {'WITH_CAVEAT': 438, 'HIGH_CONFIDENCE': 161}".
# That was the guard working, not failing. It is NOT relaxed into a sum, which
# would let a shortfall in one corpus be masked by a surplus in the other.
# Each corpus is now reconciled against its own emitted records, so Garden
# Room's distribution is still held to the byte it was frozen at and the
# second corpus is held to its own. The index carries no corpus field; the
# partition is computed here from the record ids, so the output schema is
# unchanged.
def _tier_counts(seq, key):
    out = {}
    for x in seq:
        t = key(x)
        out[t] = out.get(t, 0) + 1
    return out

prod_out = [r for r in records if r["type"] == "product"]
gr_out = [r for r in prod_out if r["id"] not in AH_REC_IDS and r["id"] not in WL_REC_IDS]
ah_out = [r for r in prod_out if r["id"] in AH_REC_IDS]
wl_out = [r for r in prod_out if r["id"] in WL_REC_IDS]

gr_src = _tier_counts(rows, lambda r: r.get("qualificationTier"))
gr_idx = _tier_counts(gr_out, lambda r: r["tier"])
if gr_src != gr_idx:
    die("G6 Garden Room tier distribution changed: universe %r vs index %r"
        % (gr_src, gr_idx))

ah_src = _tier_counts(ah_rows, lambda r: r.get("qualificationTier"))
ah_idx = _tier_counts(ah_out, lambda r: r["tier"])
if ah_src != ah_idx:
    die("G6 Additional Home tier distribution changed: corpus %r vs index %r"
        % (ah_src, ah_idx))

wl_src = _tier_counts(wl_rows, lambda r: r.get("qualificationTier"))
wl_idx = _tier_counts(wl_out, lambda r: r["tier"])
if wl_src != wl_idx:
    die("G6 Wellness tier distribution changed: corpus %r vs index %r" % (wl_src, wl_idx))

if len(gr_out) + len(ah_out) + len(wl_out) != len(prod_out):
    die("G6 the corpus partition does not cover every product record")
out_tiers = _tier_counts(prod_out, lambda r: r["tier"])
print("  G6  tier literals carried; per-corpus distributions identical "
      "— garden-room %s, additional-home %s  OK" % (gr_idx, ah_idx))

# G7 price safety
# TWO DECLARED CORPORA, same predicate, applied per record. This read `rows`
# alone, which is the Garden Room corpus — the same single-corpus assumption
# G6 carried, and it refused an Additional Home product that IS price-safe.
# The test itself is unchanged and is NOT relaxed: a price may still appear
# only where its own source record says priceSafeForMatching and the value is
# a real price.
safe_ids = {("prod-" + str(r.get("id") or r.get("productId")))
            for r in rows + ah_rows + wl_rows
            if euro_price(r)}
for r in records:
    if r["type"] == "product" and "price" in r and r["id"] not in safe_ids:
        die("G7 product %r carries a price but is not a price-safe EUR price" % r["id"])
n_safe = sum(1 for r in records if r["type"] == "product" and "price" in r)
print("  G7  price present only where priceSafeForMatching (%d)  OK" % n_safe)

# G7b THE CONVERSE. G7 alone passes when a price is MISSING, which is how the
# float-dropping defect hid. Every price-safe product must CARRY its price: no
# eligible datum may be silently omitted.
emitted = {r["id"] for r in records if r["type"] == "product" and "price" in r}
if emitted != safe_ids:
    missing = sorted(safe_ids - emitted)[:6]
    extra = sorted(emitted - safe_ids)[:6]
    die("G7b price-safe products not carrying a price: %d missing %r / %d unexpected %r"
        % (len(safe_ids - emitted), missing, len(emitted - safe_ids), extra))
print("  G7b every one of the %d price-safe products carries its price  OK" % len(safe_ids))
# G7f (AMENDMENT A5, 10 Nov 2026) "From" only on a shown price, and only where the
# source corpus itself records the price type "Starting From": checked here against
# the corpora read directly, independently of the emitter above.
_explicit_from = set()
for _r in rows + ah_rows + wl_rows:
    if norm_space(_r.get("priceType") or "") == STARTING_FROM:
        _explicit_from.add("prod-" + str(_r.get("id") or _r.get("productId") or ""))
_pf = {r["id"] for r in records if r["type"] == "product" and "pf" in r}
_bad_pf = [r["id"] for r in records if r["type"] == "product" and "pf" in r
           and (r.get("pf") != 1 or "price" not in r or r["id"] not in _explicit_from)]
_missing_pf = [r["id"] for r in records if r["type"] == "product" and "price" in r
               and r["id"] in _explicit_from and "pf" not in r]
if _bad_pf or _missing_pf:
    die("G7f starting-price marks: %d unexplained %r / %d missing %r"
        % (len(_bad_pf), _bad_pf[:3], len(_missing_pf), _missing_pf[:3]))
print("  G7f %d shown prices marked 'From' (explicit Starting From only)  OK" % len(_pf))

# G7c CURRENCY, checked independently of euro_price(): Search formats every price as
# euro, so no product price and no supplier range may come from a record whose own
# currency is anything else. Read straight from the source rows.
_src_cur = {("prod-" + str(r.get("id") or r.get("productId"))): r.get("currency")
            for r in rows + ah_rows + wl_rows}
_bad_cur = [r["id"] for r in records if r["type"] == "product" and "price" in r
            and _src_cur.get(r["id"]) != "EUR"]
if _bad_cur:
    die("G7c a non-EUR price would be shown as euro: %r" % _bad_cur[:6])
_eur_by_org = {}
for r in rows + wl_rows:
    if euro_price(r):
        _eur_by_org.setdefault(norm_space(r.get("organisation")), []).append(r["price"])
for r in records:
    if r["type"] == "supplier" and "priceRange" in r:
        got = _eur_by_org.get(r["name"]) or []
        if not got or r["priceRange"] != [min(got), max(got)]:
            die("G7c supplier %r price range is not its EUR prices: %r" % (r["id"], r["priceRange"]))
_n_nonEUR = sum(1 for r in rows + ah_rows + wl_rows
                if r.get("priceSafeForMatching") and is_price(r.get("price")) and r.get("currency") != "EUR")
print("  G7c every price and supplier range is EUR; %d price-safe non-EUR prices carry no figure  OK" % _n_nonEUR)

# G7d STAGE 3D-D2 — DISCOVERABILITY. A price losing eligibility must never take a
# product out of Search: every product the published index holds must still be
# indexed, unless a separately approved removal names it (none is registered).
# 12 Nov 2026 (founder approval of release candidate bc4ba8c and Atlas writes ISC-1/ISC-2, written and read back):
# Irish Sauna Company's The Aran and The Skellig are no longer listed by the maker (product URLs answer 404,
# absent from its catalogue and site search). Their pricing records are 'Archived' (written 12 Nov 2026), which holds them
# in the wellness universe; these two declared removals let them leave Search. No other removal is registered.
APPROVED_REMOVALS = {"prod-recQszPvHe5Cu7wY5", "prod-reccdnuccLgq8dlqh"}
_prev = subprocess.run(["git", "show", "HEAD:search-index-v1.json"], cwd=ROOT,
                       capture_output=True)
if _prev.returncode == 0 and _prev.stdout:
    _prev_ids = {r["id"] for r in json.loads(_prev.stdout)["records"] if r.get("type") == "product"}
    _now_ids = {r["id"] for r in records if r["type"] == "product"}
    _gone = sorted(_prev_ids - _now_ids - APPROVED_REMOVALS)
    if _gone:
        die("G7d %d previously indexed products would disappear: %r" % (len(_gone), _gone[:6]))
    print("  G7d all %d previously indexed products remain indexed  OK" % len(_prev_ids))
else:
    print("  G7d no published index to compare (first build)  OK")

# G7e STAGE 3D-D2 — EXPIRY AND STATE, checked against the universe independently of
# the emission above: a shown garden figure carries exactly its R-MATCH
# priceFreshUntil and is current today; "nv" only where a price is not eligible
# now; a supplier range expires with its earliest garden price.
_by_pid = {("prod-" + str(r.get("id") or r.get("productId"))): r for r in rows}
for r in records:
    if r["type"] != "product" or r["id"] not in _by_pid:
        continue
    src = _by_pid[r["id"]]
    if "price" in r:
        if r.get("fu") != src.get("priceFreshUntil") or not (src.get("priceFreshUntil") or "") >= PRICE_TODAY \
                or src.get("priceState") != "eligible":
            die("G7e %s carries a figure that is not an eligible, current R-MATCH price" % r["id"])
    elif "fu" in r:
        die("G7e %s carries an expiry without a figure" % r["id"])
    if r.get("ps") not in (None, "nv") or (r.get("ps") == "nv" and ("price" in r or not is_price(src.get("price"))
                                                                   or src.get("priceState") in ("held", "conflicted"))):
        die("G7e %s carries a wrong price state" % r["id"])
_garden_orgs = {norm_space(r.get("organisation")) for r in rows}
for r in records:
    if r["type"] == "supplier" and r["name"] in _garden_orgs:
        fus = [x["priceFreshUntil"] for x in rows if norm_space(x.get("organisation")) == r["name"]
               and euro_price(x) and x.get("priceFreshUntil")]
        if ("priceRange" in r and fus and r.get("fu") != min(fus)) or ("fu" in r and "priceRange" not in r):
            die("G7e supplier %s range expiry is not its earliest garden price" % r["id"])
print("  G7e figures, price states and supplier ranges follow R-MATCH as of %s  OK" % PRICE_TODAY)

# G9 caveats
src_cav = sum(1 for r in rows if r.get("noPublishedIrishRoute"))
out_cav = sum(1 for r in records
              if r["type"] == "product" and "no-published-irish-route" in r["caveats"])
if src_cav != out_cav:
    die("G9 noPublishedIrishRoute: universe %d, index %d" % (src_cav, out_cav))
print("  G9  noPublishedIrishRoute caveat on all %d products, %d suppliers  OK"
      % (out_cav, sum(1 for s in sup_recs if s["caveats"])))

# G10 performance budget (A4) — PERFORMANCE guards, never a corpus ceiling
raw_bytes = out_text.encode("utf-8")
size = len(raw_bytes)
gz = len(gzip.compress(raw_bytes, compresslevel=9, mtime=0))
nrec = len(index["records"])
NOT_A_CEILING = ("THESE GUARDS ARE NOT A CORPUS CEILING: no eligible record may be omitted, "
                 "truncated or suppressed to fit. THE BUILD FAILS and the architecture is "
                 "reconsidered (Option C, contract Amendment A4). Do not reduce the corpus.")
print("  G10a compressed %d bytes (%.1f KB gzip-9) against the %d KB guard"
      % (gz, gz / 1024, GZIP_GUARD // 1024))
print("  G10b uncompressed %d bytes (%.1f KB) against the %d KB guard"
      % (size, size / 1024, RAW_GUARD // 1024))
print("  G10c %d searchable records against the %d-record guard" % (nrec, RECORD_GUARD))
if gz > GZIP_GUARD:
    die("G10a the complete governed corpus compresses to %.1f KB, over the %d KB download guard. %s"
        % (gz / 1024, GZIP_GUARD // 1024, NOT_A_CEILING))
if size > RAW_GUARD:
    die("G10b the complete governed corpus is %.1f KB uncompressed, over the %d KB guard. %s"
        % (size / 1024, RAW_GUARD // 1024, NOT_A_CEILING))
if nrec > RECORD_GUARD:
    die("G10c the complete governed corpus has %d searchable records, over the %d-record guard. %s"
        % (nrec, RECORD_GUARD, NOT_A_CEILING))
if nrec >= WARN_RECORDS:
    print("  WARNING A4 early warning: %d searchable records (trigger %d). Plan Option C." % (nrec, WARN_RECORDS))
if gz >= WARN_GZIP:
    print("  WARNING A4 early warning: %.1f KB compressed (trigger %d KB). Plan Option C." % (gz / 1024, WARN_GZIP // 1024))

# G15 supplier information records: possibility shape only, own page only
for r in info_recs:
    if set(r) != ALLOWED_FIELDS["possibility"]:
        die("G15 %r carries fields %r beyond the possibility shape" % (r["id"], sorted(r)))
    if r["route"].startswith("your-plot.html") or "?" in r["route"]:
        die("G15 %r must route to its own page, never to Results / My Plot" % r["id"])
    if not r["id"].startswith("info-"):
        die("G15 %r must carry the info- prefix" % r["id"])
# G15b (SEO-GR5b): a published supplier profile is described, never rated. Its title
# says what the result opens; its text carries no price, figure or endorsement.
PROFILE_WORDS_REFUSED = ("recommend", "verified", "approved", "partner", "endorse", "best",
                         "top ", "trusted", "featured", "preferred", "commission", "referral",
                         "discount", "saving", "offer", "rated", "award")
for r in info_recs:
    if r["route"] not in SUPPLIER_PROFILE_PAGES:
        continue
    if not r["title"].startswith("Supplier profile: "):
        die("G15b %r must say plainly that it opens a supplier profile" % r["id"])
    txt = (r["title"] + " " + r["standfirst"]).lower()
    if re.search(r"[\u20ac\u00a3$%]", txt) or re.search(r"\d", r["standfirst"]):
        die("G15b %r carries a price or figure; a profile record states none" % r["id"])
    for w in PROFILE_WORDS_REFUSED:
        if w in txt:
            die("G15b %r carries endorsement or commercial wording: %r" % (r["id"], w.strip()))
if set(SUPPLIER_PROFILE_PAGES) & set(SUPPLIER_INFO_PAGES):
    die("G15b a page is declared both as supplier information and as a supplier profile")
print("  G15b %d supplier profile record(s): named as profiles, no price, figure or endorsement  OK"
      % sum(1 for r in info_recs if r["route"] in SUPPLIER_PROFILE_PAGES))
ids_seen = [r["id"] for r in records]
if len(ids_seen) != len(set(ids_seen)):
    die("G15 duplicate record id in the index")
print("  G15 %d supplier information record(s): possibility shape, own page, "
      "no product fields  OK" % len(info_recs))

# G12 routes exist
for r in records:
    if eff_route(r) is None:
        continue
    if not (ROOT / page_of(eff_route(r))).exists():
        die("G12 record %r routes to %r, which does not exist" % (r["id"], eff_route(r)))
print("  G12 every route resolves to a file that exists  OK")

# =========================== R1-R4 · THE ROUTING ASSERTIONS =================
# G12 proved only that a route's FILE EXISTS. That is precisely what let the
# Eircode defect ship: "your-plot.html" exists, and is the wrong place. These
# assert that a route reaches the ENTITY the result claims it reaches.
prod_ids = {("prod-" + str(r.get("id") or r.get("productId"))) for r in rows}

TPL = index["routes"]["product"]
if not re.fullmatch(re.escape(PRODUCT_HOST) + r"\?product=\{id\}", TPL):
    die("R1 the product route template is %r, not the governed deep-link shape" % TPL)
# THE ONE PERMITTED PER-RECORD ROUTE (14 Oct 2026). A wellness product has no
# PlotNua product page; its route must be Garden Retreat's maker explorer, and
# that page's explorer configuration must list this exact id. Anything else
# carrying a route still fails.
_wl_listed = set()
if WL_REC_IDS:
    _gr_src = (ROOT / WL_PAGE).read_text(encoding="utf-8")
    _m = re.search(r'<script type="application/json" class="pn-mx-config" id="mx-data">(.*?)</script>',
                   _gr_src, re.S)
    if not _m:
        die("R1 %s carries no maker-explorer configuration to route wellness products to" % WL_PAGE)
    _cfg = json.loads(_m.group(1).replace("<\\/", "</"))
    _wl_listed = {"prod-" + p[0] for t in _cfg["tabs"] for mk in t["makers"] for p in mk["p"]}
if set(index["routes"]) != {"product", WL_TEMPLATE_KEY} or index["routes"][WL_TEMPLATE_KEY] != WL_TEMPLATE:
    die("R1 the envelope route templates are %r, not exactly the governed product and "
        "wellness templates (amendment A1)" % index["routes"])
for r in records:
    if r["type"] != "product":
        continue
    if "route" in r:
        die("R1 product %r carries a per-record route; since amendment A1 every product "
            "composes from an envelope template" % r["id"])
    if (r["id"] in WL_REC_IDS) != (r.get("rt") == WL_TEMPLATE_KEY):
        die("R1 product %r: a wellness product must name the wellness template, and "
            "nothing else may" % r["id"])
    if "rt" in r:
        if eff_route(r) != wl_route(r["id"][5:]):
            die("R1 wellness product %r composes to %r, not its own explorer entry"
                % (r["id"], eff_route(r)))
        if r["id"] not in _wl_listed:
            die("R1 wellness product %r routes to %s, which does not list it"
                % (r["id"], WL_ROUTE))
        continue
    rid = r["id"][5:] if r["id"].startswith("prod-") else ""
    if not re.fullmatch(r"rec[A-Za-z0-9]{14,17}", rid):
        die("R1 product %r has no governed record id to compose a route from"
            % r["id"])
    # THE ASSERTION G12 COULD NOT MAKE: compose the real URL and prove it
    # reaches THIS product and no other.
    url = TPL.replace("{id}", rid)
    if page_of(url) != PRODUCT_HOST or ("prod-" + url.split("product=")[1]) != r["id"]:
        die("R1 product %r composes to %r, which does not reach it" % (r["id"], url))
print("  R1  %d products compose to %s?product=<own governed id>; %d wellness "
      "products route to %s (#p-<own id>), which lists each one  OK"
      % (sum(1 for r in records if r["type"] == "product") - len(WL_REC_IDS),
         PRODUCT_HOST, len(WL_REC_IDS), WL_ROUTE))

for r in records:
    if r["type"] != "supplier":
        continue
    if "route" in r:
        die("R2 supplier %r carries a route; suppliers expand inside Search and "
            "must not be navigable (D-7)" % r["id"])
    if "productIds" in r:
        die("R2 supplier %r carries productIds; its products are derived from the "
            "product records at runtime" % r["id"])
print("  R2  all %d suppliers have NO route and only real productIds  OK"
      % sum(1 for r in records if r["type"] == "supplier"))

# R3 every supplier's expansion resolves to indexed products, and its stated
# productCount matches exactly what expansion will show — so the count on the
# control cannot promise more than the expansion delivers.
by_org_idx = {}
for r in records:
    if r["type"] == "product":
        by_org_idx.setdefault(r["organisation"], []).append(r["id"])
for r in records:
    if r["type"] != "supplier":
        continue
    got = by_org_idx.get(r["name"], [])
    if not got:
        die("R3 supplier %r expands to NOTHING in the index" % r["name"])
    if len(got) != r["productCount"]:
        die("R3 supplier %r states productCount=%d but expansion yields %d — the "
            "control must not promise more than it delivers"
            % (r["name"], r["productCount"], len(got)))
print("  R3  all %d suppliers expand to exactly their stated product count  OK"
      % sum(1 for r in records if r["type"] == "supplier"))

link_ids = {r["id"][5:] for r in records if r["type"] == "product" and "route" not in r and "rt" not in r}
# TWO DECLARED CORPORA. This read `rows` alone — the same single-corpus
# assumption G6 and G7 carried — and refused four Additional Home ids that ARE
# governed, just governed by the second universe. The assertion is unchanged
# and is NOT relaxed: every deep link must still resolve to a real record id
# in a declared corpus, and an id in neither still fails.
universe_ids = {str(r.get("id") or r.get("productId")) for r in rows + ah_rows + wl_rows}
if not link_ids <= universe_ids:
    die("R4 a deep link points at an id outside the governed universe: %r"
        % sorted(link_ids - universe_ids)[:4])
print("  R4  %d deep links, every id present in the governed universe  OK"
      % len(link_ids))

ent = re.findall(r"&[a-zA-Z][a-zA-Z0-9]{1,8};|&#x?[0-9a-fA-F]+;", out_text)
if ent:
    import collections as _c
    die("G14 HTML entities survive in the index: %r. They render as literal text "
        "('&mdash;', 'm&sup2;'), which was the founder's release blocker."
        % _c.Counter(ent).most_common(6))
print("  G14 no HTML entity survives anywhere in the index  OK")

# G13 CATCH-ALL — runs last so specific guards win
for r in records:
    t = r.get("type")
    if t not in ALLOWED_FIELDS:
        die("G13 record %r has undeclared type %r" % (r.get("id"), t))
    extra = set(r.keys()) - ALLOWED_FIELDS[t]
    if extra:
        die("G13 record %r (%s) carries undeclared field(s) %r" % (r["id"], t, sorted(extra)))
    # Only possibilities and journeys carry a per-record route now. Products
    # compose theirs from routes.product (the size guard forced that; see
    # ALLOWED_FIELDS), and suppliers have no route at all (D-7).
    required = {"id", "type", "route"} if t in ("possibility", "journey") \
        else {"id", "type"}
    missing = required - set(r.keys())
    if missing:
        die("G13 record %r is missing %r" % (r.get("id"), sorted(missing)))
if set(index.keys()) != {"schema", "version", "generated", "sourceCommit",
                         "sourceUniverseSha256",
                         # The second declared corpus is RECORDED, not pinned,
                         # so any index can be traced to the Additional Home
                         # universe that produced it. Declared here because
                         # G13 is a closed-envelope guard and an undeclared
                         # key must fail — which it did, correctly.
                         "sourceAdditionalHomeSha256",
                         "sourceWellnessSha256",
                         "synonymMapVersion", "counts",
                         "routes", "aliases", "records"}:
    die("G13 the envelope carries undeclared keys: %r" % sorted(index.keys()))
print("  G13 catch-all (LAST): nothing outside the four declared types  OK")

print("\n  14 guards passed. counts=%r" % counts)

if CHECK:
    print("  --check: nothing written.\n")
    sys.exit(0)

OUT.write_text(out_text, encoding="utf-8")
print("  WROTE %s  %s  %d bytes\n" % (OUT.name, sha(out_text)[:16], size))
