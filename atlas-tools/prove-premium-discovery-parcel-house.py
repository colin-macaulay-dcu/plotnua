#!/usr/bin/env python3
"""Verify the approved Parcel House redesign against the pinned production shell.

The original hero, metadata, journey and footer remain pinned. The approved
body now leads to separate galleries and a guide, which this check validates.
Run with --snapshot REF to inspect the historical snapshot format.
"""
import hashlib, json, os, re, subprocess, sys
from html.parser import HTMLParser
import sys as _jc_sys, os as _jc_os
_jc_sys.path.insert(0, _jc_os.path.dirname(_jc_os.path.abspath(__file__)))
from journey_cta_exemption import strip_journey_cta  # the one permitted addition (15 Nov 2026)
from premium_discovery_header_exemption import strip_global_header

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = "discovery-neighbourhood-parcel-house.html"
BASE = os.path.join(ROOT, "atlas-tools", "premium-discovery", "parcel-house-base.json")
MAIN = '<main id="pn-main">'
ALLOWED_HEAD = ['<link rel="stylesheet" href="assets/identity/pn-editorial.css?v=2">',
                '<link rel="stylesheet" href="assets/identity/pn-np-editorial.css?v=1">',
                '<link rel="stylesheet" href="assets/identity/pn-hero-mobile-heading.css?v=1">',
                '<script src="assets/identity/pn-editorial.js?v=1" defer></script>',
                '<link rel="stylesheet" href="assets/disc027/parcel-house-discovery.css">']
CTA_OLD = '<a class="btn-primary" href="disc027-neighbourhood-parcel-house.html">Start the property check</a>'
CTA_NEW = '<a class="btn-primary" href="disc027-neighbourhood-parcel-house.html">Could my home work?</a>'
PHOTO = "assets/img/e0d578046cd29bda.jpg"
INLINE = {"strong", "em", "b", "i", "sup", "sub", "abbr", "a"}
VOID = {"img", "br", "input", "source", "meta", "link", "hr", "wbr", "path", "rect", "circle"}


class Read(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []; self.hidden = 0; self.blocks = []; self.buf = ""; self.links = []; self.imgs = []
        self.ids = []; self.hidden_roots = []; self.hidden_text = []

    def flush(self):
        w = " ".join(self.buf.split())
        if w: self.blocks.append(w)
        self.buf = ""

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"): self.ids.append(a["id"])
        if tag == "a": self.links.append(a.get("href"))
        if tag == "img": self.imgs.append([a.get("src"), a.get("alt")])
        if tag not in INLINE and not self.hidden: self.flush()
        if tag in VOID: return
        hid = a.get("aria-hidden") == "true"
        if hid and not self.hidden: self.hidden_roots.append(tag + "." + (a.get("class") or ""))
        self.stack.append((tag, hid))
        if hid: self.hidden += 1

    def handle_endtag(self, tag):
        if tag in VOID: return
        while self.stack:
            t, hid = self.stack.pop()
            if hid: self.hidden -= 1
            if t == tag: break
        if tag not in INLINE and not self.hidden: self.flush()

    def handle_data(self, d):
        if self.hidden:
            w = " ".join(d.split())
            if w: self.hidden_text.append(w)
            return
        self.buf += d


def parts(html):
    s = html.index(MAIN); e = html.index("</main>") + len("</main>")
    head = html[:html.index("</head>")]
    for l in ALLOWED_HEAD: head = head.replace("\n" + l, "")
    pre = strip_global_header(html[html.index("</head>"):s]).replace(" pn-hero-onetitle", "")
    return head, pre, html[s:e], html[e:].replace(CTA_NEW, CTA_OLD)


def h(x): return hashlib.sha256(x.encode("utf-8")).hexdigest()


def facts(html):
    head, pre, main, post = parts(html)
    r = Read(); r.feed(main); r.flush()
    return {"head": h(head), "pre_main": h(pre), "post_main": h(post),
            "jsonld": [h(x) for x in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)],
            "blocks": r.blocks, "links": r.links, "imgs": r.imgs, "ids": r.ids,
            "comments": re.findall(r"<!--.*?-->", main, re.S), "hidden_roots": r.hidden_roots,
            "hidden_text": r.hidden_text, "main": main, "post_raw": html[e_(html):]}


def e_(html): return html.index("</main>") + len("</main>")


from homeowner_answer_declarations import strip_homeowner_answer


def main():
    if sys.argv[1:2] == ["--snapshot"]:
        html = subprocess.check_output(["git", "show", sys.argv[2] + ":" + PAGE], cwd=ROOT).decode("utf-8")
        f = facts(html)
        for k in ("hidden_roots", "hidden_text", "main", "post_raw"): f.pop(k)
        f["ref"] = sys.argv[2]
        json.dump(f, open(BASE, "w"), indent=1, ensure_ascii=False); print("base written from", sys.argv[2]); return
    base = json.load(open(BASE)); now = facts(strip_homeowner_answer(PAGE, strip_journey_cta(open(os.path.join(ROOT, PAGE), encoding="utf-8").read())))
    bad = []; ok = 0
    def check(name, cond, why=""):
        nonlocal ok
        if cond: ok += 1; print("  ok   " + name)
        else: bad.append(name); print("  FAIL " + name + (" · " + why if why else ""))
    check("H1 head (title, meta, canonical, Open Graph) unchanged but for the declared stylesheets and script", now["head"] == base["head"])
    check("H2 structured data unchanged", now["jsonld"] == base["jsonld"])
    check("H3 hero, Before/Possible slider and disclosure unchanged (the approved one-title class aside)", now["pre_main"] == base["pre_main"])
    check("H4 property check, related Discoveries and footer unchanged but for the declared button label",
          now["post_main"] == base["post_main"] and now["post_raw"].count(CTA_NEW) == 1)
    routes = {
        "neighbour-to-neighbour": ("Neighbour-to-Neighbour", 2),
        "parcel-shops-and-lockers": ("Parcel Shops &amp; Lockers", 2),
        "home-host-networks": ("Home-Host Networks", 2),
        "before-you-start": ("Before You Start", 0),
    }
    prefix = PAGE.removesuffix(".html")
    m = now["main"]
    tile_links = re.findall(r'<a class="tile [^"]+" href="([^"]+)">', m)
    expected = [prefix + "-" + route + ".html" for route in routes]
    check("C1 the landing page links to exactly four separate pages in preview order",
          tile_links == expected and not re.search(r"<img\b", m))
    sitemap = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8").read()
    pages = {}
    for route, (heading, count) in routes.items():
        path = prefix + "-" + route + ".html"
        source = open(os.path.join(ROOT, path), encoding="utf-8").read()
        page = re.search(r'<main\b[^>]*>(.*?)</main>', source, re.S)[1]
        pages[route] = page
        images = re.findall(r"<img\b[^>]+>", page)
        check("C2 page, title, back link and matching sitemap entry: " + route,
              ("<h1 tabindex=\"-1\">" + heading + "</h1>") in page
              and ('href="' + PAGE + '"') in page
              and ('rel="canonical" href="https://plotnua.ie/' + path + '"') in source
              and ("<loc>https://plotnua.ie/" + path + "</loc>") in sitemap)
        check("C3 expected image count and AI labels: " + route,
              len(images) == count and page.count("AI-generated illustration by PlotNua") == count
              and all(re.search(r'\balt="[^"]+"', image) for image in images))
    guide = pages["before-you-start"]
    check("C4 the guide links to the original home check and the legal source",
          'href="disc027-neighbourhood-parcel-house.html"' in guide
          and "https://revisedacts.lawreform.ie/eli/2022/act/37/section/35/revised/en/html" in guide
          and "There is an exception for certain buyer-appointed carriers." in guide)
    check("C5 overseas examples are identified separately from Irish options",
          "France" in pages["home-host-networks"] and "Singapore" in pages["home-host-networks"]
          and "has yet to verify a comparable open scheme recruiting private Irish homes" in pages["home-host-networks"]
          and "DPD Ireland" in pages["parcel-shops-and-lockers"] and "An Post" in pages["parcel-shops-and-lockers"])
    body = " ".join(pages.values())
    check("C6 no claim that PlotNua runs a parcel network or promises payment",
          not re.search(r"PlotNua (runs|operates|offers) (a|the) (parcel|collection) network|guaranteed income", body, re.I))
    print("PARCEL HOUSE EDITORIAL GUARD · %s — %d passed, %d failed" % ("OK" if not bad else "FAILED", ok, len(bad)))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
