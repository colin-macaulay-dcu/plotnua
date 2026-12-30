#!/usr/bin/env python3
"""DISC-040 proof for the Self-Build Homes overview and its Before You Build guide.

Checks the published shell, original slider pair, eight illustrated supplier cards,
separate guide route, editorial safeguards, discovery wiring, and provenance hashes.
"""
import hashlib, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = "discovery-the-home-you-build.html"
URL = "https://plotnua.ie/" + PAGE
AI = "Illustrative AI-generated visualisation. Not an actual installation."
GUIDE = "discovery-the-home-you-build-before-you-build.html"
GALLERY_ASSET = r'assets/disc040/img/self-build-[a-z0-9]+\.jpg'
GALLERY_HEADINGS = ["Modular and prefabricated homes", "Timber-frame and panelled projects", "Building system suppliers"]
GUIDE_SECTIONS = ["planning", "methods", "cost", "building-control", "handover"]


def text(fragment):
    t = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", " ", fragment, flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t)))


def read(p):
    return open(os.path.join(ROOT, p), encoding="utf-8").read()


def check(s, guide, files):
    problems = []

    def need(cond, msg):
        if not cond:
            problems.append(msg)

    low = text(s + guide).lower()
    nocom = re.sub(r"<!--.*?-->", " ", s, flags=re.S)
    # S1
    need(len(re.findall(r"<title>[^<]+</title>", s)) == 1, "S1 one <title>")
    for pat in (r'<meta name="description" content="[^"]{60,160}"', r'<link rel="canonical" href="%s"' % re.escape(URL),
                r'<meta property="og:url" content="%s"' % re.escape(URL), r'<meta name="robots" content="index, follow">',
                r'"datePublished": "\d{4}-\d\d-\d\d"', r'"dateModified": "\d{4}-\d\d-\d\d"'):
        need(re.search(pat, s), "S1 missing: " + pat)
    need("noindex" not in s and "pn-preview-band" not in s and "Private preview" not in s,
         "S1 a preview marker is left (noindex or preview band)")
    # S2
    blocks = re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)
    need(blocks, "S2 no JSON-LD")
    for b in blocks:
        try:
            j = json.dumps(json.loads(b))
        except ValueError as e:
            problems.append("S2 JSON-LD does not parse: %s" % e); continue
        for bad in ('"Product"', '"Offer"', '"price"', '"LocalBusiness"', '"Review"', '"FAQPage"', '"AggregateOffer"'):
            need(bad not in j, "S2 unsupported structured data: " + bad)
    # S3
    need(len(re.findall(r"<h1[\s>]", s)) == 1 and "<h1>Self-Build Homes</h1>" in s, "S3 exactly one H1, the title")
    need('<div class="eyebrow">The Home You Build</div>' in s, "S3 the Discovery name")
    need(len(re.findall(r"<h1[\s>]", guide)) == 1 and ">Before You Build</h1>" in guide, "S3 the guide heading")
    need("pn-hero-compare__mtitle" not in nocom, "S3 a compact title repeats the heading above the image")
    # S4
    nocom += re.sub(r"<!--.*?-->", " ", guide, flags=re.S)
    refs = set(re.findall(r'(?:href|src)="([^"#?]+)', nocom)) | {
        u.strip().split(" ")[0] for ss in re.findall(r'(?:srcset|imagesrcset)="([^"]+)"', nocom) for u in ss.split(",")}
    for ref in refs:
        if ref.startswith(("http:", "https:", "mailto:", "tel:", "data:", "/")) or not ref:
            continue
        need(files(ref), "S4 local reference does not resolve: " + ref)
    # S5
    hero = re.search(r'<header class="d-hero[^"]*\bpn-hero-compare--std\b[^"]*">(.*?)</header>', s, re.S)
    h5 = hero.group(1) if hero else ""
    need(hero and "hy-hero" in hero.group(0)[:90], "S5 the standard slider hero")
    need('href="assets/identity/pn-compare.css?v=' in s and 'src="assets/identity/pn-compare.js?v=' in s, "S5 the shared slider stylesheet and script")
    need(re.search(r'<figure class="pn-compare pn-compare--hero" id="hyHeroCompare" data-start="74"', h5)
         and re.search(r'class="pn-compare__range" type="range" min="0" max="100" step="1" value="74"', h5), "S5 the slider opens at the approved comparison position")
    for role, layer in (("BEFORE", "before"), ("POSSIBLE", "possible")):
        pc = re.search(r'<div class="pn-compare__%s">\s*<picture>(.*?)</picture>' % layer, h5, re.S)
        body = pc.group(1) if pc else ""
        need(("assets/disc040/img/DISC-040-%s-1024.jpg" % role) in body and ("DISC-040-%s-M-753.webp 753w" % role) in body
             and ("DISC-040-%s-1536.webp 1536w" % role) in body and 'width="1670" height="941"' in body,
             "S5 the %s layer, its phone copy and its true dimensions" % role)
        alt = re.search(r'alt="([^"]*)"', body)
        need(alt and alt.group(1).startswith(role.capitalize() + ":") and len(alt.group(1)) >= 60 and "AI-generated" in alt.group(1),
             "S5 the %s layer needs its descriptive, disclosing alt" % role)
        if role == "BEFORE":
            need('fetchpriority="high"' in body, "S5 BEFORE, seen first, is the priority image")
    need('<p class="pn-compare__tag is-before" aria-hidden="true">Before</p>' in h5 and '<p class="pn-compare__tag is-possible" aria-hidden="true">Possible</p>' in h5,
         "S5 the Before and Possible tags")
    need('aria-describedby="hyHeroCompareKeys"' in h5 and 'id="hyHeroCompareKeys"' in h5 and 'class="pn-compare__jump" role="group"' in h5,
         "S5 the keyboard help and the jump group")
    need('<p class="pn-compare__note">%s</p>' % AI in h5, "S5 the hero AI disclosure")
    need(re.search(r'</header>\n<p class="pn-hero-note pn-hero-note--inset"[^>]*>%s</p>' % re.escape(AI), s), "S5 the desktop AI disclosure beneath the hero")
    need('<meta property="og:image" content="https://plotnua.ie/assets/disc040/img/DISC-040-og-1200x630.jpg">' in s, "S5 the share image")
    # S6 the illustrated gallery and the stand-alone route
    main = re.search(r'<main class="self-build" id="pn-main">([\s\S]*?)</main>', s)
    overview = main.group(1) if main else ""
    sections = re.findall(r'<h3 class="group-head"[^>]*>([^<]+)</h3>', overview)
    need(sections == GALLERY_HEADINGS, "S6 the three approved gallery sections")
    cards = re.findall(r'<article class="card">([\s\S]*?)</article>', overview)
    images = [a for card in cards for a in re.findall(r'src="(' + GALLERY_ASSET + r')"', card)]
    need(len(cards) == len(images) == len(set(images)) == 8, "S6 exactly eight distinct gallery images")
    for card in cards:
        need(len(re.findall(r'src="(' + GALLERY_ASSET + r')"', card)) == 1
             and '<h4>' in card and 'href="https://' in card
             and '>AI-generated illustration</figcaption>' in card, "S6 card missing its image, name, reference or disclosure")
    # S7 the practical guidance lives on its own page and links back
    need('href="%s"' % GUIDE in overview and 'href="%s#suppliers"' % PAGE in guide, "S7 reciprocal guide and gallery links")
    need('<link rel="canonical" href="https://plotnua.ie/%s">' % GUIDE in guide and
         '<meta name="robots" content="index, follow">' in guide, "S7 the guide is its own public page")
    need(re.findall(r'<details id="([^"]+)"', guide) == GUIDE_SECTIONS, "S7 the approved guide sections")
    need("<details" not in overview and not re.search(r'<article class="card"', guide),
         "S7 the gallery and practical information remain separate")
    # S8-S10 neutral editorial wording and primary guidance
    for bad in ("authorised distributor", "authorized distributor", "official distributor", "exclusive irish", "certified installer",
                "our partner", "partnered with", "endorsed by", "approved installer", "we install", "we supply", "recommended maker"):
        need(bad not in low, "S8 distributor or endorsement wording: " + bad)
    for url in ("https://www.localgov.ie/services/planning-and-building/planning-permission",
                "https://www.localgov.ie/services/planning-and-building/building-regulations",
                "https://www.nsai.ie/certification/agrement-certification/"):
        need('href="%s"' % url in guide, "S9 official guidance missing: " + url)
    for bad in ("no planning permission needed", "does not need planning", "always exempt", "guaranteed exempt", "no permission required",
                "guaranteed planning"):
        need(bad not in low, "S9 blanket exemption wording: " + bad)
    for bad in ("average cost of building", "typical cost", "costs around", "costs about", "you will save", "guaranteed price"):
        need(bad not in low, "S10 cost-estimate wording: " + bad)
    need("itemised prices" in low and "your lender accepts the construction method" in low,
         "S10 compare itemised quotes and confirm lender terms")
    # S11
    need(not re.search(r"<(form|select|textarea)\b", s), "S11 a form or form control is present")
    inputs = re.findall(r"<input\b[^>]*>", s)
    need(len(inputs) == 2 and any('class="pns-input"' in i and 'type="search"' in i for i in inputs)
         and any('class="pn-compare__range"' in i and 'type="range"' in i for i in inputs),
         "S11 an input other than the site search and the slider range: %s" % [i[:60] for i in inputs])
    need(not re.search(r"<(form|select|textarea)\b", guide) and len(re.findall(r"<input\b", guide)) == 1,
         "S11 the guide has no input outside the site search")
    page_only = re.sub(r"<!-- PLOTNUA HEADER v2 · (BAR|ROW) · BEGIN.*?<!-- PLOTNUA HEADER v2 · \1 · END -->", "", s, flags=re.S)
    need(page_only.count("PLOTNUA HEADER v2") == 0 and s.count("PLOTNUA HEADER v2") == 4, "S11 the header blocks are not exactly the generated pair")
    guide_only = re.sub(r"<!-- PLOTNUA HEADER v2 · (BAR|ROW) · BEGIN.*?<!-- PLOTNUA HEADER v2 · \1 · END -->", "", guide, flags=re.S)
    for bad in ("fetch(", "xmlhttprequest", "sendbeacon", "workers.dev", "formspree", "airtable", "wa.me/", "api.whatsapp"):
        need(bad not in (page_only + guide_only).lower(), "S11 data collection or enquiry routing: " + bad)
    return problems


def main():
    s = read(PAGE)
    files = lambda p: os.path.exists(os.path.join(ROOT, p))
    guide = read(GUIDE)
    problems = check(s, guide, files)

    def need(cond, msg):
        if not cond:
            problems.append(msg)

    # S13 containment and wiring
    sm, idx, lib, ext = read("sitemap.xml"), read("search-index-v1.json"), read("discoveries.html"), read("discovery-extend-the-house-before-you-build.html")
    tm = json.loads(read("atlas-tools/search-topic-map.json"))
    need(sm.count("<loc>https://plotnua.ie/%s</loc>" % PAGE) == 1, "S13 not exactly one sitemap entry")
    need(sm.count("<loc>https://plotnua.ie/%s</loc>" % GUIDE) == 1, "S13 not exactly one guide sitemap entry")
    recs = [r for r in json.loads(idx)["records"] if r.get("route") == PAGE]
    need(len(recs) == 1 and recs[0].get("type") == "possibility", "S13 not exactly one Search possibility record for the page")
    need(not [e for e in tm["entries"] if PAGE in e.get("targets", [])], "S13 a governed search phrase targets the page (none approved)")
    cards = re.findall(r'<a class="lib-card" href="%s" data-cat="([^"]+)">(.*?)</a>' % re.escape(PAGE), lib, re.S)
    need(len(cards) == 1 and cards[0][0] == "Space" and "assets/disc040/img/DISC-040-POSSIBLE-1024.jpg" in cards[0][1]
         and '<span class="lib-aichip">AI-generated illustration</span>' in cards[0][1] and "BEFORE" not in cards[0][1],
         "S13 the Library card (one, Space, the POSSIBLE copy, with the AI chip)")
    need(ext.count('href="%s"' % PAGE) == 1, "S13 the inbound link from the Home Extensions build guide")
    # S14 provenance by hash
    reg = json.loads(read("image-provenance-records.json"))
    masters = {r["asset"]: r for r in reg["records"]}
    derivs = {d["asset"]: d for d in reg["derivatives"]}
    used = set(re.findall(r'assets/disc040/img/DISC-040-[A-Za-z0-9-]+\.(?:webp|jpg|png)', s + lib + guide))
    need(len(used) >= 13, "S14 the DISC-040 images in use (%d)" % len(used))
    sha = lambda a: hashlib.sha256(open(os.path.join(ROOT, a), "rb").read()).hexdigest()
    for a in sorted(used):
        d = derivs.get(a); src = (d or {}).get("derived_from", {}); m = masters.get(src.get("asset"))
        need(d and m and m.get("class") == "AI_ILLUSTRATION", "S14 %s is not a recorded derivative of a declared AI master" % a)
        need(m and "discovery" in m.get("permitted_surfaces", []), "S14 %s: its master does not permit the discovery surface" % a)
        need(d and files(a) and sha(a) == d["sha256"], "S14 %s differs from its recorded derivative" % a)
        need(m and src.get("sha256") == m["sha256"] and sha(m["asset"]) == m["sha256"], "S14 %s: its master is not the declared, unchanged file" % a)
    card_src = derivs.get("assets/disc040/img/DISC-040-POSSIBLE-1024.jpg", {}).get("derived_from", {}).get("asset")
    need("library-card" in masters.get(card_src, {}).get("permitted_surfaces", []), "S14 the Library card's master does not permit library-card")
    need("POSSIBLE" in derivs.get("assets/disc040/img/DISC-040-og-1200x630.jpg", {}).get("derived_from", {}).get("asset", ""),
         "S14 the share image is made from the POSSIBLE")

    for asset in set(re.findall(GALLERY_ASSET, s)):
        record = masters.get(asset, {})
        need(record.get("class") == "AI_ILLUSTRATION" and record.get("permitted_surfaces") == ["discovery"]
             and files(asset) and sha(asset) == record.get("sha256"),
             "S14 gallery image differs from its declared illustration: " + asset)

    if "--self-test" in sys.argv:
        faults = [
            ("S1", s.replace('content="index, follow"', 'content="noindex, nofollow"', 1), guide),
            ("S2", s.replace('"@type": "WebPage"', '"@type": "WebPage", "price": "1"', 1), guide),
            ("S3", s.replace("<h1>Self-Build Homes</h1>", "<h1>x</h1>", 1), guide),
            ("S4", s.replace('src="assets/disc040/img/self-build-don.jpg"', 'src="missing.jpg"', 1), guide),
            ("S5", s.replace('id="hyHeroCompare" data-start="74"', 'id="hyHeroCompare" data-start="50"', 1), guide),
            ("S6", s.replace('>AI-generated illustration</figcaption>', '>Photo</figcaption>', 1), guide),
            ("S7", s, guide.replace('id="building-control"', 'id="other"', 1)),
            ("S8", s + '<p>our partner</p>', guide),
            ("S9", s, guide + '<p>no planning permission needed</p>'),
            ("S10", s, guide.replace("itemised prices", "a price", 1)),
            ("S11", s, guide + '<form><textarea></textarea></form>'),
            ("S11", s, guide + '<script>fetch("https://x.workers.dev/i")</script>'),
        ]
        missed = [key for key, home_case, guide_case in faults
                  if not any(problem.startswith(key + " ") for problem in check(home_case, guide_case, files))]
        print("DISC-040 PAGE · SELF-TEST " + ("OK (%d planted faults caught)" % len(faults) if not missed else "MISSED %s" % missed))
        if missed:
            sys.exit(1)
    if problems:
        print("DISC-040 PAGE · FAILED")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    print("DISC-040 PAGE · OK (S1-S14)")


if __name__ == "__main__":
    main()
