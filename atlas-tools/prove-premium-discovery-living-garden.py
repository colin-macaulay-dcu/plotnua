#!/usr/bin/env python3
"""PLOTNUA · DISC-008 Living in the Garden: Phase 2 editorial redesign content guard (3 Nov 2026).

Written BEFORE the page was restructured, against a pinned snapshot of the production page
(atlas-tools/premium-discovery/living-garden-base.json, taken at 8398ab7, re-pinned to fd5b1b5 after The Mobile Pods release). The guarded region is
<main> plus the closing Journey panel (#discover-your-property).

  H  the head may only gain the declared stylesheets; everything from the closing panel's end to the
     end of the document (related Discoveries, footer, scripts) is unchanged;
  S  the Before/Possible hero slider (figure#gardenCompare) is unchanged: it starts at BEFORE
     (data-start="100"), carries two separate full-size images and its controls;
  C  every text block in the guarded region is present, the same number of times, except the declared
     removals (the duplicated Journey panels), the declared corrections and the declared additions;
  L  every link, image source and id in the guarded region survives (as a set), plus only the declared
     additions; every inbound anchor still resolves; and (21 Dec 2026, founder instruction, draft PR #289)
     the page carries NO Eircode entry point: no your-plot.html?discovery= link or route anywhere in it,
     the Maker Explorer's data included;
  G  (21 Dec 2026, founder instruction, overhaul in draft) the on-page gallery (PN-LG-GALLERY region, built by
     atlas-tools/prototypes/garden-buildings/build.py) opens <main>, before the homeowner answer and chapter 01: two
     equal choices, Garden Rooms and Garden Homes, switching the gallery in place (#/rooms/, #/homes/); the page's
     browse anchors (#explore-makers, #suppliers, #sg-track, #maker-index, #garden-rooms-at-a-glance) inside it; no
     carousel, horizontal scroller or inner scroll panel; no form or input; only its data and its two scripts; an A-Z
     index equal to the gallery's own makers. The region is checked here as a unit and set aside for rules C/L/O,
     which see the editorial page around it; the supplier gallery, Maker Explorer and at-a-glance table it replaced
     are declared removals (living-garden-added.json, removedSections);
  O  the six chapters run 01-06 in order;
     the decision (chapter 06) is the closing panel and carries Route A, Explore yourself, and not the
     removed Route B (Let PlotNua do the homework);
  F  the decision has no form, input or script and promises no matching, budget fit, referral,
     commission or introduction; no placeholder ("To research", "TBC", "lorem") is published; the
     garden plan says it is illustrative and not to scale;
  D  tags balance; every <details> is native and collapsed.

  python3 atlas-tools/prove-premium-discovery-living-garden.py
  python3 atlas-tools/prove-premium-discovery-living-garden.py --snapshot REF
  python3 atlas-tools/prove-premium-discovery-living-garden.py --diff      (authoring aid)
  python3 atlas-tools/prove-premium-discovery-living-garden.py --faults    (every mutation must be caught)
"""
import html as H, json, os, re, subprocess, sys
from collections import Counter
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = "discovery-living-in-the-garden.html"
BASE = os.path.join(ROOT, "atlas-tools", "premium-discovery", "living-garden-base.json")
MAIN = '<main id="pn-main">'
CLOSE_END = '<section class="related reveal">'
ALLOWED_HEAD = ['<link rel="stylesheet" href="assets/identity/pn-editorial.css?v=2">',
                '<link rel="stylesheet" href="assets/identity/pn-lg-editorial.css?v=1">',
                # 21 Dec 2026 (overhaul, draft): the gallery's shared stylesheet, and the page stylesheet's new version
                '<link rel="stylesheet" href="assets/discovery-gallery/pn-discovery-gallery.css?v=2">',
                # 27 Dec 2026 (founder-approved 28 Dec, PN-FDR-2026-12-28-LG-IMAGE-TYPE-LABELS): image-type labels, captions and the key above the galleries
                '<link rel="stylesheet" href="assets/discovery-gallery/pn-discovery-gallery.css?v=4">',
                '<link rel="stylesheet" href="assets/identity/pn-lg-editorial.css?v=2">',
                # 21 Dec 2026 (draft follow-up): three cards, the Wanderlust feature and the "Before you build" guide
                '<link rel="stylesheet" href="assets/identity/pn-lg-editorial.css?v=3">',
                # 22 Dec 2026 (founder instruction): focused maker and product views, the Wanderlust media in its product view
                '<link rel="stylesheet" href="assets/identity/pn-lg-editorial.css?v=4">',
                '<link rel="stylesheet" href="assets/identity/pn-lg-editorial.css?v=5">',
                '<link rel="stylesheet" href="assets/identity/pn-lg-editorial.css?v=9">']
ALLOWED_HEAD += ['<link rel="stylesheet" href="assets/identity/pn-lg-compare.css?v=1">']   # 30 Dec 2026: the garden office comparison
# Declared head corrections (30 Dec 2026, founder instruction): each exact new line, and the snapshot line it replaces.
HEAD_CORRECTIONS = [
    ('<title>Garden Rooms Ireland \u2013 Compare Prices &amp; Suppliers | PlotNua</title>',
     '<title>Garden Rooms in Ireland: Makers, Prices &amp; Rules | PlotNua</title>'),
    ('"dateModified": "2026-12-30"', '"dateModified": "2026-11-07"')]
COMPARE_BEGIN, COMPARE_END = "<!-- PN-LG-COMPARE v1 \u00b7 BEGIN", "<!-- PN-LG-COMPARE v1 \u00b7 END -->"
GALLERY_BEGIN, GALLERY_END = "<!-- PN-LG-GALLERY v1 · BEGIN", "<!-- PN-LG-GALLERY v1 · END -->"
GALLERY_ANCHORS = ["explore-makers", "suppliers", "sg-track", "maker-index", "garden-rooms-at-a-glance"]
GALLERY_SCRIPTS = ['<script type="application/json" id="dg-data">', '<script src="assets/discovery-gallery/pn-discovery-gallery.js?v=5"></script>',
                   '<script src="assets/discovery-gallery/lg-gallery.js?v=10"></script>']
GALLERY_CSS = [os.path.join(ROOT, "assets", "identity", "pn-lg-editorial.css"), os.path.join(ROOT, "assets", "discovery-gallery", "pn-discovery-gallery.css")]
ROUTES = ["your-plot.html?discovery=garden-room", "your-plot.html?discovery=residential"]
INBOUND = ["explore-makers", "maker-index", "planning-conditions", "discover-your-property", "suppliers", "sg-track",
           "the-same-building", "compare-garden-rooms", "maker-guides"]
GUIDE_ORDER = ['id="before-you-build"', 'id="the-same-building"', 'id="planning-and-use"',
               'id="planning-conditions"', 'id="will-it-fit"', 'class="lg-fig lg-plan"', 'id="compare-garden-rooms"', 'id="maker-guides"', '</main>']
GUIDE_PARTS = ["planning-and-use", "will-it-fit", "compare-garden-rooms"]
WL_DIR = "/assets/suppliers/biobuilds/wanderlust/BIOBUILDS-Wanderlust-48-"
WL_LEAD = WL_DIR + "exterior-01.jpg"
WL_MORE = [WL_DIR + f for f in ("interior-10.jpg", "interior-07.jpg", "interior-09.jpg", "interior-08.jpg", "plan-1-bedroom.png",
                                "exterior-05.jpg", "exterior-04.jpg", "exterior-03.jpg", "exterior-02.jpg", "exterior-06.jpg")]
CHAPTERS = ["The opportunity", "The problem", "The possibility", "What exists today", "The practicalities",
            "The homeowner decision"]
BLOCK = {"p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "summary", "figcaption", "td", "th", "dt", "dd", "caption",
         "blockquote", "label", "button"}
VOID = {"img", "br", "input", "source", "meta", "link", "hr", "wbr", "path", "rect", "circle", "line", "polyline",
        "polygon", "ellipse", "use", "stop", "col", "area", "base", "embed", "param", "track"}

# ---- declared changes (filled in as the approved redesign was implemented) -------------------------------
# Removed: the duplicated upper Journey panel ("What are you considering?") and its continue link; the gallery's
# two-option card moves to chapter 06 (its copy is kept, except the corrected homework sentence below).
REMOVED = [
    # the upper Journey panel, a copy of the closing panel offered earlier in the page
    "What are you considering?",
    "A home Somebody will live there. The residential conditions apply.",
    "A room A garden office, studio, kids’ space, extra room, gym or other non-residential garden space.",
    "Nothing is bought or reserved here. This is an early property check, not planning permission.",
    # its "continue" link, which pointed past it
    "Not ready yet? Keep exploring ↓",
    # the gallery's two-option card: its "explore yourself" copy and both labels move to chapter 06 verbatim;
    # its homework sentence ("...options that match your preferences and budget") is retired, because the
    # Phase 2 brief rules out any matching promise, and its two Journey buttons duplicated the closing panel's
    "Tell us what you’re looking for. We’ll use our Atlas research to help you find options that match your preferences and budget.",
    "A garden room →", "A garden home →",
]
REMOVED_LINKS = ["#the-same-building", "#sg-track"]   # targets of the removed continue link and card; both ids remain
# 21 Dec 2026 (founder instruction, draft PR #289): the page's Eircode entry points are removed: chapter 06 Route B
# and the gallery's two-option card. The two Your Plot routes are no longer links on this page; rule L below refuses
# them if they come back.
REMOVED_LINKS += ROUTES
EIRCODE_ENTRY = re.compile(r'(?:href="|"href":")your-plot\.html\?discovery=')
LOGHOUSE_INDEX_LINK = ("#p-rec6hBlyxKfJEA6C5", "#p-recTtoSx6LPDVshuk")
CORR = []
ADDED = []          # new text blocks (chapter labels, approved new copy); populated below from ADDED_FILE
ADDED_FILE = os.path.join(ROOT, "atlas-tools", "premium-discovery", "living-garden-added.json")
ADDED_LINKS = ["#explore-makers", "#discover-your-property", "#planning-conditions", "#maker-guides"]
ADDED_IDS = ["lg-wl-media", "lg-ch01", "lg-ch02", "lg-ch03", "lg-ch04", "lg-ch05", "lg-ch06", "lg-plan-t", "lg-plan-d"]
ADDED_IMGS = []     # only already-approved assets may be added; declared in ADDED_FILE
PLACEHOLDER = re.compile(r"\bto research\b|\bTBC\b|\bTBD\b|lorem|placeholder|coming soon", re.I)
PROMISE = re.compile(r"\bmatch(?:es|ed|ing)?\b|\bbudget\b|\bcommission|\breferr|\bintroduc|\bpartner|\bguarantee|\bbest\b", re.I)


def norm(s):
    return re.sub(r"\s+", " ", H.unescape(s)).strip()


class Blocks(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.out, self.links, self.imgs, self.ids, self.bad, self.skip = [], [], [], [], [], 0, 0
        self.details = []

    def handle_starttag(self, t, a):
        a = dict(a)
        if a.get("id"): self.ids.append(a["id"])
        if t == "a" and a.get("href"): self.links.append(a["href"])
        if t in ("img", "source") and (a.get("src") or a.get("srcset")):
            self.imgs.append((a.get("src") or a.get("srcset")).split()[0])
        if t == "details": self.details.append(a)
        if t in ("script", "style", "svg"): self.skip += 1
        if t in VOID: return
        self.stack.append([t, []])

    def handle_endtag(self, t):
        if t in VOID: return
        if not self.stack or self.stack[-1][0] != t:
            self.bad += 1
            while self.stack and self.stack[-1][0] != t: self.stack.pop()
            if not self.stack: return
        tag, buf = self.stack.pop()
        if tag in ("script", "style", "svg"): self.skip -= 1
        txt = norm("".join(buf))
        if tag in BLOCK and txt: self.out.append(txt)
        if self.stack: self.stack[-1][1].append("".join(buf) + " ")

    def handle_data(self, d):
        if self.skip or not self.stack: return
        self.stack[-1][1].append(d)


def regions(src):
    a = src.index(MAIN)
    z = src.index(CLOSE_END)
    return src[:src.index("</head>")], src[a:z], src[z:]


def parse(region):
    p = Blocks(); p.feed(region); p.close()
    return p


def snapshot(ref):
    src = subprocess.run(["git", "-C", ROOT, "show", "%s:%s" % (ref, PAGE)], capture_output=True, text=True, check=True).stdout
    head, body, post = regions(src)
    p = parse(body)
    hero = re.search(r'<figure class="pn-compare pn-compare--hero" id="gardenCompare".*?</figure>', src, re.S).group(0)
    d = {"ref": ref, "head": head, "post": post, "hero": hero, "blocks": p.out, "links": sorted(set(p.links)),
         "imgs": sorted(set(p.imgs)), "ids": sorted(set(p.ids))}
    json.dump(d, open(BASE, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("snapshot %s: %d blocks, %d links, %d images, %d ids" % (ref, len(p.out), len(d["links"]), len(d["imgs"]), len(d["ids"])))


def load_added():
    """Declared additions. "supplierCards" (4 Nov 2026, Gardenhouse24): a supplier gallery card added
    after the snapshot is declared here, card by card: its exact text blocks, image and links. Each
    card's image and links must also pass the supplier gallery guard and the Image Rights Gate."""
    if os.path.exists(ADDED_FILE):
        x = json.load(open(ADDED_FILE, encoding="utf-8"))
        blocks, imgs = list(x.get("blocks", [])), list(x.get("imgs", []))
        # "makerAdditions" (6 Nov 2026, Stage 3B East Coast Carpentry): a maker newly published
        # in the Maker Explorer adds exactly one A-Z index entry (its text block and its anchor
        # link), declared here with the founder approval that published it. No image, no card.
        # "atAGlance" (12 Nov 2026, SEO-GRR): the early "Garden rooms in Ireland, compared." block, built
        # by atlas-tools/build-lg-at-a-glance.py from the page's own Maker Explorer data and declared by
        # that builder from its own output (its --check fails if page and declaration drift apart).
        for c in (x.get("supplierCards", []) + x.get("showcaseReferences", []) + x.get("makerAdditions", [])
                  + x.get("guideReferences", []) + x.get("atAGlance", [])):
            blocks += c["blocks"]; imgs += c.get("imgs", [])
        # "beforeYouBuild" (21 Dec 2026, founder instruction, draft): the guide's and the Wanderlust feature's new blocks
        blocks += x.get("beforeYouBuild", {}).get("blocks", [])
        blocks += x.get("podsLegacyLink", {}).get("blocks", [])
        return blocks, imgs
    return [], []


def added_links():
    if os.path.exists(ADDED_FILE):
        x = json.load(open(ADDED_FILE, encoding="utf-8"))
        # "showcaseReferences" (4 Nov 2026, Elm Landscaping): a text-only reference to a maker's
        # PlotNua showcase, declared with its exact blocks and internal links. No image, no card.
        # "guideReferences" (11 Nov 2026, SEO Opportunity 1): a one-sentence text reference to an
        # existing PlotNua guide, declared with its exact block and internal link. No image, no card.
        return [l for c in (x.get("supplierCards", []) + x.get("showcaseReferences", []) + x.get("makerAdditions", [])
                            + x.get("guideReferences", []) + x.get("atAGlance", []))
                for l in c["links"]] + x.get("podsLegacyLink", {}).get("links", [])
    return []


def gallery_region(full):
    if full.count(GALLERY_BEGIN) != 1 or full.count(GALLERY_END) != 1: return None
    a = full.index(GALLERY_BEGIN); z = full.index(GALLERY_END) + len(GALLERY_END)
    return a, z


def strip_gallery(full):
    r = gallery_region(full)
    if not r: return full
    a, z = r
    return full[:a] + full[z:].lstrip("\n")


def compare_region(full):
    if full.count(COMPARE_BEGIN) != 1 or full.count(COMPARE_END) != 1: return None
    return full.index(COMPARE_BEGIN), full.index(COMPARE_END) + len(COMPARE_END)


def strip_compare(full):
    r = compare_region(full)
    return full if not r else full[:r[0]] + full[r[1]:].lstrip("\n")


def check_compare(full):
    """Rule P (31 Dec 2026, founder instruction): the garden office comparison, after the gallery and guide at the end of <main>. It must be exactly
    what atlas-tools/build-lg-office-compare.py writes from the published Atlas universe (its own rules and planted faults
    run with --faults), be readable without JavaScript, and ask for nothing."""
    r = compare_region(full)
    if not r: return ["P the garden office comparison is missing (or repeated)"]
    g, bad = full[r[0]:r[1]], []
    start = full.index(MAIN) + len(MAIN)
    end = full.index("</main>", start)
    if not (start <= r[0] < r[1] < end) or full[r[1]:end].strip():
        bad.append("P the comparison must close <main>, after the gallery and guide")
    if re.search(r"<form\b|<input\b|<textarea\b|<noscript|eircode|your-plot\.html", g, re.I): bad.append("P the comparison carries a form, an input or an Eircode route")
    if re.findall(r"<script\b[^>]*>", g) != ['<script src="assets/identity/pn-lg-compare.js?v=1" defer>']: bad.append("P the comparison runs an undeclared script")
    if len(re.findall(r"<table\b", g)) != 1 or not 3 <= g.count('<tr role="row" class="is-') <= 6: bad.append("P one table of three to six buildings is required")
    import importlib.util as iu
    sp = iu.spec_from_file_location("lg_compare", os.path.join(ROOT, "atlas-tools", "build-lg-office-compare.py"))
    m = iu.module_from_spec(sp); sp.loader.exec_module(m)
    _p, rows, uni, holds, listed = m.load()
    bad += ["P " + x for x in m.problems(rows, uni, holds, listed)]
    if not bad and m.region(rows, uni, m.as_of()).rstrip("\n") != g: bad.append("P the comparison is not the builder's own output: run atlas-tools/build-lg-office-compare.py")
    return bad


def check_gallery(full):
    """Rule G: the on-page gallery as a unit."""
    bad = []
    r = gallery_region(full)
    if not r: return ["G the on-page gallery region is missing (or repeated)"]
    a, z = r
    g = full[a:z]
    main = full.index(MAIN) + len(MAIN)
    # 31 Dec 2026: nothing may sit between the hero and the gallery; comparison (rule P) follows the guide.
    if full[main:a].strip(): bad.append("G the gallery must open <main>, directly under the hero and before the homeowner answer")
    byb, ans = full.find('id="before-you-build"'), full.find('id="homeowner-answer"')
    if not (z < byb < ans):
        bad.append("G Garden Rooms must be followed by the guide and its homeowner answer")
    pods_page = "discovery-pods-and-unusual-spaces.html"
    listing = json.load(open(ADDED_FILE, encoding="utf-8"))
    pods_approval = listing["podsAndUnusualSpaces"]
    expected_links = pods_approval["entryLinks"]
    page = open(os.path.join(ROOT, pods_page), encoding="utf-8").read()
    entries = re.findall(r'<article class="lg-pods-entry(?: lg-pods-entry--illustrated)?"([^>]*)>(.*?)</article>', page, re.S)
    if len(entries) != pods_approval["entryCount"] or [url for _, entry in entries for url in parse(entry).links] != expected_links:
        bad.append("G the dedicated Pods page must keep every approved model and original-image link")
    with open(os.path.join(ROOT, "image-provenance-records.json"), encoding="utf-8") as handle:
        approved = {r["product_key"]: r["asset"] for r in json.load(handle)["records"]
                    if r.get("decision_ref") in pods_approval["illustrationDecisions"]
                    and r["asset"].startswith("assets/disc008/img/")}
    shown = {}
    for attrs, entry in entries:
        design = re.fullmatch(r' data-pod-design="([a-z0-9-]+)"', attrs)
        images = parse(entry).imgs
        if re.search(r'<(?:picture|source|object|svg|video|iframe)\b|(?:srcset|poster)\s*=|url\(', entry, re.I):
            bad.append("G the dedicated Pods entries may only show approved local illustrations")
        if not design:
            if attrs or images or re.search(r'<img\b', entry, re.I):
                bad.append("G an unillustrated Pods entry must link to the original image")
            continue
        key = design[1]
        if key in shown or images != [approved.get(key)] or len(re.findall(r'<img\b', entry, re.I)) != 1:
            bad.append("G each illustrated Pods entry must show its approved local illustration")
        shown[key] = images
    if set(shown) != set(approved):
        bad.append("G the dedicated Pods page must show each approved illustration once")
    if 'class="lg-pods-entry"' in full or 'class="lg-pods-nested"' in full:
        bad.append("G the Pods catalogue must appear only on its dedicated page")
    legacy = re.findall(r'<p class="lg-pods-legacy" id="pods">(.*?)</p>', full, re.S)
    if len(legacy) != 1 or parse(legacy[0]).links != [pods_page]:
        bad.append("G the old Pods bookmark must link to the dedicated page")
    cover = re.search(r'<figure class="pods-cover">(.*?)</figure>', page, re.S)
    if not cover or parse(cover[1]).imgs != listing["podsAndUnusualSpaces"]["coverImages"] or "AI-generated illustration" not in cover[1]:
        bad.append("G the dedicated Pods page must retain its approved labelled cover")
    if 'id="wanderlust-gallery"' in full: bad.append("G the shared Wanderlust feature must not return below the maker tiles")
    for an in GALLERY_ANCHORS:
        if g.count('id="%s"' % an) != 1: bad.append("G anchor #%s must be in the gallery, once" % an)
    sw = re.search(r'<nav class="lg-gx-switch lg-gx-switch--d"[^>]*>(.*?)</nav>', g, re.S)
    # 21 Dec 2026 (founder refinement): ONE SET PER LAYOUT. The same cards, once in the gallery (desktop) and once under the
    # page title, above the Before/Possible slider (phones and portrait tablets); nowhere else. (Founder follow-up, same day:
    # The two collections are followed by the guide.
    if full.count('class="lg-gx-opt') != 8 or full.count('<nav class="lg-gx-switch') != 2:
        bad.append("G the page must carry exactly one set of four cards per layout")
    hero = full[full.find('id="dHeroCopy"'):full.find('</header>', full.find('id="dHeroCopy"'))] if 'id="dHeroCopy"' in full else ""
    swm = re.search(r'<nav class="lg-gx-switch lg-gx-switch--m"[^>]*>(.*?)</nav>', hero, re.S)
    if not swm: bad.append("G the phone choices are not in the hero copy")
    else:
        # directly under the page title: nothing but the builder's marker comment between the title and the cards
        i_h1, i_m = hero.find("</h1>"), hero.find('<nav class="lg-gx-switch lg-gx-switch--m"')
        if not (0 <= i_h1 < i_m) or re.sub(r"<!--.*?-->|\s+", "", hero[i_h1 + 5:i_m], flags=re.S):
            bad.append("G the phone choices must sit directly under the page title")
        if sw and re.sub(r"\s+", " ", swm.group(1)).strip() != re.sub(r"\s+", " ", sw.group(1)).strip():
            bad.append("G the phone and desktop choices differ")
    css = open(GALLERY_CSS[0], encoding="utf-8").read()
    if ".lg-gx-switch--m{ display:none; }" not in css or ".lg-gx-switch--d{ display:none; }" not in css:
        bad.append("G the styles do not show exactly one pair per layout")
    links = parse(sw.group(1)).links if sw else []
    expected = ["discovery-living-in-the-garden-garden-rooms.html",
                "discovery-living-in-the-garden-garden-homes.html", pods_page,
                "discovery-living-in-the-garden-before-you-build.html"]
    if links != expected:
        bad.append("G the four choices must link to the standalone pages in order")
    elif sw:
        opts = re.findall(r'<a class="lg-gx-opt" href="[^"]+">(.*?)</a>', sw.group(1), re.S)
        shape = [re.sub(r">[^<]*<", "><", text) for text in opts]
        if len(shape) != 2 or shape[0] != shape[1]:
            bad.append("G the two choices are not equally weighted (different markup)")
        elif "Garden Rooms" not in opts[0] or "Garden Homes" not in opts[1]:
            bad.append("G the choices are not labelled Garden Rooms and Garden Homes")
        gd = re.findall(r'<a class="lg-gx-opt lg-gx-opt--guide" href="discovery-living-in-the-garden-before-you-build.html">(.*?)</a>', sw.group(1), re.S)
        if len(gd) != 1 or "Planning rules, costs and what to check." not in gd[0]:
            bad.append("G the last card must be the standalone guide")
        if full.count('id="before-you-build"') != 1 or not re.search(r'<h2 class="lg-byb-h" id="before-you-build">Before you build</h2>', full):
            bad.append("G the guide card's target must be the guide's heading, once")
    if re.search(r"<form\b|<input\b|<textarea\b|workers\.dev|fetch\s*\(", g, re.I): bad.append("G the gallery carries a form, input or request")
    scripts = re.findall(r"<script\b[^>]*>", g)
    if sorted(scripts) != sorted(s.split("</script>")[0] if s.endswith("</script>") else s for s in
                                 [GALLERY_SCRIPTS[0]] + [x.replace("</script>", "") for x in GALLERY_SCRIPTS[1:]]):
        bad.append("G the gallery runs scripts other than its data and its two files: %s" % scripts)
    if re.search(r"pn-sg-track|scroll-snap|carousel|data-sg-|aria-roledescription=\"carousel", g, re.I): bad.append("G a carousel or scroller is in the gallery")
    if re.search(r'style="[^"]*(overflow|scroll-snap)', g, re.I): bad.append("G an inner scroll panel in the gallery's markup")
    for css in GALLERY_CSS:
        t = open(css, encoding="utf-8").read()
        for rule in re.findall(r"[^{}]*(?:\.lg-gx|\.pn-dg)[^{}]*\{[^}]*\}", t):
            if re.search(r"overflow(-x|-y)?\s*:\s*(auto|scroll)|scroll-snap", rule): bad.append("G an inner scroll panel in the gallery's styles: " + rule.strip()[:90])
    m = re.search(r'<script type="application/json" id="dg-data">(.*?)</script>', g, re.S)
    try:
        D = json.loads(m.group(1).replace("<\\/", "</")) if m else None
    except ValueError:
        D = None
    if not D: return bad + ["G the gallery data is missing or unreadable"]
    az = re.search(r'<details class="lg-gx-az" id="maker-index">(.*?)</details>', g, re.S)
    if not az: bad.append("G the A-Z index is missing")
    else:
        got = re.findall(r'<a href="discovery-living-in-the-garden-maker.html#/(rooms|homes)/g/([^"]+)">', az.group(1))
        want = [("rooms", m_["key"]) for m_ in sorted(D["makers"], key=lambda m_: m_["name"].lower())] + \
               [("homes", m_["key"]) for m_ in sorted(D["homes"]["makers"], key=lambda m_: m_["name"].lower())]
        if got != want: bad.append("G the A-Z index does not list the gallery's own makers")
    # Names: the Maker Explorer's rules (build-maker-explorer.py): no PlotNua research note and no endorsement word in a
    # public name; a governed display name is used where Atlas's name carries a note.
    import importlib.util as _iu
    _argv = sys.argv; sys.argv = [_argv[0]]
    try:
        _sp = _iu.spec_from_file_location("mxr", os.path.join(ROOT, "atlas-tools", "build-maker-explorer.py"))
        mxr = _iu.module_from_spec(_sp); _sp.loader.exec_module(mxr)
    finally:
        sys.argv = _argv
    for p_ in D["products"] + D["homes"]["products"]:
        if mxr.ANNOTATION_RE.search(p_["name"]): bad.append("G a research note is in a public name: %s" % p_["id"])
        if any(w in p_["name"].lower() for w in mxr.BANNED): bad.append("G an endorsement word is in a public name: %s" % p_["id"])
        if p_["id"] in mxr.DISPLAY_NAME_BY_ID and p_["name"] != mxr.DISPLAY_NAME_BY_ID[p_["id"]]["display"]:
            bad.append("G %s is not shown by its governed display name" % p_["id"])
    for m_ in D["makers"] + D["homes"]["makers"]:
        if any(w in m_["name"].lower() for w in mxr.BANNED): bad.append("G an endorsement word is in a maker name: %s" % m_["key"])
    for kind, makers, prods in (("rooms", D["makers"], D["products"]), ("homes", D["homes"]["makers"], D["homes"]["products"])):
        ids = {p_["id"] for p_ in prods}
        if len(ids) != len(prods): bad.append("G %s: a building is listed twice" % kind)
        if {i for m_ in makers for i in m_["products"]} != ids: bad.append("G %s: makers and buildings disagree" % kind)
        if not re.search(r'href="discovery-living-in-the-garden-garden-%s.html"[^>]*>.*?%d garden %s' % (kind, len(prods), "rooms" if kind == "rooms" else "homes"), g, re.S):
            bad.append("G %s: the choice's count is not the gallery's own" % kind)
    return bad


def check_wanderlust(full):
    """Rule W (22 Dec 2026, founder instruction): the BIOBUILDS Wanderlust photographs and plan belong to its own product view
    only. On the page they are one inert <template id="lg-wl-media"> directly after the gallery (nothing shown or loaded
    until that view copies it in): the same eleven files, the winter exterior first, each in its own figure with its linked
    credit, and nothing else in it. The gallery script names it for the Wanderlust product alone."""
    bad = []
    a, z = full.find("<!-- PN-LG-WANDERLUST · BEGIN"), full.find("<!-- PN-LG-WANDERLUST · END -->")
    g = gallery_region(full)
    if a < 0 or z < a: return ["W the Wanderlust media template is missing"]
    if not g or full[g[1]:a].strip(): bad.append("W the Wanderlust media template must come directly after the maker tiles")
    w = full[a:z]
    t = re.search(r'<template id="lg-wl-media">(.*?)</template>', w, re.S)
    if not t: return bad + ["W the Wanderlust media must be an inert template (#lg-wl-media)"]
    if re.sub(r'<template id="lg-wl-media">.*?</template>', '', re.sub(r'<!--.*?-->', '', w, flags=re.S), flags=re.S).strip():
        bad.append("W nothing but the template may sit in the Wanderlust region")
    figs = re.findall(r'<figure class="wanderlust-media-item[^"]*">(.*?)</figure>', t.group(1), re.S)
    imgs = [re.search(r'<img src="([^"]+)"', f).group(1) for f in figs if re.search(r'<img src="([^"]+)"', f)]
    if not imgs or imgs[0] != WL_LEAD: bad.append("W the winter exterior must lead the product view's photographs")
    if sorted(imgs) != sorted([WL_LEAD] + WL_MORE) or len(figs) != 11: bad.append("W the template must hold the eleven Wanderlust files, one figure each")
    for f in figs:
        src = re.search(r'<img src="([^"]+)"', f)
        plan = bool(src) and src.group(1).endswith("plan-1-bedroom.png")
        if ('<a href="https://www.biobuilds.com/ie">%s: BIOBUILDS</a>' % ("Plan" if plan else "Photo")) not in f:
            bad.append("W every Wanderlust photograph and the plan must keep its linked credit")
            break
    js = open(os.path.join(ROOT, "assets", "discovery-gallery", "lg-gallery.js"), encoding="utf-8").read()
    data = re.search(r'<script type="application/json" id="dg-data">(.*?)</script>', full, re.S)
    hm = json.loads(data.group(1).replace("<\\/", "</")).get("homesMedia", {}) if data else {}
    if hm != {"recIBexeX8au55mVn": "lg-wl-media"} or "MEDIA[p.id]" not in js or "homesFeature" in js:
        bad.append("W the media must be named for the Wanderlust product view alone (homesMedia), with no on-page feature link")
    return bad


def check(src, base, full=None):
    bad = []
    if full is not None:
        bad += check_gallery(full) + check_compare(full)
    added, added_imgs = load_added()
    try:
        head, body, post = regions(src)
    except ValueError:
        return ["H the guarded region markers are missing"]
    # H
    bh = base["head"]
    for new, old in HEAD_CORRECTIONS:
        if head.count(new) != 1: bad.append("H a declared head line is missing: " + new)
        head = head.replace(new, old)
    for l in ALLOWED_HEAD:
        head = head.replace(l + "\n", "").replace(l, "")
    if re.sub(r"\s+", "", head) != re.sub(r"\s+", "", bh):
        bad.append("H the head changed beyond the declared stylesheets")
    if post != base["post"]:
        bad.append("H the page after the closing Journey panel changed")
    # S
    m = re.search(r'<figure class="pn-compare pn-compare--hero" id="gardenCompare".*?</figure>', src, re.S)
    if not m or m.group(0) != base["hero"]:
        bad.append("S the Before/Possible hero slider changed")
    elif 'data-start="100"' not in m.group(0) or len(re.findall(r"<img\b", m.group(0))) < 2:
        bad.append("S the slider must start at BEFORE with two images")
    # C
    p = parse(body)
    have, want = Counter(p.out), Counter(base["blocks"])
    removed = list(REMOVED)
    if os.path.exists(ADDED_FILE):
        # Declared removals (4 Nov 2026, founder approval 'DISC-008 homeowner experience improvement'):
        # the three comparison introductions consolidated into one; each removed block named exactly.
        removed += json.load(open(ADDED_FILE, encoding="utf-8")).get("removedBlocks", [])
        # 21 Dec 2026 (overhaul, draft): whole sections replaced by the on-page gallery, each declared with its reason
        for sec in json.load(open(ADDED_FILE, encoding="utf-8")).get("removedSections", []):
            removed += sec["blocks"]
    for r in removed:
        want[norm(r)] -= 1
    corr = list(CORR)
    if os.path.exists(ADDED_FILE):
        # Declared text-block corrections (4 Nov 2026, Powersheds Irish availability): an exact
        # old -> new pair for a block that a targeted Atlas correction rewrote.
        corr += [(c.get("why", ""), c["from"], c["to"])
                 for c in json.load(open(ADDED_FILE, encoding="utf-8")).get("blockCorrections", [])]
    for _c, old, new in corr:
        want[norm(old)] -= 1; want[norm(new)] += 1
    for a in added:
        want[norm(a)] += 1
    want = +want
    missing = want - have
    extra = have - want
    for t, n in missing.items():
        bad.append("C missing text block (x%d): %s" % (n, t[:110]))
    for t, n in extra.items():
        bad.append("C undeclared text block (x%d): %s" % (n, t[:110]))
    # L
    links, imgs, ids = set(p.links), set(p.imgs), set(p.ids)
    secs = json.load(open(ADDED_FILE, encoding="utf-8")).get("removedSections", []) if os.path.exists(ADDED_FILE) else []
    sec_links = {l for c in secs for l in c["links"]}
    sec_imgs = {i for c in secs for i in c["imgs"]}
    sec_ids = {i for c in secs for i in c["ids"]}
    expected_links = set(base["links"]) - set(REMOVED_LINKS) - sec_links
    expected_links.discard(LOGHOUSE_INDEX_LINK[0])
    if LOGHOUSE_INDEX_LINK[1] not in sec_links: expected_links.add(LOGHOUSE_INDEX_LINK[1])
    for l in sorted(expected_links - links):
        bad.append("L link lost: " + l)
    allowed_links = set(base["links"]) | {LOGHOUSE_INDEX_LINK[1]} | set(ADDED_LINKS) | set(added_links())
    for l in sorted(links - allowed_links):
        bad.append("L undeclared link: " + l)
    # Declared image replacements (2 Dec 2026, Powersheds customer photographs): an exact
    # old -> new pair for an image a governed builder swapped. The old image may then be
    # absent and the new one present; nothing else is relaxed.
    img_corr = (json.load(open(ADDED_FILE, encoding="utf-8")).get("imgCorrections", [])
                if os.path.exists(ADDED_FILE) else [])
    replaced = {c["from"] for c in img_corr}
    for i in base["imgs"]:
        if i not in imgs and i not in replaced and i not in sec_imgs: bad.append("L image lost: " + i)
    for c in img_corr:
        if c["to"] not in imgs and c["to"] not in sec_imgs: bad.append("L declared replacement image missing: " + c["to"])
    for i in imgs - set(base["imgs"]) - set(added_imgs) - {c["to"] for c in img_corr}:
        bad.append("L undeclared image: " + i)
    rem_ids = json.load(open(ADDED_FILE, encoding="utf-8")).get("removedIds", []) if os.path.exists(ADDED_FILE) else []
    for i in base["ids"]:
        if i not in ids and i not in rem_ids and i not in sec_ids: bad.append("L id lost: " + i)
    ref_ids = []
    if os.path.exists(ADDED_FILE):
        _x = json.load(open(ADDED_FILE, encoding="utf-8"))
        ref_ids = [i for c in _x.get("showcaseReferences", []) + _x.get("atAGlance", []) for i in c.get("ids", [])]
        ref_ids += _x.get("beforeYouBuild", {}).get("ids", [])
        ref_ids += _x.get("podsLegacyLink", {}).get("ids", [])
    for i in ids - set(base["ids"]) - set(ADDED_IDS) - set(ref_ids):
        bad.append("L undeclared id: " + i)
    whole = full if full is not None else src
    if EIRCODE_ENTRY.search(whole):
        bad.append("L an Eircode entry point is on the page: " + EIRCODE_ENTRY.search(whole).group(0))
    for a in INBOUND:
        if whole.count('id="%s"' % a) != 1: bad.append("L inbound anchor missing or repeated: #" + a)
    # W (21 Dec 2026, founder instruction, draft follow-up): the BIOBUILDS Wanderlust feature, directly after the gallery
    bad += check_wanderlust(whole)
    # O (21 Dec 2026, same instruction): the six chapters gave way to one guide, "Before you build": the comparison, then
    # Planning and use, Will it fit? and What will it cost?, each with a short answer and a next step; then, after </main>,
    # the decision (chapter 06 kept as the closing panel's label).
    pos = [body.find(x) for x in GUIDE_ORDER]
    for x, i in zip(GUIDE_ORDER, pos):
        if i < 0: bad.append("O the guide is missing " + x)
    if -1 not in pos and pos != sorted(pos):
        bad.append("O the guide's parts are out of order")
    for sid in GUIDE_PARTS:
        i = body.find('id="%s"' % sid); j = body.find("</section>", body.find("<h2", i)) if i >= 0 else -1
        part = body[i:body.find('<section class="article-section lg-byb-sec"', i + 10) if body.find('<section class="article-section lg-byb-sec"', i + 10) > 0 else body.find("</main>")]
        if i < 0: continue
        if part.count('class="lg-next"><span>Next step</span>') != 1: bad.append("O %s needs one next step" % sid)
        if sid == "planning-and-use":
            # final editorial pass (21 Dec 2026): separate, labelled entries for garden rooms and garden homes
            ents = re.findall(r'<div class="lg-pu-e is-(room|home)">\s*<h3>(Garden rooms|Garden homes)</h3>', part)
            if ents != [("room", "Garden rooms"), ("home", "Garden homes")]:
                bad.append("O planning-and-use needs a Garden rooms entry and a Garden homes entry, in that order")
        elif part.count('class="lg-ans"') != 1: bad.append("O %s needs one short answer" % sid)
    i6 = body.find('id="lg-ch06"'); dec = body.find('id="discover-your-property"')
    if not (body.find("</main>") < dec < i6 and i6 - dec < 4000) or "The homeowner decision" not in body[i6:i6 + 300]:
        bad.append("O the decision must be in the closing panel, labelled The homeowner decision")
    dec = body[body.find('id="discover-your-property"'):] if 'id="discover-your-property"' in body else ""
    if "Explore yourself" not in dec: bad.append("O route missing from the decision: Explore yourself")
    if "Let PlotNua do the homework" in re.sub(r"<!--.*?-->", " ", dec, flags=re.S):
        bad.append("O the removed Route B is in the decision")
    # F
    if dec:
        if re.search(r"<form\b|<input\b|<textarea\b|<select\b|<script\b|workers\.dev|fetch\s*\(", dec, re.I):
            bad.append("F the decision carries a form, input or script")
        vis = norm(re.sub(r"<!--.*?-->|<[^>]+>", " ", dec, flags=re.S))
        if PROMISE.search(vis):
            bad.append("F the decision makes a commercial promise: " + PROMISE.search(vis).group(0))
    visible = norm(re.sub(r"<!--.*?-->|<script.*?</script>|<style.*?</style>|<[^>]+>", " ", body, flags=re.S))
    if PLACEHOLDER.search(visible):
        bad.append("F placeholder text published: " + PLACEHOLDER.search(visible).group(0))
    plan = re.search(r"<figure class=\"[^\"]*\blg-plan\b.*?</figure>", body, re.S)
    if not plan:
        bad.append("F the garden plan is missing")
    elif not re.search(r"illustrative", plan.group(0), re.I) or not re.search(r"not to scale", plan.group(0), re.I):
        bad.append("F the garden plan must say it is illustrative and not to scale")
    # A (12 Nov 2026, SEO-GRR): the early "Garden rooms in Ireland, compared." block must still say exactly
    # what its builder derives from the page's own Maker Explorer data (counts, availability, price kinds,
    # freshness dates) and the makers' profiles. Run here so the Image rights gate refuses a stale block.
    if "PN-LG-AT-A-GLANCE v1 · BEGIN" in src:
        import importlib.util
        spec = importlib.util.spec_from_file_location("lg_glance", os.path.join(ROOT, "atlas-tools", "build-lg-at-a-glance.py"))
        lg = importlib.util.module_from_spec(spec); spec.loader.exec_module(lg)
        try:
            fresh = lg.build(src)
        except SystemExit as e:
            bad.append("A the at-a-glance builder refuses: %s" % e)
        else:
            if lg.current_block(src) != fresh:
                bad.append("A the at-a-glance block no longer matches the Maker Explorer data: run atlas-tools/build-lg-at-a-glance.py")
    # D
    if p.bad or p.stack:
        bad.append("D tags do not balance (%d mismatches, %d open)" % (p.bad, len(p.stack)))
    for d in p.details:
        if "open" in d: bad.append("D a <details> is open by default")
    return bad


FAULTS = [
    ("the comparison removed", strip_compare, "P"),
    ("the comparison moved above the gallery", lambda s: strip_compare(s).replace(MAIN, MAIN + "\n" + s[compare_region(s)[0]:compare_region(s)[1]], 1), "P"),
    ("the comparison moved before the guide", lambda s: strip_compare(s).replace(GALLERY_END, GALLERY_END + "\n" + s[compare_region(s)[0]:compare_region(s)[1]], 1), "P"),
    ("the comparison moved outside main", lambda s: strip_compare(s).replace("</main>", "</main>\n" + s[compare_region(s)[0]:compare_region(s)[1]], 1), "P"),
    ("a comparison price edited by hand", lambda s: s.replace('<b class="lgc-fig">\u20ac11,250</b>', '<b class="lgc-fig">\u20ac10,250</b>', 1), "P"),
    ("an unconfirmed VAT position shown as included", lambda s: s.replace('class="lgc-s is-unk">Not confirmed', 'class="lgc-s is-inc">Included', 1), "P"),
    ("an Eircode route added to the comparison", lambda s: s.replace(COMPARE_END, '<a href="your-plot.html">x</a>' + COMPARE_END, 1), "P"),
    ("something else placed between the hero and the gallery", lambda s: s.replace(MAIN, MAIN + "<p>x</p>", 1), "G"),
    ("something else placed after the comparison in main", lambda s: s.replace(COMPARE_END, COMPARE_END + "<p>x</p>", 1), "P"),
    ("the search title changed", lambda s: s.replace("Compare Prices &amp; Suppliers | PlotNua</title>", "x</title>", 1), "H"),
    ("the Pods cards point to a section on the Garden Buildings page again",
     lambda s: s.replace('class="lg-gx-opt lg-gx-opt--pods" href="discovery-pods-and-unusual-spaces.html"',
                         'class="lg-gx-opt lg-gx-opt--pods" href="#pods"'), "G"),
    ("the Pods catalogue appears on the Garden Buildings page again",
     lambda s: s.replace('<p class="lg-pods-legacy"', '<div class="lg-pods-entry"></div><p class="lg-pods-legacy"'), "G"),
    ("hero start moved to POSSIBLE", lambda s: s.replace('data-start="100"', 'data-start="0"', 1), "S"),
    ("a planning fact edited", lambda s: s.replace("The planning minimum is 0.6&nbsp;m", "The planning minimum is 0.5&nbsp;m", 1), "C"),
    # 6 Nov 2026: the figure follows the cost evidence (245 -> 240); the fault now edits whatever it is.
    ("a price figure edited", lambda s: re.sub(r"(\d+)( garden-room products with a euro price)",
                                                lambda m: str(int(m.group(1)) + 1) + m.group(2), s, count=1), "C"),
    ("a price block removed", lambda s: re.sub(r"<li><span class=\"dq-fact\">\d+ do not publish.*?</li>", "", s, count=1, flags=re.S), "C"),
    ("a notice dropped", lambda s: s.replace("Separately, tell Building Control.", "", 1), "C"),
    ("an Eircode route put back in the decision", lambda s: s.replace('<p class="lg-route-k">Explore yourself</p>', '<p class="lg-route-k">Explore yourself</p><a href="your-plot.html?discovery=residential">A home</a>', 1), "L"),
    ("an Eircode route put back in the gallery data", lambda s: s.replace('{"makers":[', '{"href":"your-plot.html?discovery=residential","makers":[', 1), "L"),
    ("Route B put back", lambda s: s.replace('<p class="lg-route-k">Explore yourself</p>', '<p class="lg-route-k">Explore yourself</p><p>Let PlotNua do the homework</p>', 1), "O"),
    ("the explorer anchor renamed", lambda s: s.replace('id="explore-makers"', 'id="makers"', 1), "L"),
    ("a maker guide link changed", lambda s: s.replace('href="all-in-one-cabins-garden-rooms.html"', 'href="https://example.com/"', 1), "L"),
    ("the guide's parts reordered", lambda s: s.replace('id="will-it-fit"', 'id="X-fit"', 1).replace('id="planning-and-use"', 'id="will-it-fit"', 1).replace('id="X-fit"', 'id="planning-and-use"', 1), "O"),
    ("a part's next step removed", lambda s: s.replace('<p class="lg-next"><span>Next step</span> Pace out', '<p>Pace out', 1), "O"),
    ("the garden homes entry dropped from Planning and use", lambda s: s.replace('<div class="lg-pu-e is-home">\n        <h3>Garden homes</h3>', '<div class="lg-pu-e">\n        <h3>Homes</h3>', 1), "O"),
    ("a key qualification dropped beside a headline limit", lambda s: s.replace(', though it still needs no planning application.', '.', 1), "C"),
    ("a part's short answer removed", lambda s: s.replace('<p class="lg-ans">For a garden home', '<p>For a garden home', 1), "O"),
    ("route A dropped", lambda s: s.replace("Explore yourself", "Explore", 99), "O"),
    ("a form added to the decision", lambda s: s.replace('id="discover-your-property">', 'id="discover-your-property"><form></form>', 1), "F"),
    ("a matching promise added", lambda s: s.replace('<p class="lg-route-k">Explore yourself</p>', '<p class="lg-route-k">Explore yourself</p><p>We match you with the best maker.</p>', 1), "F"),
    ("placeholder published", lambda s: s.replace("</main>", "<p>To research</p></main>", 1), "F"),
    ("plan scale label removed", lambda s: s.replace("not to scale", "", 99).replace("Not to scale", "", 99), "F"),
    ("details opened", lambda s: s.replace('<details class="faq-item">', '<details class="faq-item" open>', 1), "D"),
    ("footer edited", lambda s: s.replace("Related Discoveries", "Related", 1), "H"),
    ("undeclared stylesheet", lambda s: s.replace("</head>", '<link rel="stylesheet" href="x.css">\n</head>', 1), "H"),
    ("a pricing caution edited", lambda s: s.replace("Before comparing two prices, get the same three answers", "Before comparing two prices, get two answers", 1), "C"),
    ("an undeclared maker block added to the cost part", lambda s: s.replace('What will it cost?</h2>', 'What will it cost?</h2><p>Invented Garden Co</p>', 1), "C"),
    ("a planning qualification dropped from the guide", lambda s: s.replace('No notice to the council, if it meets the conditions.', 'No notice to the council.', 1), "C"),
    # rule G (21 Dec 2026): the on-page gallery
    ("the gallery moved below the guide's comparison", lambda s: _move_gallery(s), "G"),
    ("a third choice added to the switch", lambda s: s.replace('</nav>\n  </div>\n', '<a class="lg-gx-opt" href="#/sheds/" data-k="sheds"><span class="lg-gx-t">Sheds</span></a></nav>\n  </div>\n', 1), "G"),
    ("the two choices made unequal", lambda s: s.replace('<span class="lg-gx-t">Garden Homes</span>', '<span class="lg-gx-t">Garden Homes</span><b>New</b>', 1), "G"),
    ("a carousel put in the gallery", lambda s: s.replace('<div class="pn-dg lg-dg"', '<div class="pn-sg-track"></div><div class="pn-dg lg-dg"', 1), "G"),
    ("an inner scroll panel in the gallery", lambda s: s.replace('<div class="pn-dg lg-dg" id="lg-dg"', '<div class="pn-dg lg-dg" id="lg-dg" style="max-height:600px;overflow-y:auto"', 1), "G"),
    ("a maker dropped from the A-Z index", lambda s: re.sub(r'<li><a href="discovery-living-in-the-garden-maker.html#/rooms/g/[^"]+">[^<]*</a> <span>[^<]*</span></li>', '', s, count=1), "G"),
    ("the #suppliers anchor removed", lambda s: s.replace('<span class="lg-gx-anchor" id="suppliers"></span>', '', 1), "G"),
    ("a research note in a public name", lambda s: s.replace('"name":"The Scannal"', '"name":"The Scannal (listed under Two Bed)"', 1), "G"),
    ("a second pair of choices on phones", lambda s: s.replace('<!-- PN-LG-GALLERY v1 · MOBILE CHOICES · END -->', '<!-- PN-LG-GALLERY v1 · MOBILE CHOICES · END --><nav class="lg-gx-switch"><a class="lg-gx-opt" href="#/rooms/">Rooms</a><a class="lg-gx-opt" href="#/homes/">Homes</a></nav>', 1), "G"),
    ("the phone choices moved below the slider", lambda s: _move_mobile(s), "G"),
    ("the phone choices reworded", lambda s: s.replace('For work or leisure: offices', 'For work, leisure or living: offices', 1), "G"),
    # 21 Dec 2026 (draft follow-up): the third card, the Wanderlust feature and the guide
    ("the guide card dropped from the desktop set", lambda s: re.sub(r'\n    <a class="lg-gx-opt lg-gx-opt--guide" href="discovery-living-in-the-garden-before-you-build.html">.*?</a>', '', s, count=1, flags=re.S), "G"),
    ("the guide card pointed elsewhere", lambda s: s.replace('lg-gx-opt--guide" href="discovery-living-in-the-garden-before-you-build.html"', 'lg-gx-opt--guide" href="#planning-conditions"', 2), "G"),
    ("the guide card made a collection", lambda s: s.replace('lg-gx-opt--guide" href="discovery-living-in-the-garden-before-you-build.html"', 'lg-gx-opt--guide" href="discovery-living-in-the-garden-before-you-build.html" data-k="guide"', 2), "G"),
    ("the guide's heading renamed", lambda s: s.replace('id="before-you-build">Before you build</h2>', 'id="guide">Before you build</h2>', 1), "G"),
    ("the phone cards moved below the title's subtitle", lambda s: s.replace('<h1>Garden Rooms in Ireland</h1>', '<h1>Garden Rooms in Ireland</h1>\n    <p class="subtitle">x</p>', 1), "G"),
    ("Wanderlust moved below the guide", lambda s: _move_wl(s), "W"),
    # 22 Dec 2026 (founder instruction): the Wanderlust media in its own product view only
    ("the Wanderlust lead credit removed", lambda s: s.replace('data-kind="Photograph" loading="lazy" decoding="async"><span class="dg-chip">Photograph</span><figcaption><a href="https://www.biobuilds.com/ie">Photo: BIOBUILDS</a></figcaption></figure>', 'data-kind="Photograph" loading="lazy" decoding="async"><span class="dg-chip">Photograph</span></figure>', 1), "W"),
    ("a Wanderlust photograph made the lead", lambda s: s.replace('BIOBUILDS-Wanderlust-48-exterior-01.jpg', 'BIOBUILDS-Wanderlust-48-exterior-0X.jpg', 1).replace('BIOBUILDS-Wanderlust-48-exterior-04.jpg" width', 'BIOBUILDS-Wanderlust-48-exterior-01.jpg" width', 1).replace('exterior-0X.jpg', 'exterior-04.jpg', 1), "W"),
    ("the Wanderlust media shown as a page feature again", lambda s: s.replace('<template id="lg-wl-media">', '<div id="lg-wl-media">', 1).replace('</template>\n<!-- PN-LG-WANDERLUST · END -->', '</div>\n<!-- PN-LG-WANDERLUST · END -->', 1), "W"),
    ("the shared Wanderlust feature restored below the tiles", lambda s: s.replace('<!-- PN-LG-WANDERLUST · END -->', '<!-- PN-LG-WANDERLUST · END -->\n<section id="wanderlust-gallery" class="wl-feature"><h2>BIOBUILDS Wanderlust</h2></section>', 1), "G"),
    ("a form in the gallery", lambda s: s.replace('<div class="pn-dg lg-dg"', '<form><input name="eircode"></form><div class="pn-dg lg-dg"', 1), "G"),
]


from homeowner_answer_declarations import strip_homeowner_answer


def _move_mobile(s):
    a = s.index("<!-- PN-LG-GALLERY v1 · MOBILE CHOICES · BEGIN"); z = s.index("<!-- PN-LG-GALLERY v1 · MOBILE CHOICES · END -->") + 48
    blk = s[a:z]; s = s[:a] + s[z:]
    i = s.index('</header>')
    return s[:i] + blk + s[i:]


def _move_wl(s):
    a = s.index("<!-- PN-LG-WANDERLUST · BEGIN"); z = s.index("<!-- PN-LG-WANDERLUST · END -->") + len("<!-- PN-LG-WANDERLUST · END -->")
    w = s[a:z]; s = s[:a] + s[z:]
    i = s.index("</main>")
    return s[:i] + w + "\n" + s[i:]


def _move_gallery(s):
    r = gallery_region(s)
    a, z = r
    g = s[a:z]
    s = s[:a] + s[z:].lstrip("\n")
    i = s.index('<section class="article-section lg-byb-sec" id="planning-and-use"')
    return s[:i] + g + "\n" + s[i:]


def main():
    if "--snapshot" in sys.argv:
        return snapshot(sys.argv[sys.argv.index("--snapshot") + 1])
    base = json.load(open(BASE, encoding="utf-8"))
    full = open(os.path.join(ROOT, PAGE), encoding="utf-8").read()
    src = strip_homeowner_answer(PAGE, strip_compare(strip_gallery(full)))
    if "--faults" in sys.argv:
        if check(src, base, full):
            print("FAULTS · the real page must pass first"); return 1
        missed = 0
        for name, fn, code in FAULTS:
            m = fn(full)
            hit = m != full and any(b.startswith(code) for b in check(strip_homeowner_answer(PAGE, strip_compare(strip_gallery(m))) if gallery_region(m) else m, base, m))
            print("  %s  %s" % ("CAUGHT" if hit else "MISSED", name)); missed += 0 if hit else 1
        print("DISC-008 GUARD FAULTS · %s — %d/%d caught" % ("OK" if not missed else "FAILED", len(FAULTS) - missed, len(FAULTS)))
        # 30 Dec 2026: the garden office comparison's own check and planted faults, run here so that the gate's existing call
        # covers them (the release App cannot push a workflow file).
        import subprocess
        for flag in ("--check", "--faults"):
            if subprocess.run([sys.executable, os.path.join(ROOT, "atlas-tools", "build-lg-office-compare.py"), flag]).returncode:
                print("LG OFFICE COMPARE %s · FAILED" % flag); missed += 1
        return 1 if missed else 0
    bad = check(src, base, full)
    if "--diff" in sys.argv:
        for b in bad: print(b)
        return 0
    if bad:
        for b in bad[:60]: print("FAIL " + b)
        print("DISC-008 CONTENT GUARD · REFUSED — %d problem(s)" % len(bad)); return 2
    print("DISC-008 CONTENT GUARD · OK — head, hero slider, the on-page gallery (two equal collections and the guide "
          "card, its anchors, no carousel or inner scroll), the Wanderlust media only in its own product view, every other text block, link, "
          "image and id, the guide in order with its answers and next steps, then the garden office comparison, one decision with Route A and no Eircode entry "
          "point, no placeholders, illustrative plan, balanced markup")
    return 0


if __name__ == "__main__":
    sys.exit(main())
