#!/usr/bin/env python3
"""Verify the approved four-page Home On Screen redesign.

Keep the production shell and the shared slider pinned. Verify the new
galleries, guide, legacy links and both homeowner decision routes.
"""
import html as H, json, os, re, subprocess, sys
from html.parser import HTMLParser
from premium_discovery_header_exemption import strip_global_header

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = "discovery-your-home-on-screen.html"
BASE = os.path.join(ROOT, "atlas-tools", "premium-discovery", "your-home-on-screen-base.json")
MAIN = '<main id="pn-main">'
CLOSE_END = '<section class="related reveal">'
ALLOWED_HEAD = ['<link rel="stylesheet" href="assets/identity/pn-ys-editorial.css?v=1">',
                '<link rel="stylesheet" href="assets/components/pn-two-route.css?v=1">',
                '<link rel="stylesheet" href="assets/disc021/home-on-screen-discovery.css">',
                '<script src="assets/disc021/home-on-screen-routes.js" defer></script>']
ROUTES = ["https://wa.me/353834036695", "your-plot.html?myplot=1"]
INBOUND = ["the-revelation", "what-a-production-sees", "what-they-see", "where-ireland-stands", "what-they-look-for",
           "how-it-happens", "what-it-involves", "the-money", "practical-questions", "looking-ahead", "the-evidence",
           "discover-your-property"]
PAGES = {
    "film-and-television": ("Film &amp; Television", 2),
    "advertising-and-photography": ("Advertising &amp; Photography", 2),
    "getting-listed": ("Getting Listed", 2),
    "before-you-agree": ("Before You Agree", 0),
}
DEC_ID = "discover-your-property"
BLOCK = {"p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "summary", "figcaption", "td", "th", "dt", "dd", "caption",
         "blockquote", "label", "button"}
VOID = {"img", "br", "input", "source", "meta", "link", "hr", "wbr", "path", "rect", "circle", "line", "polyline",
        "polygon", "ellipse", "use", "stop", "col", "area", "base", "embed", "param", "track"}

PLACEHOLDER = re.compile(r"\bto research\b|\bTBC\b|\bTBD\b|lorem|placeholder|coming soon", re.I)
EXEMPT = re.compile(r"\bguarantee[ds]? (?:a |an |your )?(?:booking|bookings|income|earnings|payment)\b|\byou will (?:earn|be paid|be booked|be chosen)\b|(?<!mean it )\bwill be (?:booked|chosen|selected)\b|\bearn up to\b", re.I)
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


def pre_main(src):
    return strip_global_header(src[src.index("</head>"):src.index(MAIN)])


def parse(region):
    p = Blocks(); p.feed(region); p.close()
    return p


def snapshot(ref):
    src = subprocess.run(["git", "-C", ROOT, "show", "%s:%s" % (ref, PAGE)], capture_output=True, text=True, check=True).stdout
    head, body, post = regions(src)
    p = parse(body)
    hero = re.search(r'<figure class="pn-compare pn-compare--hero" id="ysHeroCompare".*?</figure>', src, re.S).group(0)
    d = {"ref": ref, "head": head, "post": post, "hero": hero, "pre": pre_main(src), "blocks": p.out, "links": sorted(set(p.links)),
         "imgs": sorted(set(p.imgs)), "ids": sorted(set(p.ids))}
    json.dump(d, open(BASE, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("snapshot %s: %d blocks, %d links, %d images, %d ids" % (ref, len(p.out), len(d["links"]), len(d["imgs"]), len(d["ids"])))


def route_path(route):
    return PAGE.removesuffix(".html") + "-" + route + ".html"


def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as file:
        return file.read()


def check(src, base, pages, links):
    bad = []
    try:
        head, body, post = regions(src)
    except ValueError:
        return ["H the guarded region markers are missing"]
    # H
    bh = base["head"]
    for l in ALLOWED_HEAD:
        head = head.replace(l + "\n", "").replace(l, "")
    if re.sub(r"\s+", "", head) != re.sub(r"\s+", "", bh):
        bad.append("H the head changed beyond the declared stylesheets")
    if post != base["post"]:
        bad.append("H the page after the closing Journey panel changed")
    if pre_main(src) != base["pre"]:
        bad.append("H the header or hero region before <main> changed")
    # S
    m = re.search(r'<figure class="pn-compare pn-compare--hero" id="ysHeroCompare".*?</figure>', src, re.S)
    if not m or m.group(0) != base["hero"]:
        bad.append("S the Before/Possible hero slider changed")
    elif 'data-start="100"' not in m.group(0) or len(re.findall(r"<img\b", m.group(0))) < 2:
        bad.append("S the slider must start at BEFORE with two images")
    p = parse(body)
    main = body.split("</main>", 1)[0]
    tile_links = re.findall(r'<a class="tile [^"]+" href="([^"]+)">', main)
    if tile_links != [route_path(route) for route in PAGES] or "<img" in main:
        bad.append("O exactly four text-only tiles must link to the approved pages in order")
    sitemap = read("sitemap.xml")
    bodies = {}
    for route, (heading, count) in PAGES.items():
        path = route_path(route)
        page = pages[route]
        match = re.search(r'<main\b[^>]*>(.*?)</main>', page, re.S)
        if not match:
            bad.append("L missing main region: " + path)
            continue
        gallery = match[1]
        bodies[route] = gallery
        if (f'<h1 tabindex="-1">{heading}</h1>' not in gallery
                or f'href="{PAGE}"' not in gallery
                or f'rel="canonical" href="https://plotnua.ie/{path}"' not in page
                or f"<loc>https://plotnua.ie/{path}</loc>" not in sitemap):
            bad.append("L heading, return link, canonical or sitemap entry missing: " + path)
        images = re.findall(r'<img\b[^>]+>', gallery)
        image_paths = re.findall(r'<img\b[^>]*\bsrc="([^"]+)"', gallery)
        if (len(images) != count or gallery.count("AI-generated illustration by PlotNua") != count
                or not all(re.search(r'\balt="[^"]+"', image) for image in images)
                or len(image_paths) != count
                or not all(os.path.isfile(os.path.join(ROOT, path)) for path in image_paths)):
            bad.append("L gallery image or AI caption missing: " + path)
        if parse(gallery).bad:
            bad.append("D unbalanced page markup: " + path)
    listing = bodies.get("getting-listed", "")
    if 'href="https://www.screenireland.ie/locations"' not in listing:
        bad.append("L Screen Ireland's listing route is missing")
    if 'href="https://screenwicklow.ie/locations/locations-database/"' not in listing:
        bad.append("L Screen Wicklow's advice route is missing")
    guide = bodies.get("before-you-agree", "")
    if 'href="https://wa.me/353834036695"' not in guide or 'id="fees"' not in guide:
        bad.append("L the Before You Agree page lost its contact link or fees section")
    if guide.count("<details") != 4 or guide.count("<details open>") != 1:
        bad.append("D the guide must have four practical accordions with the first open")
    for route in ROUTES:
        if f'href="{route}"' not in body:
            bad.append("L existing contact or My Plot route missing: " + route)
    known = {route_path(route): page for route, page in bodies.items()}
    for anchor in INBOUND:
        if f'id="{anchor}"' in src:
            continue
        target, _, fragment = links.get(anchor, "").partition("#")
        if target not in known or (fragment and f'id="{fragment}"' not in known[target]):
            bad.append("L missing legacy link: #" + anchor)
    for anchor in ("what-they-look-for", "what-it-involves", "the-money", "how-it-happens"):
        if f'href="{links.get(anchor)}"' not in body:
            bad.append("L the closing decision lost its link for " + anchor)
    dec = body[body.find('id="%s"' % DEC_ID):] if 'id="%s"' % DEC_ID in body else ""
    for k in ("Explore the possibilities yourself", "Let PlotNua do the homework"):
        if k not in dec: bad.append("O route missing from the decision: " + k)
    # F
    if dec:
        if re.search(r"<form\b|<input\b|<textarea\b|<select\b|<script\b|workers\.dev|fetch\s*\(", dec, re.I):
            bad.append("F the decision carries a form, input or script")
        if "Free for homeowners" not in norm(re.sub(r"<[^>]+>", " ", dec)):
            bad.append("F route B must say it is free for homeowners")
        vis = norm(re.sub(r"<!--.*?-->|<[^>]+>", " ", dec, flags=re.S))
        if PROMISE.search(vis):
            bad.append("F the decision makes a commercial promise: " + PROMISE.search(vis).group(0))
    visible = norm(re.sub(r"<!--.*?-->|<script.*?</script>|<style.*?</style>|<[^>]+>", " ", body, flags=re.S))
    visible += " " + norm(re.sub(r"<[^>]+>", " ", " ".join(bodies.values())))
    if PLACEHOLDER.search(visible):
        bad.append("F placeholder text published: " + PLACEHOLDER.search(visible).group(0))
    if EXEMPT.search(visible):
        bad.append("F a booking or income promise is made: " + EXEMPT.search(visible).group(0))
    # D
    if p.bad or p.stack:
        bad.append("D tags do not balance (%d mismatches, %d open)" % (p.bad, len(p.stack)))
    return bad


FAULTS = [
    ("hero start moved to POSSIBLE", None, 'data-start="100"', 'data-start="0"', "S"),
    ("landing tile lost", None, route_path("film-and-television"), "unrelated.html", "O"),
    ("Screen Ireland link dropped", "getting-listed", 'href="https://www.screenireland.ie/locations"', 'href="https://example.com/"', "L"),
    ("a photograph dropped", "film-and-television", 'src="assets/img/7f49094747879fe4.jpg"', 'src="assets/img/x.jpg"', "L"),
    ("WhatsApp route removed", None, 'href="https://wa.me/353834036695" data-tr-route', 'href="contact.html" data-tr-route', "L"),
    ("the fees anchor renamed", "before-you-agree", 'id="fees"', 'id="money"', "L"),
    ("back link removed", "advertising-and-photography", f'href="{PAGE}"', 'href="index.html"', "L"),
    ("route A dropped", None, "Explore the possibilities yourself", "Explore", "O"),
    ("free statement removed", None, "Free for homeowners", "For homeowners", "F"),
    ("a form added to the decision", None, 'aria-labelledby="ys-routes-h">', 'aria-labelledby="ys-routes-h"><form></form>', "F"),
    ("a matching promise added", None, "Free for homeowners.", "Free for homeowners. We match you with the best agency.", "F"),
    ("an earnings promise added", "before-you-agree", "</main>", "<p>You will earn &euro;1,000 a day.</p></main>", "F"),
    ("placeholder published", None, "</main>", "<p>To research</p></main>", "F"),
    ("guide accordion closed", "before-you-agree", "<details open>", "<details>", "D"),
    ("footer edited", None, "Related Discoveries", "Related", "H"),
    ("hero edited", None, 'data-subject="the house"', 'data-subject="the home"', "S"),
    ("undeclared stylesheet", None, "</head>", '<link rel="stylesheet" href="x.css">\n</head>', "H"),
]


from homeowner_answer_declarations import strip_homeowner_answer


def main():
    if "--snapshot" in sys.argv:
        return snapshot(sys.argv[sys.argv.index("--snapshot") + 1])
    base = json.load(open(BASE, encoding="utf-8"))
    src = strip_homeowner_answer(PAGE, open(os.path.join(ROOT, PAGE), encoding="utf-8").read())
    pages = {route: read(route_path(route)) for route in PAGES}
    route_script = read("assets/disc021/home-on-screen-routes.js")
    links = json.loads(re.search(r"const links = (\{.*?\});", route_script, re.S)[1])
    if "--faults" in sys.argv:
        if check(src, base, pages, links):
            print("FAULTS · the real page must pass first"); return 1
        missed = 0
        for name, route, old, new, code in FAULTS:
            target = src if route is None else pages[route]
            mutated = target.replace(old, new, 1)
            variant = src if route is not None else mutated
            variant_pages = pages if route is None else {**pages, route: mutated}
            hit = mutated != target and any(b.startswith(code) for b in check(variant, base, variant_pages, links))
            print("  %s  %s" % ("CAUGHT" if hit else "MISSED", name)); missed += 0 if hit else 1
        print("DISC-021 GUARD FAULTS · %s — %d/%d caught" % ("OK" if not missed else "FAILED", len(FAULTS) - missed, len(FAULTS)))
        return 1 if missed else 0
    bad = check(src, base, pages, links)
    if "--diff" in sys.argv:
        for b in bad: print(b)
        return 0
    if bad:
        for b in bad[:60]: print("FAIL " + b)
        print("DISC-021 CONTENT GUARD · REFUSED — %d problem(s)" % len(bad)); return 2
    print("DISC-021 CONTENT GUARD · OK — head, hero slider, four separate pages, gallery images, legacy links, "
          "one decision with both routes, no placeholders, no booking or income promise, balanced markup")
    return 0


if __name__ == "__main__":
    sys.exit(main())
