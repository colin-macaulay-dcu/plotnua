#!/usr/bin/env python3
"""PLOTNUA · The Hidden Bins: Pass 2 editorial redesign content guard.

Founder approval of the pilot, 3 Nov 2026: PRESENTATION ONLY. Every sentence, link,
image, id, governance comment, the head (SEO metadata, JSON-LD), the hero slider and the
property check stay exactly as published. The base is a pinned snapshot of the production
page at 202d292 (atlas-tools/premium-discovery/hidden-bins-base.json), so a shallow
checkout suffices.

Allowed, and nothing else:
  D1 two founder narrative labels in <main>: "The Possibility", "The Practicalities";
  D2 decorative drawings and a figure strip, every one aria-hidden: the three bins,
     the three step schematics, the Class 62 figures (each figure is stated in the
     sentence beneath it);
  D3 structural wrappers and classes inside <main>;
  D4 one page stylesheet and one small script in the head (pn-hb-editorial.css / .js; the
     script only opens and closes the nine question cards on phones), and the approved
     mobile heading: pn-hero-mobile-heading.css plus the class pn-hero-onetitle.
  D5 the nine practical questions are native <details> cards, open in the markup.

  python3 atlas-tools/prove-premium-discovery-hidden-bins.py            # prove
  python3 atlas-tools/prove-premium-discovery-hidden-bins.py --snapshot REF   # write the base (once)
"""
import hashlib, json, os, re, subprocess, sys
from html.parser import HTMLParser
import sys as _jc_sys, os as _jc_os
_jc_sys.path.insert(0, _jc_os.path.dirname(_jc_os.path.abspath(__file__)))
from journey_cta_exemption import strip_journey_cta  # the one permitted addition (15 Nov 2026)
from premium_discovery_header_exemption import strip_global_header

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = "discovery-hidden-bins.html"
BASE = os.path.join(ROOT, "atlas-tools", "premium-discovery", "hidden-bins-base.json")
LABELS = ["The Possibility", "The Practicalities"]
ALLOWED_LINKS = ['<link rel="stylesheet" href="assets/identity/pn-hb-editorial.css?v=2">',
                 '<script src="assets/identity/pn-hb-editorial.js?v=1" defer></script>',
                 '<link rel="stylesheet" href="assets/identity/pn-hero-mobile-heading.css?v=1">']
VOID = {"img", "br", "input", "source", "meta", "link", "hr", "wbr", "path", "rect", "circle"}


class Read(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []; self.hidden = 0; self.text = []; self.links = []; self.imgs = []
        self.ids = []; self.heads = []; self.hidden_roots = []; self.hidden_text = []; self.cur = None; self.buf = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"): self.ids.append(a["id"])
        if tag == "a": self.links.append(a.get("href"))
        if tag == "img": self.imgs.append((a.get("src"), a.get("alt")))
        if tag in VOID: return
        hid = a.get("aria-hidden") == "true"
        if hid and not self.hidden: self.hidden_roots.append((tag, a.get("class")))
        self.stack.append((tag, hid))
        if hid: self.hidden += 1
        if tag in ("h1", "h2", "h3", "h4"): self.cur = tag; self.buf = ""

    def handle_endtag(self, tag):
        if tag in VOID: return
        while self.stack:
            t, hid = self.stack.pop()
            if hid: self.hidden -= 1
            if t == tag: break
        if tag == self.cur:
            self.heads.append((tag, " ".join(self.buf.split()))); self.cur = None

    def handle_data(self, d):
        w = " ".join(d.split())
        if self.hidden:
            if w: self.hidden_text.append(w)
            return
        if w: self.text.append(w)
        if self.cur: self.buf += d


def parts(html):
    s = html.index('<main id="pn-main"'); e = html.index("</main>") + len("</main>")
    head = html[:html.index("</head>")]
    for l in ALLOWED_LINKS: head = head.replace("\n" + l, "")
    pre = strip_global_header(html[html.index("</head>"):s]).replace(" pn-hero-onetitle", "")
    return head, pre, html[s:e], html[e:]


def h(s): return hashlib.sha256(s.encode("utf-8")).hexdigest()


def facts(html):
    head, pre, main, post = parts(html)
    r = Read(); r.feed(main)
    ld = re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    return {"head": h(head), "pre_main": h(pre), "post_main": h(post), "jsonld": [h(x) for x in ld],
            "text": " ".join(r.text), "links": r.links, "imgs": r.imgs, "ids": r.ids, "headings": r.heads,
            "comments": re.findall(r"<!--.*?-->", main, re.S), "hidden_roots": r.hidden_roots,
            "hidden_text": " ".join(r.hidden_text)}


# DISC-029 December recovery. The October/November pinned facts are still
# checked in full after reconstructing the one moved article + closing panel.
# The restored source is assembled from the ACTUAL published child, never a
# saved copy of the old source. The new landing/child routes are proved first.
def restore_redesign(html):
    prefix = "discovery-hidden-bins-"
    routes = ["freestanding-bin-stores", "built-in-bin-screens", "underground-bin-lifts", "before-you-build"]
    titles = ["Freestanding Bin Stores", "Built-In Bin Screens", "Underground Bin Lifts", "Before You Build"]
    concepts = [["timber", "steel"], ["screen", "planter"], ["two-bin-lift", "four-bin-platform"], []]
    source_links = [
        ["https://timbertrove.com/collections/13-5-vat/products/wheelie-bin-storage", "https://www.biohort.com/ie-en/p/dustbin-box-alex"],
        ["https://www.landscaping.ie/index.php/wheelie-bin-screens/", "https://cshfurniture.ie/shop/wheelie-bin-storage/triple-metal-wheelie-bin-shed-with-plantable-top/"],
        ["https://edmolift.co.uk/case-study/underground-bin-storage-kensington/", "https://www.sieglift.de/BinUp:_:18.html"],
        ["https://www.irishstatutebook.ie/eli/2026/si/341/made/en/print", "https://sdcc.ie/en/services/planning-building-control/exempted-development/", "https://www.wastesolutions.ie/recycling-products/specialist-bins/underground-bins", "https://midland-environmental.coredesign.ie/underground-recycle-bin-systems/underground-wheelie-bin-recycling"],
    ]
    if '<main id="pn-main" class="hb-redesign">' not in html:
        return html
    def require(condition, label):
        if not condition:
            raise ValueError("Hidden Bins redesign guard: " + label)
    css = '<link rel="stylesheet" href="assets/discovery-gallery/hidden-bins-redesign.css?v=1">'
    js = '<script src="assets/discovery-gallery/hidden-bins-links.js?v=1" defer></script>'
    insertion = "\n" + css + "\n" + js + "\n</head>"
    require(html.count(insertion) == 1, "exact scoped assets")
    html = html.replace(insertion, "</head>", 1)
    landing = re.search(r'<main id="pn-main" class="hb-redesign">.*?</main>', html, re.S)
    require(landing is not None, "one overview main")
    overview = landing.group()
    require(overview.count('<a class="hb-tile ') == 4 and '<img' not in overview, "four text-only tiles")
    require(overview.count('href="disc029-hidden-bins-check.html"') == 1, "own property route")
    require('id="discover-your-property"' in overview, "legacy property check anchor")
    for route, title, assets, sources in zip(routes, titles, concepts, source_links):
        path = prefix + route + ".html"
        require(overview.count('href="' + path + '"') == 1 and title in overview, path + " link")
        child = open(os.path.join(ROOT, path), encoding="utf-8").read()
        require(child.count('<main id="pn-main"') == 1 and child.count("<h1") == 1, path + " main")
        require('rel="canonical" href="https://plotnua.ie/' + path + '"' in child, path + " canonical")
        require('<h1>' + title + '</h1>' in child, path + " heading")
        require('href="discovery-hidden-bins.html"' in child, path + " return")
        for r in routes:
            require('href="' + prefix + r + '.html"' in child, path + " route navigation")
        for url in sources:
            require(child.count('href="' + url + '"') == 1, path + " exact supplier/evidence link " + url)
        if assets:
            require('id="supplier-information"' in child and child.count('href="#supplier-information"') == 2, path + " concept/source separation")
        for asset in assets:
            img = 'assets/disc029/img/bins-concept-' + asset + '.jpg'
            require(child.count('src="' + img + '"') == 1 and os.path.isfile(os.path.join(ROOT, img)), path + " image " + img)
        require(child.count('AI-generated illustration of this general system type. Not a supplier photograph or exact product.') == len(assets), path + " visible concept labels")
        if route == "underground-bin-lifts":
            require("Irish domestic supply, installation and installed prices are unconfirmed" in child, "no Irish domestic supplier/price claim")
        if route == "before-you-build":
            guide = child
    require('href="disc029-hidden-bins-check.html"' in guide, "guide property check route")
    require("Class 62 covers above-ground structures, not excavated, powered lifts" in guide, "planning firewall")
    require("No Irish domestic supplier or installed price has been verified" in guide, "Irish evidence firewall")
    def moved(first, last):
        a, b = '<!-- HB-LEGACY-' + first + '-BEGIN -->', '<!-- HB-LEGACY-' + first + '-END -->'
        require(guide.count(a) == 1 and guide.count(b) == 1, "exact moved " + last)
        return guide.split(a, 1)[1].split(b, 1)[0]
    article = moved("MAIN", "article")
    property_panel = moved("PANEL", "property panel")
    require('id="discover-your-property"' in property_panel and 'href="disc029-hidden-bins-check.html"' in property_panel, "exact original property panel")
    # Preserve the bespoke check code and local My Plot identity byte for byte.
    require(hashlib.sha256(open(os.path.join(ROOT, "disc029-hidden-bins-check.html"), "rb").read()).hexdigest() == "dfb4dcd259f973e8e85e5818c6db2c342fabacc5239c1120f789347175ad64b1", "bespoke property checker unchanged")
    return html[:landing.start()] + '<main id="pn-main">' + article + '</main>' + property_panel + html[landing.end():]


def main():
    if sys.argv[1:2] == ["--snapshot"]:
        html = subprocess.check_output(["git", "show", sys.argv[2] + ":" + PAGE], cwd=ROOT).decode("utf-8")
        f = facts(html); f.pop("hidden_roots"); f.pop("hidden_text")
        f["ref"] = sys.argv[2]
        os.makedirs(os.path.dirname(BASE), exist_ok=True)
        json.dump(f, open(BASE, "w"), indent=1, ensure_ascii=False); print("base written from", sys.argv[2]); return
    base = json.load(open(BASE)); guarded_html = strip_journey_cta(restore_redesign(open(os.path.join(ROOT, PAGE), encoding="utf-8").read())); now = facts(guarded_html)
    bad = []; ok = 0
    def check(name, cond, why=""):
        nonlocal ok
        if cond: ok += 1; print("  ok   " + name)
        else: bad.append(name); print("  FAIL " + name + (" · " + why if why else ""))
    check("H1 head (title, meta, canonical, Open Graph) unchanged but for the declared stylesheet", now["head"] == base["head"])
    check("H2 structured data (JSON-LD) byte-identical", now["jsonld"] == base["jsonld"])
    check("H3 hero, slider and disclosure unchanged (the proposal class aside)", now["pre_main"] == base["pre_main"])
    check("H4 property check, related Discoveries and footer unchanged", now["post_main"] == base["post_main"])
    t = now["text"]
    for lab in LABELS:
        check("D1 founder label '%s' appears once" % lab, t.count(lab) == 1 and base["text"].count(lab) == 0)
        t = t.replace(lab + " ", "", 1)
    check("C1 every visible sentence in <main> identical and in the same order", t == base["text"],
          "first difference at character %d" % next((i for i, (a, b) in enumerate(zip(t, base["text"])) if a != b), min(len(t), len(base["text"]))))
    check("C2 links identical, in order", now["links"] == base["links"])
    check("C3 photographs identical (file and alt text), in order", [list(x) for x in now["imgs"]] == base["imgs"])
    check("C4 ids and anchors identical", now["ids"] == base["ids"])
    check("C5 headings identical", [list(x) for x in now["headings"]] == base["headings"])
    check("C6 governance comments carried over verbatim", now["comments"] == base["comments"])
    roots = [c for _, c in now["hidden_roots"]]
    want = ["hb-bins", "hb-glyph", "hb-glyph", "hb-glyph", "hb-figs"]
    check("D2 only the declared decorative additions are hidden from assistive technology", roots == want, repr(roots))
    FIGS = ("3.5 m\u00b2 maximum area 1.4 m maximum height 0.6 m setback from the front wall "
            "\u00bd no reduction of the open front garden by more than half")
    check("D2 hidden additions carry no words but the Class 62 figures already stated beneath them", now["hidden_text"] == FIGS, repr(now["hidden_text"][:120]))
    html = guarded_html
    qs = html[html.index('id="practical-questions"'):]; qs = qs[:qs.index("</section>")]
    check("D5 nine question cards, every one open in the markup (all answers on view without scripting)",
          qs.count('<details class="faq-item hb-qa" open>') == 9 and qs.count("<details") == 9)
    print("HIDDEN BINS EDITORIAL GUARD · %s — %d passed, %d failed" % ("OK" if not bad else "FAILED", ok, len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
