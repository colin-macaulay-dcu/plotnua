#!/usr/bin/env python3
"""
Guards for the Premium Supplier Gallery (v1.1): every page configured in
atlas-tools/build-supplier-gallery.py (Garden Retreat; Living in the Garden).

Reads the BUILT pages, not the builder's intentions, and checks them against
independent sources (image-rights-records.json, image-rights-manifest.json, the
governed garden-room imagery and each page's live Maker Explorer config). Then
mutates each page in memory to prove each guard can fail.

  G1  every supplier image is authorised by the page's image authority:
        approved_assets - an APPROVED asset of a PUBLISHABLE grant, exact URL, or the
          approved_delivery_variants URL recorded against that exact asset;
        universe - the governed garden-room block for that URL, inside its permitted
          prefix, under a live grant whose required credit matches (the rule
          build-maker-explorer.py G3 applies to the same images)
  G2  every image carries its required credit, linked to the supplier's own domain
  G3  every image carries the right medium label (Photograph / Visualisation)
  G4  images are never cropped: no object-fit:cover / clip / radius on .pn-sg images
  G5  makers: full directory == the live explorer's makers (Garden Retreat);
      explorer mode (Living in the Garden, founder D1/D3): featured makers are the
      live explorer's, EVERY maker with an authorised lead image is featured, there
      is no duplicate directory, and "View all" targets the page's Maker Explorer
  G6  a 'sponsored' card must show a visible "Sponsored" label (none exist today)
  G7  a maker with a commercial offer in the live config shows a disclosure
  G8  no link to a private supplier preview, no endorsement words
  G9  each gallery appears exactly once, directly before the Maker Explorer, and only
      on configured pages
  G10 every external link opens in a new tab with rel="noopener noreferrer"
  G11 every location line is backed by evidence in the editorial file; none for OGNYX
  G12 Garden Retreat: Tanktribe shows IMG_8495 (founder decision 30 Oct 2026)
  G13 Living in the Garden: no editorial image override (founder D4)
  G14 Living in the Garden: every external link on a card stays on that maker's
      granted domain (founder D2 narrow exception)
  G15 a maker on a founder "featureHold" (private preview promised) is never shown
      in the gallery, and its configuration is retained (founder, 30 Oct 2026)

  UNIFIED SUPPLIER SECTION (founder approval 31 Oct 2026, preview; Garden Retreat
  moved from "full" to "explorer" directory mode):
  G16 a unified page has ONE heading: the gallery's H2; the explorer continues it with
      the "Browse every product" sub-heading and no H2, kicker or figures of its own;
      the gallery's headline figures equal the explorer configuration's, and each
      product figure equals that tab's listed products (counted here, independently)
  G17 the makers' websites row (where configured) lists exactly the live makers, A to Z,
      each link https, to that maker's own verified domain (maker-product-links-v1.json,
      independent of the gallery builder), new tab, noopener; a maker with a referral
      offer is labelled beside its link
  G18 no-JavaScript access: a unified page carries the explorer's A-Z maker index
  G19 (founder refinement, 31 Oct 2026) no "View all" beside the header figures: the closing
      directory card links to the explorer; on Garden Retreat the gallery navigation
      links to the supplier section (#suppliers), and
      #explore-makers stays for existing deep links

  SHOWCASE MAKERS (founder publication decision, 3 Nov 2026: The Mobile Pods on Living in
  the Garden). A maker listed in the editorial file's "showcaseMakers" may be featured before
  its products are in the Maker Explorer. Its image counts as authorised (G1) only under a LIVE
  grant in image-rights-manifest.json covering that URL, with that grant's exact required credit
  linked on its permitted domain (G2/G14). G5 then treats it as one of the licensed makers.
  G20 a showcase maker that is already in the live explorer is allowed only when the explorer gives
      it NO governed image (the showcase never replaces a licensed image, founder D4) and it has no
      commercial offer; every showcase maker must be configured, and its "Explore supplier" link must
      be exactly its configured PlotNua showcase page, existing in the repository, same tab, not a
      private preview (Gardenhouse24 extension, 4 Nov 2026)
"""
import importlib.util, json, re, sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
B_START, B_END = "<!-- PN-SUPPLIER-GALLERY v1", "<!-- /PN-SUPPLIER-GALLERY -->"
EXPLORER = "<!-- 6c · PLOTNUA-MAKER-EXPLORER-V1"
CSS = ROOT / "assets/components/pn-supplier-gallery.css"
BANNED = re.compile(r"\b(vetted|approved supplier|certified|recommended supplier|preferred supplier|best|top[- ]rated)\b", re.I)
LIVE = {"Granted — Founder Confirmed", "Granted with Conditions — Founder Confirmed", "Granted — Supplier Confirmed (one-click)"}
norm = lambda s: re.sub(r"[^0-9a-z]", "", s.casefold())

_spec = importlib.util.spec_from_file_location("sgb", ROOT / "atlas-tools/build-supplier-gallery.py")
_b = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_b)
PAGES = _b.DISCOVERIES          # the configured pages (read, not duplicated)


def approved():
    out = {}
    for r in json.loads((ROOT / "image-rights-records.json").read_text())["records"]:
        if r.get("public_visibility") == "PUBLISHABLE" and r.get("asset_approval_state") == "APPROVED" and r["permission_outcome"].startswith("Granted"):
            assets = {a["url"]: a for a in r.get("approved_assets") or []}
            for a in assets.values():
                out[a["url"]] = (r["organisation_name"], r["required_credit"], [r["permitted_domain"]], a.get("kind") or "")
            for v in r.get("approved_delivery_variants") or []:
                if v.get("of") in assets:          # a variant counts only for its own asset
                    a = assets[v["of"]]
                    out[v["url"]] = (r["organisation_name"], r["required_credit"], [r["permitted_domain"]], a.get("kind") or "")
    return out


def governed():
    grants = {r["organisation_name"].casefold(): r for r in json.loads((ROOT / "image-rights-manifest.json").read_text())["rows"]
              if r.get("permission_outcome") in LIVE and not r.get("withdrawal_effective_at")}
    u = json.loads((ROOT / "garden-room-recommendation-universe-v1.json").read_text())
    out = {}
    for p in (u["products"] if isinstance(u, dict) else u):
        for b in (p.get("imagerySet") or ([p["imagery"]] if p.get("imagery") else [])):
            g = grants.get((b.get("supplier") or "").casefold())
            # Required credit, or a scoped clearance's own credit for the exact files it
            # lists (Powersheds, 2 Dec 2026), re-read from the manifest here.
            sc = [v.get("photo_credit") for v in (g or {}).values() if isinstance(v, dict) and v.get("photo_credit")
                  and isinstance(v.get("files"), list)
                  and any(isinstance(f, dict) and f.get("url") == b["url"] for f in v["files"])]
            if not g or not b["url"].startswith(b.get("permittedPrefix") or "\0") or b.get("credit") != (sc[0] if sc else g.get("required_credit")):
                continue
            if not _b.grant_covers(g, b["url"]):
                continue
            doms = [g["permitted_domain"]] + ([urlparse(b["linkBack"]).netloc] if b.get("linkBack") else [])
            kind = "Visualisation" if (b.get("alt") or "").startswith("Visualisation") else "Photograph"
            out[b["url"]] = (b["supplier"], b["credit"], doms, kind)
    return out


def showcase(ed):
    """Independent of the builder: editorial showcaseMakers checked against the manifest."""
    grants = {r["organisation_name"]: r for r in json.loads((ROOT / "image-rights-manifest.json").read_text())["rows"]
              if r.get("permission_outcome") in LIVE and not r.get("withdrawal_effective_at")}
    out = {}
    for nm, e in (ed.get("showcaseMakers") or {}).items():
        g, src = grants.get(nm), (e.get("image") or {}).get("src", "")
        if g and _b.grant_covers(g, src) and (e["image"].get("credit") == g.get("required_credit")):
            out[src] = (nm, g["required_credit"], [g["permitted_domain"]], e["image"].get("kind") or "")
    return out


def live(page_text):
    cfg = json.loads(re.search(r'id="mx-data">(.*?)</script>', page_text, re.S).group(1))
    names, offers, leads = set(), set(), {}
    for t in cfg["tabs"]:
        for m in t["makers"]:
            names.add(m["m"])
            if m.get("o"):
                offers.add(m["m"])
            if m.get("l"):
                leads.setdefault(m["m"], m["l"]["src"])
    return names, offers, leads


def unesc(s):
    return s.replace("&amp;", "&").replace("&quot;", '"').replace("&#x27;", "'")


def region(page):
    i, j = page.find(B_START), page.find(B_END)
    return page[i:j] if i >= 0 and j > i else ""


def checks(name, full, css):
    cfgp = PAGES[name]; fails = []
    AUTH = approved() if cfgp["authority"] == "approved_assets" else governed()
    names, offers, leads = live(full)
    ed = json.loads((ROOT / "atlas-tools/supplier-gallery" / cfgp["editorial"]).read_text())
    SHOW = showcase(ed)
    AUTH = {**AUTH, **SHOW}
    show_names = {v[0] for v in SHOW.values()}
    if full.count(B_START) != 1 or full.count(B_END) != 1:
        fails.append(f"G9 {name}: gallery region missing or duplicated")
    elif not re.match(r"\s*" + re.escape(EXPLORER), full[full.index(B_END) + len(B_END):]):
        fails.append(f"G9 {name}: gallery is not directly before the Maker Explorer")
    page = region(full)
    cards = re.findall(r'<article class="pn-sg-(?:card|entry)[^"]*" aria-label="([^"]+)">(.*?)</article>', page, re.S)
    for nm, body in cards:
        nm = unesc(nm)
        for src in re.findall(r'<img src="([^"]+)"', body):
            src = unesc(src)
            if src not in AUTH:
                fails.append(f"G1 {name} {nm}: image not authorised ({cfgp['authority']}): {src[:80]}"); continue
            owner, credit, doms, kind = AUTH[src]
            if norm(owner) != norm(nm):
                fails.append(f"G1 {name} {nm}: image belongs to {owner}")
            cred = re.search(r'<a href="([^"]+)"[^>]*>([^<]+)<', body.split('class="pn-sg-cap"', 1)[-1])
            if not cred or unesc(cred.group(2)) != credit or not any(d in cred.group(1) for d in doms):
                fails.append(f"G2 {name} {nm}: required credit '{credit}' linked to {doms} missing")
            k = re.search(r'class="pn-sg-kind">([^<]+)<', body)
            if not k or k.group(1).lower() != kind.lower():
                fails.append(f"G3 {name} {nm}: medium label missing or wrong (expected {kind})")
        if 'data-sg-placement="sponsored"' in body and "Sponsored</span>" not in body:
            fails.append(f"G6 {name} {nm}: sponsored without label")
        if nm in offers and "pn-sg-tag--rel" not in body:
            fails.append(f"G7 {name} {nm}: commercial relationship not disclosed")
        if BANNED.search(re.sub(r"<[^>]+>", " ", body)):
            fails.append(f"G8 {name} {nm}: endorsement wording")
    for li in re.findall(r'<li data-sg-placement="sponsored">(.*?)</li>', page, re.S):
        if "Sponsored</span>" not in li:
            fails.append(f"G6 {name}: sponsored slot without visible label")
    for a in re.findall(r'<a [^>]*href="https?://[^"]+"[^>]*>', page):
        if 'target="_blank"' not in a or 'rel="noopener noreferrer"' not in a:
            fails.append(f"G10 {name}: external link without new-tab security attributes: {a[:80]}")
    for nm, body in cards:
        nm = unesc(nm)
        if "pn-sg-loc" in body or "<dt>Made in" in body or "<dt>Registered" in body or "<dt>Based" in body:
            b = (ed["makers"].get(nm) or {}).get("base")
            if not b or not b.get("evidence") or nm == "OGNYX":
                fails.append(f"G11 {name} {nm}: location shown without authorised evidence")
    shown = {unesc(n) for n, _ in cards}
    if cfgp["directory"] == "full":
        if shown != names:
            fails.append(f"G5 {name}: gallery makers {sorted(shown ^ names)} differ from the live Discovery")
    else:
        if not shown <= names | show_names:
            fails.append(f"G5 {name}: gallery shows makers not on the live Discovery: {sorted(shown - names - show_names)}")
        held = {m for m, v in ed["makers"].items() if (v or {}).get("featureHold")}
        licensed = {m for m, src in leads.items() if src in AUTH and norm(AUTH[src][0]) == norm(m)} | show_names
        sm = ed.get("showcaseMakers") or {}
        governed_auth = {k: v for k, v in AUTH.items() if k not in SHOW}
        for nm in set(sm) & names:
            # allowed only where the explorer gives the maker NO governed image (never replaces one, D4)
            lead = leads.get(nm)
            if lead and lead in governed_auth and norm(governed_auth[lead][0]) == norm(nm):
                fails.append(f"G20 {name} {nm}: a showcase would replace the maker's governed explorer image")
            if nm in offers:
                fails.append(f"G20 {name} {nm}: a showcase maker with a commercial offer needs its disclosure path")
        for nm, body in cards:
            nm = unesc(nm)
            if nm not in sm:
                continue
            want = sm[nm]["page"]
            cta = re.findall(r'<p class="pn-sg-cta"><a ([^>]*)>', body)
            if len(cta) != 1 or f'href="{want}"' not in cta[0] or "target=" in cta[0] or want.endswith("-preview.html") \
                    or want.startswith(("http:", "https:", "/")) or not (ROOT / want).is_file():
                fails.append(f"G20 {name} {nm}: Explore link is not its PlotNua showcase page {want} (same tab)")
        if shown != licensed - held:
            fails.append(f"G5 {name}: featured {sorted(shown)} != every licensed, unheld maker {sorted(licensed - held)} (founder D1)")
        if shown & held:
            fails.append(f"G15 {name}: maker on a feature hold is shown: {sorted(shown & held)}")
        if held - licensed:
            fails.append(f"G15 {name}: feature hold on a maker with no authorised lead image: {sorted(held - licensed)}")
        if "pn-sg-entry" in page or "<details" in page:
            fails.append(f"G5 {name}: a duplicate supplier directory is present (founder D3)")
        jumps = re.findall(r'<a class="pn-sg-all" href="([^"]+)" data-sg-jump>', page)
        if not jumps or any(h != "#explore-makers" for h in jumps) or 'id="explore-makers"' not in full:
            fails.append(f"G5 {name}: 'View all' does not go to the page's Maker Explorer")
        for nm, body in cards:
            srcs = [unesc(x) for x in re.findall(r'<img src="([^"]+)"', body)]
            doms = {d.lower() for x in srcs if x in AUTH for d in AUTH[x][2]}
            for h in re.findall(r'<a [^>]*href="(https?://[^"]+)"', body):
                host = (urlparse(unesc(h)).hostname or "").lower()
                if not any(host == d or host.endswith("." + d) for d in doms):
                    fails.append(f"G14 {name} {unesc(nm)}: external link {h} is off the granted domain")
        if cfgp["authority"] == "universe" and any("image" in (v or {}) for v in ed["makers"].values()):
            fails.append(f"G13 {name}: editorial image override present (founder D4)")
    if cfgp.get("unified"):
        fails += unified_checks(name, full, page, names, offers, cfgp)
    if name == "discovery-garden-retreat.html" and ("IMG_2531" in page or "IMG_8495" not in page):
        fails.append("G12 Tanktribe image is not the CORE photograph IMG_8495")
    if re.search(r'href="[^"]*-preview\.html', page):
        fails.append(f"G8 {name}: link to a private supplier preview")
    if re.search(r"\.pn-sg[^{]*img[^{]*\{[^}]*(object-fit\s*:\s*cover|clip-path|border-radius)", css):
        fails.append("G4 CSS crops or alters supplier images")
    return fails, len(cards)


DOMAINS = json.loads((ROOT / "atlas-tools/maker-product-links-v1.json").read_text())["makerDomains"]
bare = lambda h: (h or "").lower().removeprefix("www.")


def unified_checks(name, full, page, names, offers, cfgp):
    fails = []
    cfg = json.loads(re.search(r'id="mx-data">(.*?)</script>', full, re.S).group(1))
    if 'id="explore-makers"' not in full:
        return [f"G19 {name}: #explore-makers is missing"]
    ex = full[full.index('id="explore-makers"'):]
    ex = ex[:ex.index("</section>")]
    # G16 one heading, one set of figures
    if page.count("<h2") != 1 or "<h2" in ex or 'class="kicker"' in ex or 'class="mx-figs"' in ex:
        fails.append(f"G16 {name}: more than one section heading or set of figures")
    if not re.search(r'<h3 class="mx-cont-h" id="mx-cont-h">Browse every product</h3>', ex) or "data-mx-continuation" not in ex:
        fails.append(f"G16 {name}: the explorer does not continue the section under 'Browse every product'")
    shown = [(int(n), unesc(l)) for n, l in re.findall(r'<span class="pn-sg-fig">(\d+)</span><span class="pn-sg-fig-l">([^<]+)</span>', page)]
    want = [(int(n), l) for n, l in cfg.get("headline") or []]
    if not shown or shown != want:
        fails.append(f"G16 {name}: header figures {shown} differ from the explorer's {want}")
    for t in cfg["tabs"]:
        n = sum(len(m["p"]) for m in t["makers"])
        if (n, t["nouns"][1]) not in shown:
            fails.append(f"G16 {name}: no header figure of {n} {t['nouns'][1]} (counted from the listing)")
        if f'<span class="mx-n">{n}</span>' not in ex:
            fails.append(f"G16 {name}: the {t['key']} tab does not carry its count")
    if ("makers" in [l for _, l in shown]) and (len(names), "makers") not in shown:
        fails.append(f"G16 {name}: the makers figure is not the number of makers listed ({len(names)})")
    # G17 websites row
    m = re.search(r'<div class="pn-sg-sites">(.*?)</ul></div>', page, re.S)
    if cfgp.get("websites"):
        if not m:
            fails.append(f"G17 {name}: the makers' websites row is missing")
        else:
            items = re.findall(r'<li><a href="([^"]+)"([^>]*)><span>([^<]+)</span>.*?</a>(.*?)</li>', m.group(1), re.S)
            listed = [unesc(n) for _, _, n, _ in items]
            # 4 Nov 2026 (Supplier integration Phase 2): a showcase maker that is also a live explorer
            # maker (Gardenhouse24 on Garden Retreat) is linked to its PlotNua showcase page instead
            # (founder decision 4 Nov 2026: no prominent outbound link); it must NOT appear in this row.
            ed_sm = json.loads((ROOT / "atlas-tools/supplier-gallery" / cfgp["editorial"]).read_text()).get("showcaseMakers") or {}
            # 10 Nov 2026 (Arctic Wellness): a live explorer maker whose PlotNua showcase is linked by a
            # Maker Showcase card on this page (atlas-tools/showcase-cards/showcase-cards.json) is treated
            # the same way: its showcase is the link, so it is not in the outbound websites row.
            sc_cfg = json.loads((ROOT / "atlas-tools/showcase-cards/showcase-cards.json").read_text()).get(name) or {}
            sc_names = {json.loads((ROOT / "supplier-preview-system/showcases" / c["showcase"] / "showcase.json")
                                   .read_text())["supplier"]["atlasName"] for c in sc_cfg.get("cards", [])}
            want_row = sorted(names - set(ed_sm) - sc_names, key=str.casefold)
            if listed != want_row:
                fails.append(f"G17 {name}: websites row {listed} is not exactly the live makers without a "
                             f"PlotNua showcase, A to Z {want_row}")
            for href, attrs, nm, tail in items:
                nm, href = unesc(nm), unesc(href)
                u = urlparse(href)
                doms = {bare(d) for d in (DOMAINS.get(nm) or {}).get("domains") or []}
                if u.scheme != "https" or bare(u.hostname) not in doms or u.query or u.fragment:
                    fails.append(f"G17 {name} {nm}: {href} is not https on the maker's own verified domain {sorted(doms)}")
                if 'target="_blank"' not in attrs or 'rel="noopener noreferrer"' not in attrs:
                    fails.append(f"G17 {name} {nm}: website link without new-tab security attributes")
                if nm in offers and "pn-sg-sites-rel" not in tail:
                    fails.append(f"G17 {name} {nm}: referral arrangement not labelled beside its website")
                if BANNED.search(nm + tail):
                    fails.append(f"G17 {name} {nm}: endorsement wording")
    elif m:
        fails.append(f"G17 {name}: a websites row on a page that has not opted in")
    # G19 one link to the explorer, from the closing card; the hero opens the section
    ctrl = re.search(r'<div class="pn-sg-controls">(.*?)</div>', page, re.S)
    if ctrl and "pn-sg-all" in ctrl.group(1):
        fails.append(f"G19 {name}: a 'View all' link sits beside the header figures")
    if not re.search(r'<li data-sg-end><div class="pn-sg-card pn-sg-card--end">.*?<a class="pn-sg-all" href="#explore-makers" data-sg-jump>', page, re.S):
        fails.append(f"G19 {name}: the closing directory card does not link to the explorer")
    if name == "discovery-garden-retreat.html":
        if 'id="retreat-gallery"' in full:
            links = re.search(r'<p class="lg-gx-show gr-gallery-navigation">(.*?)</p>', full, re.S)
            maker_link = '<a href="#suppliers">Meet the makers</a>'
        else:
            links = re.search(r'<div class="gr-hero-actions">(.*?)</div>', full, re.S)
            maker_link = '<a class="is-secondary" href="#suppliers">Meet the makers</a>'
        if not links or links.group(1).count(maker_link) != 1 or full.count('id="suppliers"') != 1:
            fails.append(f"G19 {name}: 'Meet the makers' does not reach the supplier section")
    if full.count('id="explore-makers"') != 1:
        fails.append(f"G19 {name}: #explore-makers is missing or duplicated")
    # G18 no-JavaScript access to every maker
    if 'id="maker-index"' not in ex:
        fails.append(f"G18 {name}: no A-Z maker index for visitors without JavaScript")
    return fails


def stray_galleries():
    return [f"G9 gallery found on {f.name}: not a configured page" for f in ROOT.glob("*.html")
            if f.name not in PAGES and "data-pn-supplier-gallery" in f.read_text(errors="ignore")]


GR_TANK = "https://images.squarespace-cdn.com/content/v1/67ac8d737a7c665f57f5babe/2d930a20-ec94-4b5f-8af4-159501335d62/IMG_8495.jpg"
MUTATIONS = {
    "discovery-garden-retreat.html": lambda p, c: {
        "G1 unapproved image": (p.replace(GR_TANK, GR_TANK.replace("IMG_8495", "IMG_9999"), 1), c),
        "G1 unrecorded size variant": (p.replace("IMG_8495.jpg?format=1000w", "IMG_8495.jpg?format=2500w", 1), c),
        "G2 credit removed": (p.replace(">© OGNYX<", ">OGNYX<", 1), c),
        "G3 medium relabelled": (p.replace('pn-sg-kind">Visualisation', 'pn-sg-kind">Photograph', 1), c),
        "G4 crop in CSS": (p, c + "\n.pn-sg-mount img{ object-fit:cover; }"),
        "G5 invented supplier": (p.replace('aria-label="Tanktribe"><figure', 'aria-label="Invented Saunas Ltd"><figure', 1), c),
        "G5 duplicate directory added": (p.replace('</ul></div></div>\n</section>', '</ul></div></div><details class="pn-sg-grid-wrap"><summary>x</summary></details>\n</section>', 1), c),
        "G5 View all no longer goes to the explorer": (p.replace('href="#explore-makers" data-sg-jump', 'href="#suppliers" data-sg-jump', 1), c),
        "G6 unlabelled sponsor": (p.replace('data-sg-placement="editorial"', 'data-sg-placement="sponsored"', 1), c),
        "G8 preview link": (p.replace('<p class="pn-sg-cta"><a href="https://www.tanktribe.ie/"', '<p class="pn-sg-cta"><a href="tanktribe-preview.html"', 1), c),
        "G8 endorsement": (p.replace("Outdoor barrel and cube saunas", "The best outdoor barrel and cube saunas", 1), c),
        "G10 link security dropped": (p.replace('rel="noopener noreferrer" target="_blank"', 'target="_blank"', 1), c),
        "G11 OGNYX location shown": (p.replace('aria-label="OGNYX"><figure class="pn-sg-fig">', 'aria-label="OGNYX"><p class="pn-sg-loc"><b>Registered in</b> Bray</p><figure class="pn-sg-fig">', 1), c),
        "G12 Carlsberg image back": (p.replace("2d930a20-ec94-4b5f-8af4-159501335d62/IMG_8495.jpg", "ab9c9630-7b25-441f-9559-b711ff7f6d5b/IMG_2531.JPG"), c),
        "G9 gallery moved after explorer": (p.replace(EXPLORER, "<p>moved</p>\n  " + EXPLORER, 1), c),
        "G9 gallery duplicated": (p.replace(B_END, B_END + "\n" + B_START + " dup -->", 1), c),
        "G16 second heading restored": (p.replace('<h3 class="mx-cont-h" id="mx-cont-h">', '<h2>Explore makers and products</h2><h3 class="mx-cont-h" id="mx-cont-h">', 1), c),
        # 10 Nov 2026: the first (saunas) and the makers figure are found, not typed, so the mutations keep
        # applying as the published counts grow (they were pinned to 97 and 8).
        "G16 header figure wrong": (re.sub(r'<span class="pn-sg-fig">(\d+)</span>',
                                           lambda m: '<span class="pn-sg-fig">%d</span>' % (int(m.group(1)) + 1), p, count=1), c),
        "G16 makers figure wrong": (re.sub(r'<span class="pn-sg-fig">(\d+)</span>(<span class="pn-sg-fig-l">makers)',
                                           lambda m: '<span class="pn-sg-fig">%d</span>%s' % (int(m.group(1)) + 2, m.group(2)), p, count=1), c),
        "G17 showcase maker given an outbound websites link": (p.replace('<ul role="list" aria-labelledby="sg-sites-h">', '<ul role="list" aria-labelledby="sg-sites-h"><li><a href="https://gardenhouse24.ie/" rel="noopener noreferrer" target="_blank" aria-label="Gardenhouse24 Ireland on gardenhouse24.ie (opens in a new tab)"><span>Gardenhouse24 Ireland</span></a></li>', 1), c),
        "G17 a maker dropped from the websites row": (re.sub(r'<li><a href="https://pineca\.ie/"[^>]*>.*?</li>', "", p, count=1, flags=re.S), c),
        "G17 website link off the maker's domain": (p.replace('<li><a href="https://pineca.ie/"', '<li><a href="https://pineca.example.com/"', 1), c),
        "G17 website link carries a query": (p.replace('<li><a href="https://polaris-sauna.ie/"', '<li><a href="https://polaris-sauna.ie/?ref=plotnua"', 1), c),
        "G17 referral label removed": (re.sub(r' <span class="pn-sg-sites-rel">[^<]*</span>', "", p, count=1), c),
        "G18 A-Z index removed": (p.replace('id="maker-index"', 'id="maker-list"', 1), c),
        "G19 View all back beside the figures": (p.replace('aria-controls="sg-track">' + _b.ARROW_R + '</button>', 'aria-controls="sg-track">' + _b.ARROW_R + '</button>\n        <a class="pn-sg-all" href="#explore-makers" data-sg-jump><span data-sg-label>View all suppliers</span></a>', 1), c),
        "G19 Meet the makers points at the product directory": (p.replace(
            '<a href="#suppliers">Meet the makers</a>' if 'id="retreat-gallery"' in p
            else '<a class="is-secondary" href="#suppliers">Meet the makers</a>',
            '<a href="#explore-makers">Meet the makers</a>', 1), c),
        "G19 explorer anchor renamed": (p.replace('id="explore-makers" data-pn-maker-explorer', 'id="makers-products" data-pn-maker-explorer', 1), c),
        "G20 showcase Explore link sent off-site": (p.replace('<a href="suppliers/gardenhouse24.html" aria-label=', '<a href="https://gardenhouse24.ie/" aria-label=', 1), c),
        "G1 showcase image outside its grant": (p.replace('<img src="https://d1l23c7hiawhq3.cloudfront.net/media/catalog/product/', '<img src="https://d1l23c7hiawhq3.cloudfront.net/elsewhere/', 1), c),
    },
    "discovery-living-in-the-garden.html": lambda p, c: {
        "G1 unlicensed image on a licensed maker": (p.replace('<img src="https://lh3.googleusercontent.com/d/1LNGku', '<img src="https://lh3.googleusercontent.com/d/9ZZZku', 1), c),
        "G1 image outside the governed prefix": (p.replace('<img src="https://images.squarespace-cdn.com/content/v1/619124cac9d9895faff3d303/', '<img src="https://images.squarespace-cdn.com/content/v1/000000000000000000000000/', 1), c),
        "G2 credit removed": (p.replace(">Photo: Powersheds<", ">Powersheds<", 1), c),   # card credit follows the cleared photograph (2 Dec 2026)
        "G2 credit link to another domain": (p.replace('href="https://yardbox.co.uk/" rel="noopener noreferrer" target="_blank">Image: Yard Box', 'href="https://example.com/" rel="noopener noreferrer" target="_blank">Image: Yard Box', 1), c),
        "G3 medium relabelled": (p.replace('pn-sg-kind">Photograph', 'pn-sg-kind">Visualisation', 1), c),
        "G5 a licensed maker dropped": (re.sub(r'<li data-sg-placement="editorial"><article class="pn-sg-card" aria-label="Powersheds">.*?</article></li>', "", p, count=1, flags=re.S), c),
        "G5 invented supplier": (p.replace('aria-label="Yardbox"', 'aria-label="Invented Garden Rooms Ltd"', 1), c),
        # anchored on the section's end, which now follows the embedded Maker Showcase cards (4 Nov 2026)
        "G5 duplicate directory added": (p.replace('\n</section>\n<script src="assets/components/pn-supplier-gallery.js', '<details class="pn-sg-grid-wrap"><summary>x</summary></details>\n</section>\n<script src="assets/components/pn-supplier-gallery.js', 1), c),
        "G5 View all no longer goes to the explorer": (p.replace('href="#explore-makers" data-sg-jump', 'href="#suppliers" data-sg-jump', 1), c),
        "G6 unlabelled sponsor": (p.replace('data-sg-placement="editorial"', 'data-sg-placement="sponsored"', 1), c),
        "G8 endorsement": (p.replace("Apex Classic log cabins, from", "The best Apex Classic log cabins, from", 1), c),
        "G10 link security dropped": (p.replace('rel="noopener noreferrer" target="_blank"', 'target="_blank"', 1), c),
        "G11 location without evidence": (p.replace('aria-label="Powersheds"><figure class="pn-sg-fig">', 'aria-label="Powersheds"><p class="pn-sg-loc"><b>Made in</b> Somewhere</p><figure class="pn-sg-fig">', 1), c),
        "G9 gallery moved after explorer": (p.replace(EXPLORER, "<p>moved</p>\n  " + EXPLORER, 1), c),
        "G9 gallery duplicated": (p.replace(B_END, B_END + "\n" + B_START + " dup -->", 1), c),
        "G15 held maker shown": (p.replace('aria-label="Yardbox"><figure', 'aria-label="Garden Room Ireland"><figure', 1), c),
        "G16 second heading restored": (p.replace('<h3 class="mx-cont-h" id="mx-cont-h">', '<h2>Explore makers and products</h2><h3 class="mx-cont-h" id="mx-cont-h">', 1), c),
        # Reads whichever garden-room figure the page carries (it follows the explorer: 570 -> 580
        # on 6 Nov 2026, Stage 3B), rather than a hard-coded number that goes stale.
        "G16 header figure wrong": (re.sub(r'<span class="pn-sg-fig">(\d+)</span>',
                                           lambda m: '<span class="pn-sg-fig">%d</span>' % (int(m.group(1)) + 1), p, count=1), c),
        "G17 websites row on a page that has not opted in": (p.replace('\n</section>\n<script src="assets/components/pn-supplier-gallery.js', '<div class="pn-sg-sites"><ul></ul></div>\n</section>\n<script src="assets/components/pn-supplier-gallery.js', 1), c),
        "G18 A-Z index removed": (p.replace('id="maker-index"', 'id="maker-list"', 1), c),
        "G19 View all back beside the figures": (p.replace('aria-controls="sg-track">' + _b.ARROW_R + '</button>', 'aria-controls="sg-track">' + _b.ARROW_R + '</button>\n        <a class="pn-sg-all" href="#explore-makers" data-sg-jump><span data-sg-label>View all suppliers</span></a>', 1), c),
        "G14 Explore link off the granted domain": (p.replace('<a href="https://oodhouse.com/" rel="noopener noreferrer" target="_blank" aria-label=', '<a href="https://oodhouse.example.net/" rel="noopener noreferrer" target="_blank" aria-label=', 1), c),

        "G1 showcase image outside its grant": (p.replace('<img src="https://themobilepods.ie/wp-content/uploads/2026/10/IMG_5074-scaled.jpeg"', '<img src="https://example.com/IMG_5074-scaled.jpeg"', 1), c),
        "G2 showcase credit removed": (p.replace(">Image: The Mobile Pods<", ">The Mobile Pods<", 1), c),
        "G20 showcase Explore link sent off-site": (p.replace('<a href="suppliers/the-mobile-pods.html" aria-label=', '<a href="https://themobilepods.ie/" aria-label=', 1), c),
        "G20 showcase Explore link to a preview": (p.replace('<a href="suppliers/the-mobile-pods.html" aria-label=', '<a href="suppliers/the-mobile-pods-preview.html" aria-label=', 1), c),
        "G20 explorer-maker showcase CTA sent off-site": (p.replace('<a href="suppliers/gardenhouse24.html" aria-label=', '<a href="https://gardenhouse24.ie/" aria-label=', 1), c),
        "G2 explorer-maker showcase credit removed": (p.replace('target="_blank">Image: Gardenhouse24<', 'target="_blank">Gardenhouse24<', 1), c),
    },
}


def main():
    css = CSS.read_text()
    total_fails, proved, planted = [], 0, 0
    total_fails += stray_galleries()
    for name in PAGES:
        page = (ROOT / name).read_text()
        fails, n = checks(name, page, css)
        print(f"{name}: real build {n} cards, {len(fails)} failures")
        for f in fails: print("  FAIL", f)
        total_fails += fails
        for label, (p, c) in MUTATIONS[name](page, css).items():
            planted += 1
            if p == page and c == css:
                print(f"  NOT PROVED {label} (mutation did not apply)"); continue
            f, _ = checks(name, p, c)
            ok = any(x.split(" ")[0] == label.split(" ")[0] for x in f)
            proved += ok
            print(f"  {'PROVED ' if ok else 'NOT PROVED'} {label}")
    for f in stray_galleries(): print("  FAIL", f)
    print(f"mutations: {proved}/{planted} caught")
    sys.exit(0 if not total_fails and proved == planted else 1)


if __name__ == "__main__":
    main()
