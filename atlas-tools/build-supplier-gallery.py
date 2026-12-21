#!/usr/bin/env python3
"""
PLOTNUA - PREMIUM SUPPLIER GALLERY - bounded page builder (v1.1)
Design approved by founder 30 Oct 2026 (prototype v0.2). Garden Retreat live
since 30 Oct 2026 (aca0556). Living in the Garden added 30 Oct 2026 (founder
decisions D1-D5, implementation approved; production needs separate approval).

ONE COMPONENT, PER-DISCOVERY CONFIGURATION (DISCOVERIES below). For each page the
builder writes ONE marker-delimited region directly before the Maker Explorer
(which it never touches); the stylesheet sits inside that region so it never
blocks the Discovery's first render. Everything is read, nothing typed:

  1. the page's LIVE maker-explorer config (<script id="mx-data">) -> which makers,
     their published products by category, websites, lead image, commercial offers;
  2. the IMAGE AUTHORITY configured for that page:
       "approved_assets" (Garden Retreat): image-rights-records.json, PUBLISHABLE
           record, APPROVED asset, exact URL enumerated, required credit; plus any
           approved_delivery_variants recorded against that exact asset;
       "universe" (Living in the Garden): the SAME governed image the page's Maker
           Explorer already publishes - an `imagery`/`imagerySet` block in
           garden-room-recommendation-universe-v1.json (written only by
           apply_authorised_imagery.py), inside the block's permitted prefix, under
           a live grant in image-rights-manifest.json whose required credit matches.
           This is the rule build-maker-explorer.py guard G3 already enforces;
  3. <page>.editorial.json -> PlotNua's own wording and evidence for any location;
  4. discovery-headings.json -> the per-Discovery heading and introduction.

Directory modes: "full" (Garden Retreat: A-Z <details> directory of every maker);
"explorer" (Living in the Garden, founder D3: no duplicate directory; "View all"
goes to the page's existing Maker Explorer).

Usage:  python3 atlas-tools/build-supplier-gallery.py                    apply all (idempotent)
        python3 atlas-tools/build-supplier-gallery.py --check            verify all, write nothing
        python3 atlas-tools/build-supplier-gallery.py --remove PAGE      take one gallery out again
"""
import html, json, re, sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "atlas-tools" / "supplier-gallery"
RIGHTS = ROOT / "image-rights-records.json"
MANIFEST = ROOT / "image-rights-manifest.json"
UNIVERSE = ROOT / "garden-room-recommendation-universe-v1.json"
HEADINGS = DATA / "discovery-headings.json"
# DISCOVERY TWO-OPTION COMPONENT (founder approval, 2 Nov 2026: Living in the Garden pilot).
# Optional, per Discovery: rendered beneath the heading and figures, above the carousel,
# only for a Discovery listed in this file. A Discovery not listed renders byte-identically.
TWO_OPTION = ROOT / "atlas-tools" / "discovery-two-option" / "two-option.json"
TWO_OPTION_CSS = "assets/components/pn-two-option.css?v=1"

DISCOVERIES = {
    "discovery-garden-retreat.html": {
        "editorial": "garden-retreat.editorial.json",
        "authority": "approved_assets",
        # CONSOLIDATION (founder approval 31 Oct 2026, preview only): was "full". The
        # A-Z directory duplicated the Maker Explorer below; "View all" now goes there,
        # the explorer's A-Z index is the no-JavaScript route, and every maker's own
        # website stays one click away in the websites row ("websites").
        "directory": "explorer",
        "unified": True, "websites": True, "transition": "rule",
        "asset_v": "2",
        # Arctic Wellness (founder brief, 10 Nov 2026): one Maker Showcase card under the carousel,
        # as on Living in the Garden (atlas-tools/build-showcase-cards.py, "embed"). Carousel unchanged.
        "showcase_cards": True,
        "tabs": {"saunas": ("sauna", "saunas"), "hotTubs": ("hot tub", "hot tubs"), "coldPlunges": ("cold plunge", "cold plunges")},
        "nouns": {"saunas": "outdoor saunas", "hotTubs": "hot tubs", "coldPlunges": "cold plunges"},
    },
}

H_START, H_END = "<!-- PN-SUPPLIER-GALLERY:HEAD v1 · atlas-tools/build-supplier-gallery.py · do not hand-edit -->", "<!-- /PN-SUPPLIER-GALLERY:HEAD -->"
B_START, B_END = "<!-- PN-SUPPLIER-GALLERY v1 · Premium Supplier Gallery (founder design approval 30 Oct 2026) · built by atlas-tools/build-supplier-gallery.py from the Maker Explorer config below and image-rights-records.json · do not hand-edit -->", "<!-- /PN-SUPPLIER-GALLERY -->"
ANCHOR = "  <!-- 6c · PLOTNUA-MAKER-EXPLORER-V1"
HEAD_ANCHOR = '<link rel="stylesheet" href="maker-explorer.css">'
EXPLORER_ID = "explore-makers"

# RETIRED (21 Dec 2026, founder instruction, overhaul in draft): Living in the Garden's supplier gallery is replaced by
# the on-page gallery (one large tile per maker, a range per maker; showcase pages linked under it). Its configuration is
# kept, unused, for the record; --check refuses if a supplier gallery comes back on the page unconfigured.
RETIRED = {
    "discovery-living-in-the-garden.html": {
        "editorial": "living-in-the-garden.editorial.json",
        "authority": "universe",
        "directory": "explorer",
        "unified": True,      # consolidation, 31 Oct 2026 (see Garden Retreat)
        # ONE SUPPLIER SECTION (founder approval, 4 Nov 2026): the Maker Showcase cards render
        # inside this gallery, under the carousel (atlas-tools/build-showcase-cards.py, "embed").
        "showcase_cards": True,
        "asset_v": "4", "mobile_fit": "tight",
        # founder decision 30 Oct 2026 (Option B): a hairline rule and a tighter top
        # where the gallery hands over to "Explore makers and products". This page only.
        "transition": "rule",
        "tabs": {"gardenRooms": ("garden room", "garden rooms"), "gardenHomes": ("garden home", "garden homes")},
        "nouns": {"gardenRooms": "garden rooms", "gardenHomes": "garden homes"},
    },
}

LIVE_GRANTS = {"Granted — Founder Confirmed", "Granted with Conditions — Founder Confirmed",
               "Granted — Supplier Confirmed (one-click)"}

E = lambda s: html.escape(str(s), quote=True)
norm = lambda s: re.sub(r"[^0-9a-z]", "", s.casefold())

# Candidate mount shapes. The builder picks the one that shows the featured
# images LARGEST on average (whole image always visible, never cropped).
MOUNTS = [(1, 1), (5, 6), (4, 5), (3, 4), (2, 3)]

ARROW_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
ARROW_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
EXT = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 3h7v7M13 3L4 12"/></svg>'
NEWTAB = '<span class="pn-sg-vh"> (opens in a new tab)</span>'

D = None          # the Discovery being built (an entry of DISCOVERIES)
VARIANTS = {}


def load_explorer(page_path):
    s = page_path.read_text(encoding="utf-8")
    m = re.search(r'<script type="application/json" class="pn-mx-config" id="mx-data">(.*?)</script>', s, re.S)
    if not m:
        sys.exit(f"FAIL: {page_path.name}: explorer config not found")
    return json.loads(m.group(1))


def approved_index():
    """URL -> (org name, record, asset) for every APPROVED asset of a PUBLISHABLE grant.
    Also VARIANTS[url-of-asset] -> the approved delivery variant for it, if any."""
    idx = {}
    VARIANTS.clear()
    for r in json.loads(RIGHTS.read_text(encoding="utf-8"))["records"]:
        if not r.get("permission_outcome", "").startswith("Granted"):
            continue
        if r.get("public_visibility") != "PUBLISHABLE" or r.get("asset_approval_state") != "APPROVED":
            continue
        for a in r.get("approved_assets") or []:
            idx[a["url"]] = (r["organisation_name"], r, a)
        for v in r.get("approved_delivery_variants") or []:
            if v.get("of") in idx and idx[v["of"]][1] is r and v.get("url", "").startswith(v["of"]):
                VARIANTS[v["of"]] = v
            else:
                sys.exit(f"FAIL: {r['organisation_name']}: delivery variant not tied to one of its own approved assets")
    return idx


def grant_covers(g, url):
    """The publish-time gate's own rule: permitted domain, or a declared host + path prefix."""
    u = urlparse(url)
    host = u.netloc.lower()
    dom = (g.get("permitted_domain") or "").lower()
    if dom and (host == dom or host.endswith("." + dom)):
        return True
    return any(host == d["host"] and u.path.startswith(d["path_prefix"]) for d in g.get("permitted_delivery_hosts") or [])


def universe_index():
    """URL -> (supplier, block, grant) for every governed garden-room image under a live grant."""
    grants = {r["organisation_name"].casefold(): r for r in json.loads(MANIFEST.read_text(encoding="utf-8"))["rows"]
              if r.get("permission_outcome") in LIVE_GRANTS and not r.get("withdrawal_effective_at")}
    u = json.loads(UNIVERSE.read_text(encoding="utf-8"))
    idx = {}
    for p in (u["products"] if isinstance(u, dict) else u):
        for b in (p.get("imagerySet") or ([p["imagery"]] if p.get("imagery") else [])):
            g = grants.get((b.get("supplier") or "").casefold())
            if not g or not b.get("url", "").startswith(b.get("permittedPrefix") or "\0"):
                continue
            # The credit is the grant's required credit, or -- for the exact files a
            # scoped clearance lists -- that clearance's own credit (Powersheds,
            # 2 Dec 2026: "Photo: Powersheds"). Re-read here, not trusted from the block.
            sc = [v.get("photo_credit") for v in g.values() if isinstance(v, dict) and v.get("photo_credit")
                  and isinstance(v.get("files"), list)
                  and any(isinstance(f, dict) and f.get("url") == b["url"] for f in v["files"])]
            if not grant_covers(g, b["url"]) or b.get("credit") != (sc[0] if sc else g.get("required_credit")):
                continue
            idx[b["url"]] = (b["supplier"], b, g)
    return idx


def collect(page_path, ed):
    cfg = load_explorer(page_path)
    auth = approved_index() if D["authority"] == "approved_assets" else universe_index()
    makers, live_imgs = {}, {}
    for tab in cfg["tabs"]:
        key = tab["key"]
        for m in tab["makers"]:
            rec = makers.setdefault(m["m"], {"name": m["m"], "products": {}, "cats": {}, "sites": set(), "lead": None, "offer": None})
            for p in m["p"]:
                rec["products"][p[0]] = True
                rec["cats"][key] = rec["cats"].get(key, 0) + 1
                if len(p) > 5 and isinstance(p[5], dict):
                    if p[5].get("site"):
                        rec["sites"].add(p[5]["site"])
                    for i in p[5].get("img") or []:
                        live_imgs[i["src"]] = i
            if m.get("l"):
                live_imgs[m["l"]["src"]] = m["l"]
                rec["lead"] = rec["lead"] or m["l"]
            if m.get("o"):
                rec["offer"] = True

    out = []
    for name in sorted(makers, key=lambda n: n.casefold()):
        rec = makers[name]
        e = ed["makers"].get(name, {})
        cats = [(D["tabs"][k][1] if n != 1 else D["tabs"][k][0], n) for k, n in rec["cats"].items()]
        site = sorted(rec["sites"])[0] if rec["sites"] else None

        src = e.get("image") or (rec["lead"] or {}).get("src")
        image = None
        if src and D["authority"] == "approved_assets":
            hit = auth.get(src)
            if e.get("image") and (not hit or hit[0] != name):
                sys.exit(f"FAIL: editorial image for {name} is not an approved asset of its own publishable grant")
            live = live_imgs.get(src)
            if hit and hit[0] == name and live and live.get("credit") == hit[1].get("required_credit"):
                image = {"src": src, "alt": live["alt"], "kind": live["kind"], "w": live["w"], "h": live["h"],
                         "credit": live["credit"], "creditHref": live["creditHref"], "asset": src}
                v = VARIANTS.get(src)
                if v:   # approved smaller delivery of the same frame
                    if abs(v["width"] / v["height"] - live["w"] / live["h"]) > 0.005:
                        sys.exit(f"FAIL: {name}: delivery variant is not the same frame")
                    image.update(src=v["url"], w=v["width"], h=v["height"])
            elif e.get("image"):
                sys.exit(f"FAIL: {name}: chosen image has no live alt/dimensions/credit to reuse")
        elif src and D["authority"] == "universe":
            if e.get("image"):
                sys.exit(f"FAIL: {name}: no image choice is permitted on this Discovery (founder D4)")
            hit = auth.get(src)
            live = live_imgs.get(src)
            if hit and norm(hit[0]) == norm(name) and live and live.get("credit") == hit[1]["credit"]:
                b, g = hit[1], hit[2]
                href = b.get("linkBack") or live.get("creditHref") or f"https://{g['permitted_domain']}/"
                if e.get("link"):   # editorial correction of an unreachable host; must stay on the granted domain
                    u, dom = urlparse(e["link"]), (g.get("permitted_domain") or "").lower()
                    host = (u.hostname or "").lower()
                    if u.scheme != "https" or not dom or not (host == dom or host.endswith("." + dom)):
                        sys.exit(f"FAIL: {name}: editorial link {e['link']} is not https on the granted domain {dom}")
                    href = e["link"]
                image = {"src": src, "alt": live["alt"], "kind": live["kind"], "w": live["w"], "h": live["h"],
                         "credit": live["credit"], "creditHref": href, "asset": src}
                site = site or urlparse(href).netloc
        explore = image["creditHref"] if image else (f"https://{site}/" if site else None)
        desc = e.get("description") or (join([D["nouns"][k] for k in rec["cats"]]) + ".")
        rel = ed.get("relationships", {}).get(name)
        if rec["offer"] and not rel:
            sys.exit(f"FAIL: {name} has a commercial offer in the live config but no disclosure in the editorial file")
        out.append({
            "name": name,
            "description": desc,
            "base": e.get("base"),
            "categories": [{"label": c, "count": n} for c, n in cats],
            "productCount": len(rec["products"]),
            "site": site,
            "explore": explore,
            "image": image,
            "logo": None,                 # no logo permission is recorded for any supplier
            "placement": "editorial",     # 'sponsored' is reserved; none exist
            "relationship": rel,
            # founder hold (30 Oct 2026): configured and licensed, but not featured until the
            # supplier's private preview is complete. Removing "featureHold" re-activates it.
            "held": bool(e.get("featureHold")),
        })
    show = showcase_makers(ed)
    listed = {x["name"]: x for x in out}
    for sm in show:
        cur = listed.get(sm["name"])
        if cur is None:
            out.append(sm)
            continue
        # EXPLORER MAKER WITH A SHOWCASE (founder brief, 4 Nov 2026: Gardenhouse24 on Living in the
        # Garden). Allowed ONLY where the explorer gives the maker no governed image, so it never
        # replaces a licensed image (founder D4). Its products, counts and listing are untouched;
        # the card gains the showcase image and links to the maker's PlotNua showcase page.
        if cur["image"] or cur["held"] or cur["relationship"]:
            sys.exit(f"FAIL: showcase maker {sm['name']} already has a governed image, a hold or a disclosure on this page")
        cur.update(image=sm["image"], explore=sm["explore"], internal=True, description=sm["description"])
    return sorted(out, key=lambda x: x["name"].casefold())


def showcase_makers(ed):
    """SHOWCASE MAKERS (founder publication decision, 3 Nov 2026: The Mobile Pods on Living in
    the Garden; extended 4 Nov 2026 for Gardenhouse24 on Garden Retreat and Living in the Garden).
    A maker featured in the gallery BEFORE its products (or their images) are in the page's Maker
    Explorer. An explorer maker may carry one only when the explorer gives it no governed image. Opt-in per editorial file; a Discovery without "showcaseMakers" renders exactly as
    before. Each card: one image under a LIVE manifest grant (permitted domain, exact required
    credit), credit linked on that domain, and an "Explore supplier" link to the maker's own
    PlotNua showcase page (same tab, must exist), so no untracked off-site button is added."""
    sm = ed.get("showcaseMakers") or {}
    if not sm:
        return []
    grants = {r["organisation_name"]: r for r in json.loads(MANIFEST.read_text(encoding="utf-8"))["rows"]
              if r.get("permission_outcome") in LIVE_GRANTS and not r.get("withdrawal_effective_at")}
    res = []
    for name, e in sorted(sm.items()):
        g = grants.get(name)
        img = e["image"]
        if not g or not grant_covers(g, img["src"]) or not img["src"].startswith("https://"):
            sys.exit(f"FAIL: showcase maker {name}: image is not under a live grant on its permitted domain")
        if img.get("credit") != g.get("required_credit"):
            sys.exit(f"FAIL: showcase maker {name}: credit differs from the grant's required credit")
        host = (urlparse(img["creditHref"]).hostname or "").lower()
        dom = g["permitted_domain"].lower()
        if not (host == dom or host.endswith("." + dom)):
            sys.exit(f"FAIL: showcase maker {name}: credit link is off the granted domain")
        page = e["page"]
        if page.startswith(("http:", "https:", "/")) or page.endswith("-preview.html") or not (ROOT / page).is_file():
            sys.exit(f"FAIL: showcase maker {name}: showcase page {page} is not an existing PlotNua page")
        res.append({"name": name, "description": e["description"], "base": None,
                    "categories": [], "productCount": 0, "site": "PlotNua", "explore": page, "internal": True,
                    "image": {"src": img["src"], "alt": img["alt"], "kind": img["kind"], "w": img["w"], "h": img["h"],
                              "credit": img["credit"], "creditHref": img["creditHref"], "asset": img["src"]},
                    "logo": None, "placement": "editorial", "relationship": None, "held": False})
    return res


def join(words):
    words = [w[0].upper() + w[1:] if i == 0 else w for i, w in enumerate(words)]
    return words[0] if len(words) == 1 else ", ".join(words[:-1]) + " and " + words[-1]


def best_mount(images):
    """The mount shape that shows the featured images largest on average (contain, no crop)."""
    def fill(mw, mh, w, h):
        r, m = w / h, mw / mh
        return (r / m) if r < m else (m / r)   # share of the mount's area the image covers
    return max(MOUNTS, key=lambda m: (sum(fill(m[0], m[1], i["w"], i["h"]) for i in images), m == (1, 1)))


def tags_html(s):
    t = []
    if s["placement"] == "sponsored":
        t.append('<span class="pn-sg-tag pn-sg-tag--sponsored">Sponsored</span>')
    if s["relationship"]:
        t.append(f'<span class="pn-sg-tag pn-sg-tag--rel">{E(s["relationship"]["label"])}</span>')
    return f'<div class="pn-sg-tags">{"".join(t)}</div>' if t else ""


def credit_html(img):
    return (f'<p class="pn-sg-cap"><span class="pn-sg-kind">{E(img["kind"])}</span>'
            f'<a href="{E(img["creditHref"])}" rel="noopener noreferrer" target="_blank">{E(img["credit"])}{NEWTAB}</a></p>')


def cta_html(s, compact=False):
    if not s["explore"]:
        return ""
    if s.get("internal"):   # showcase maker: PlotNua's own page, same tab
        return (f'<p class="pn-sg-cta"><a href="{E(s["explore"])}" aria-label="Explore {E(s["name"])} on PlotNua">'
                f'<span>Explore supplier</span><span aria-hidden="true"> &rarr;</span></a></p>')
    return (f'<p class="pn-sg-cta"><a href="{E(s["explore"])}" rel="noopener noreferrer" target="_blank" '
            f'aria-label="Explore {E(s["name"])} on {E(s["site"] or "its website")} (opens in a new tab)">'
            f'<span>{"Visit website" if compact else "Explore supplier"}</span>{EXT}</a></p>')


def img_tag(img, first):
    prio = ' fetchpriority="high"' if first else ""
    return (f'<img src="{E(img["src"])}" alt="{E(img["alt"])}" width="{img["w"]}" height="{img["h"]}" '
            f'loading="{"eager" if first else "lazy"}"{prio} decoding="async" referrerpolicy="no-referrer">')


def featured_card(s, first):
    """Focused: photograph, name, short description, verified location, Explore. Credit and labels kept."""
    img = s["image"]
    base = (f'<p class="pn-sg-loc"><b>{E(s["base"]["label"])}</b> {E(s["base"]["text"])}</p>') if s["base"] else ""
    rel = f'<p class="pn-sg-rel">{E(s["relationship"]["detail"])}</p>' if s["relationship"] else ""
    return (f'<article class="pn-sg-card" aria-label="{E(s["name"])}">'
            f'<figure class="pn-sg-fig"><div class="pn-sg-mount">{img_tag(img, first)}</div>'
            f'<figcaption>{credit_html(img)}</figcaption></figure>'
            f'<div class="pn-sg-body">{tags_html(s)}<h3 class="pn-sg-name">{E(s["name"])}</h3>'
            f'<p class="pn-sg-desc">{E(s["description"])}</p>{base}{rel}{cta_html(s)}</div></article>')


def index_entry(s):
    """Directory entry. Licensed image -> small mounted thumbnail with its credit.
    No licensed image -> a typographic entry: no frame, no placeholder, no invented visual."""
    img = s["image"]
    media = (f'<figure class="pn-sg-thumb"><div class="pn-sg-mount">{img_tag(img, False)}</div></figure>') if img else ""
    facts = []
    if s["base"]:
        facts.append(f'<div><dt>{E(s["base"]["label"])}</dt><dd>{E(s["base"]["text"])}</dd></div>')
    facts.append('<div><dt>On PlotNua</dt><dd>' + ", ".join(f'{c["count"]} {E(c["label"])}' for c in s["categories"]) + '</dd></div>')
    if s["site"]:
        facts.append(f'<div><dt>Website</dt><dd>{E(s["site"])}</dd></div>')
    rel = f'<p class="pn-sg-rel">{E(s["relationship"]["detail"])}</p>' if s["relationship"] else ""
    cap = credit_html(img) if img else ""
    return (f'<article class="pn-sg-entry{" has-img" if img else " is-text"}" aria-label="{E(s["name"])}">{media}'
            f'<div class="pn-sg-entry-body">{tags_html(s)}<h4 class="pn-sg-name">{E(s["name"])}</h4>'
            f'<p class="pn-sg-desc">{E(s["description"])}</p><dl class="pn-sg-facts">{"".join(facts)}</dl>'
            f'{rel}{cap}{cta_html(s, compact=True)}</div></article>')


def figures_html(cfg):
    """UNIFIED SECTION (31 Oct 2026): the headline figures the Maker Explorer below
    computed and proved (its guard G1), shown once, here. Never computed here."""
    hl = cfg.get("headline")
    if not hl:
        sys.exit("FAIL: unified section, but the Maker Explorer config carries no headline figures")
    items = "".join(f'<li><span class="pn-sg-fig">{int(n)}</span><span class="pn-sg-fig-l">{E(lab)}</span></li>' for n, lab in hl)
    return f'\n        <ul class="pn-sg-figs" role="list" aria-label="On PlotNua in this Discovery">{items}</ul>'


def websites_html(sup):
    """Every maker's own website, A to Z: the same link, built by the same rule, as the
    former directory entry's "Visit website". A relationship is labelled beside the name."""
    li = []
    for s in sup:
        if not s["explore"] or s.get("internal"):   # a showcase maker's link is PlotNua's own page
            continue
        rel = (f' <span class="pn-sg-sites-rel">{E(s["relationship"]["label"])}</span>') if s["relationship"] else ""
        li.append(f'<li><a href="{E(s["explore"])}" rel="noopener noreferrer" target="_blank" '
                  f'aria-label="{E(s["name"])} on {E(s["site"] or "its website")} (opens in a new tab)">'
                  f'<span>{E(s["name"])}</span>{EXT}</a>{rel}</li>')
    return (f'\n  <div class="pn-sg-wrap"><div class="pn-sg-sites"><p class="pn-sg-sites-h" id="sg-sites-h">Makers&rsquo; own websites</p>'
            f'<ul role="list" aria-labelledby="sg-sites-h">{"".join(li)}</ul></div></div>')


def gallery(ed, head, sup, cfg=None):
    for s in sup:
        if s["held"] and not s["image"]:
            sys.exit(f"FAIL: {s['name']}: a feature hold is set on a maker with no authorised image")
    featured = [s for s in sup if s["image"] and not s["held"]][: ed["featuredMax"]]
    mw, mh = best_mount([s["image"] for s in featured]) if featured else (1, 1)
    total = len(sup)
    more = total > len(featured)
    explorer_mode = D["directory"] == "explorer"
    # all lazy in the page: the gallery sits below the fold, and must never compete with the
    # Discovery's hero image; the JS promotes the first card only if it starts near the screen
    items = "".join(f'<li data-sg-placement="{s["placement"]}">{featured_card(s, False)}</li>' for s in featured)
    if explorer_mode:
        # founder D3: no duplicate directory; "View all" goes to the page's own Maker Explorer
        jump = lambda label: (f'<a class="pn-sg-all" href="#{EXPLORER_ID}" data-sg-jump>'
                              f'<span data-sg-label>{label}</span></a>')
        # No maker count here: the explorer below states its own figures, and a second,
        # differently-scoped number beside them would confuse (verified 30 Oct 2026).
        if more:
            items += (f'<li data-sg-end><div class="pn-sg-card pn-sg-card--end">'
                      f'<p class="pn-sg-end-t">{E(head["endLine"])}</p>{jump("View all suppliers")}</div></li>')
        # founder refinement 31 Oct 2026 (consolidation release): no "View all" beside the
        # header figures; the closing directory card keeps the only link to the explorer.
        view_all = ""
        directory = ""
    else:
        if more:
            items += (f'<li data-sg-end><div class="pn-sg-card pn-sg-card--end"><p class="pn-sg-end-n">{total}</p>'
                      f'<p class="pn-sg-end-t">{E(head["endLine"])}</p>'
                      f'<button type="button" class="pn-sg-all" data-sg-all aria-controls="sg-all-gr" '
                      f'data-sg-open="View all suppliers" data-sg-close="Hide the full list"><span data-sg-label>View all suppliers</span></button></div></li>')
        grid = "".join(f"<li>{index_entry(s)}</li>" for s in sup)
        n_img = sum(1 for s in sup if s["image"])
        view_all = (f'<button type="button" class="pn-sg-all" data-sg-all aria-controls="sg-all-gr" '
                    f'data-sg-open="View all {total} suppliers" data-sg-close="Hide the full list">'
                    f'<span data-sg-label>View all {total} suppliers</span></button>') if more else ""
        grid_note = ed["gridNote"] if n_img < total else ed.get("gridNoteAllImaged", "")
        directory = f'''
  <div class="pn-sg-wrap">
    <details class="pn-sg-grid-wrap" id="sg-all-gr">
      <summary>View all {total} suppliers</summary>
      <div class="pn-sg-grid-head">
        <h3 class="pn-sg-h3" tabindex="-1">All {total} suppliers</h3>
        <p class="pn-sg-note">{E(grid_note)}</p>
      </div>
      <ul class="pn-sg-grid" role="list">{grid}</ul>
    </details>
  </div>'''
    # founder correction 30 Oct 2026 (Living in the Garden): on phones, no letterbox band between
    # image and attribution, and every card the same height. Opt-in, so Garden Retreat is unchanged.
    fit = f' data-sg-fit="{E(D["mobile_fit"])}"' if D.get("mobile_fit") else ""
    fit += ' data-sg-transition="rule"' if D.get("transition") == "rule" else ""
    fit += ' data-sg-unified' if D.get("unified") else ""
    figs = figures_html(cfg) if D.get("unified") else ""
    sites = websites_html(sup) if D.get("websites") else ""
    showcases = showcase_cards_html(ed["discovery"]) if D.get("showcase_cards") else ""
    return f'''<section class="pn-sg" id="suppliers" data-pn-supplier-gallery data-discovery="{E(ed["discovery"])}"{fit} aria-labelledby="sg-h" style="--sg-mount-ratio:{mw} / {mh}">
  <div class="pn-sg-wrap">
    <div class="pn-sg-head">
      <div>
        <span class="pn-sg-kicker">{E(head["kicker"])}</span>
        <h2 class="pn-sg-h2" id="sg-h">{E(head["heading"])}</h2>
        <p class="pn-sg-intro">{E(head["intro"])}</p>
        <p class="pn-sg-note">{E(ed["selectionNote"])}</p>{figs}{two_option_html(ed["discovery"])}
      </div>
      <div class="pn-sg-controls">
        <button type="button" class="pn-sg-arrow" data-sg-prev aria-label="Previous supplier" aria-controls="sg-track">{ARROW_L}</button>
        <button type="button" class="pn-sg-arrow" data-sg-next aria-label="Next supplier" aria-controls="sg-track">{ARROW_R}</button>
        {view_all}
      </div>
    </div>
  </div>
  <ul class="pn-sg-track" id="sg-track" tabindex="0" role="list" aria-label="Featured suppliers, scroll horizontally">{items}</ul>{sites}{directory}{showcases}
</section>'''


# SECTION TRANSITION (founder decision 30 Oct 2026, DISC-008 Option B). Where a
# Discovery's registry entry asks for it, the Maker Explorer that follows the gallery
# opens with the site's hairline rule and a tighter top, so the gallery and "Explore
# makers and products" read as two distinct sections without extra space. Emitted in
# that page's gallery region only; no shared stylesheet changes, so no other page moves.
# v1.2 (31 Oct 2026): the same two rules now live in pn-supplier-gallery.css, keyed on
# data-sg-transition="rule" exactly as before, so no inline <style> reaches the page body
# (Garden Retreat's GR6 counts every word in <main>). TRANSITION_CSS is kept as the record.
TRANSITION_CSS = ("<style>/* gallery -> Maker Explorer transition (build-supplier-gallery.py) */\n"
                  ".pn-sg[data-sg-transition=\"rule\"] ~ #explore-makers{ border-top:1px solid var(--rule, #4A4B4F); padding-top:min(72px, 8vw); }\n"
                  "@media (max-width:720px){ .pn-sg[data-sg-transition=\"rule\"] ~ #explore-makers{ padding-top:44px; } }\n"
                  "</style>\n")


def showcase_cards_html(name):
    """Maker Showcase cards embedded under the carousel (built by build-showcase-cards.py)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("showcase_cards", ROOT / "atlas-tools" / "build-showcase-cards.py")
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    out = m.embedded(name)
    if not out:
        sys.exit(f"FAIL: {name}: showcase cards are requested but showcase-cards.json does not embed them")
    return out


def two_option_html(name):
    """The two ways to explore this Discovery, or "" when the Discovery is not configured.
    Option 2 links ONLY to the Discovery's existing Journey routes; there is no form."""
    if not TWO_OPTION.exists():
        return ""
    cfg = json.loads(TWO_OPTION.read_text(encoding="utf-8"))["discoveries"].get(name)
    if not cfg:
        return ""
    ex, hw = cfg["explore"], cfg["homework"]
    btns = "".join(f'<li><a class="pn-two-b" href="{E(j["href"])}">{E(j["label"])} <span aria-hidden="true">&rarr;</span></a></li>'
                   for j in hw["journeys"])
    return (f'\n        <link rel="stylesheet" href="{TWO_OPTION_CSS}">'
            f'\n        <div class="pn-two" role="group" aria-label="Two ways to explore">'
            f'<div class="pn-two-opt"><p class="pn-two-k">{E(ex["label"])}</p><p class="pn-two-t">{E(ex["text"])}</p>'
            f'<a class="pn-two-a" href="{E(ex["target"])}">{E(ex["cta"])} <span aria-hidden="true">&darr;</span></a></div>'
            f'<div class="pn-two-opt is-help"><p class="pn-two-k">{E(hw["label"])}</p><p class="pn-two-t">{E(hw["text"])}</p>'
            f'<ul class="pn-two-btns" role="list">{btns}</ul></div></div>')


def body_block(ed, head, sup):
    # The stylesheet sits HERE, not in <head>: in the body it does not block the
    # Discovery's first render (hero and LCP), and the gallery is below the fold.
    v = D["asset_v"]
    return (f"{B_START}\n<link rel=\"stylesheet\" href=\"assets/components/pn-supplier-gallery.css?v={v}\">\n"
            + f"{gallery(ed, head, sup, load_explorer(ROOT / ed['discovery']))}\n"
            f'<script src="assets/components/pn-supplier-gallery.js?v={v}" defer></script>\n{B_END}\n')


def strip(page):
    page = re.sub(re.escape(H_START) + r".*?" + re.escape(H_END) + r"\n", "", page, flags=re.S)
    page = re.sub(re.escape(B_START) + r".*?" + re.escape(B_END) + r"\n", "", page, flags=re.S)
    return page


def compose(page, ed, head, sup, name):
    base = strip(page)
    if base.count(ANCHOR) != 1 or base.count(HEAD_ANCHOR) != 1:
        sys.exit(f"FAIL: {name}: anchors not found exactly once (Maker Explorer comment / maker-explorer.css)")
    if D["directory"] == "explorer" and f'id="{EXPLORER_ID}"' not in base:
        sys.exit(f"FAIL: {name}: the Maker Explorer target #{EXPLORER_ID} is missing")
    return base.replace(ANCHOR, body_block(ed, head, sup) + ANCHOR, 1)


def build(name, check):
    global D
    D = DISCOVERIES[name]
    path = ROOT / name
    page = path.read_text(encoding="utf-8")
    ed = json.loads((DATA / D["editorial"]).read_text(encoding="utf-8"))
    if ed["discovery"] != name:
        sys.exit(f"FAIL: {D['editorial']} is for {ed['discovery']}, not {name}")
    sup = collect(path, ed)
    heads = json.loads(HEADINGS.read_text(encoding="utf-8"))["discoveries"]
    head = heads.get(name)
    if not head:
        sys.exit(f"FAIL: no heading set for {name} in discovery-headings.json")
    out = compose(page, ed, head, sup, name)
    if strip(out) != strip(page):
        sys.exit(f"FAIL: {name}: integration would change page content outside the gallery regions")
    if check:
        ok = out == page
        print(f"SUPPLIER GALLERY · CHECK OK — {name} region is current" if ok else f"FAIL: {name}: supplier gallery is missing or stale; rebuild")
        return ok
    path.write_text(out, encoding="utf-8")
    print(f"wrote {name}: {len(sup)} suppliers, {sum(1 for x in sup if x['image'])} with licensed imagery"
          + ("" if out != page else " (unchanged)"))
    return True


def main():
    if "--remove" in sys.argv:
        name = sys.argv[sys.argv.index("--remove") + 1]
        if name not in DISCOVERIES:
            sys.exit(f"FAIL: {name} is not a configured supplier-gallery page")
        path = ROOT / name
        page = path.read_text(encoding="utf-8")
        out = strip(page)
        path.write_text(out, encoding="utf-8")
        print("removed" if out != page else "nothing to remove")
        return
    check = "--check" in sys.argv
    for name in RETIRED:
        if "data-pn-supplier-gallery" in (ROOT / name).read_text(encoding="utf-8"):
            print(f"FAIL: {name} is retired from the supplier gallery but carries one"); sys.exit(1)
    ok = all([build(name, check) for name in DISCOVERIES])
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
