#!/usr/bin/env python3
"""DISC-038 · The Hidden Shelter: page, claims, containment and provenance proof (read-only).
Release candidate (Stage 6, prepared 10 Nov 2026), branch release-prep/disc038-hidden-shelter, NOT deployed. Modelled on prove-disc037-page.py.

    python3 atlas-tools/prove-disc038-page.py [--self-test]

  S1  one <title>, a meta description (60-160 chars), canonical and og:url; robots "index, follow" (release candidate);
      no preview chip or band left
  S2  JSON-LD parses; no Product, Offer, price, LocalBusiness, Review, FAQPage or AggregateOffer data
  S3  exactly one H1 ("The Hidden Shelter") and the approved hero question; no compact title above the image
  S4  every local href/src/srcset resolves to a file
  S5  the standard pn-compare hero: shared stylesheet and script, opening at 100% BEFORE, the founder's pair (hero and phone
      copies) with descriptive alts, BEFORE the priority image, tags, keyboard help, jump group, the approved AI disclosure
      in the figure and directly beneath the hero; the share image is the POSSIBLE
  S6  six chapters, in order, with the six approved titles
  S7  the chapter 02 section illustration is kept, with a descriptive alt and its AI disclosure
  S8  supplier qualifications: no confirmed Irish supply, not a partner, no agreement, not a recommendation; no distributor,
      installer, certification, guarantee or endorsement wording
  S9  planning and feasibility cautions: Class 3 excludes habitation, 30 m2, Section 10 declaration (EUR 80; Section 5 until 26 Nov 2026), not legal advice,
      groundwater, radon; no blanket exemption wording
  S10 prices are advertised international prices, exclude delivery and installation, no maker has quoted, checked date
  S11 no form or form control (no-form route), the exploratory-status statement kept;
      no fetch, XHR, beacon, Workers, Formspree, Airtable or WhatsApp enquiry link
  S12 protection is never promised: "Features are not protection" and "No guarantees" present; no "guaranteed safe",
      "bomb-proof", "nuclear-proof", "fully protected" wording
  S13 release wiring: exactly one sitemap entry; a Search possibility record routed to the page; exactly one Garden
      Library card showing the recorded POSSIBLE copy with the AI chip; no governed search-map entry
  S14 provenance: every DISC-038 image in use is exactly a recorded derivative (sha256) of a declared, unchanged
      AI_ILLUSTRATION master that permits the discovery surface
Prints "DISC-038 PAGE · OK" only when every check passes.
"""
import hashlib, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = "discovery-the-hidden-shelter.html"
URL = "https://plotnua.ie/" + PAGE
AI = "Illustrative AI-generated visualisation. Not an actual installation."
CHAPTERS = ["The new shelter age", "Life below ground", "The engineering behind protection", "The international market",
            "Could it work in Ireland?", "Explore the possibility"]


def text(fragment):
    t = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->", " ", fragment, flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t)))


def read(p):
    return open(os.path.join(ROOT, p), encoding="utf-8").read()


def check(s, files):
    problems = []

    def need(cond, msg):
        if not cond:
            problems.append(msg)

    flat = text(s); low = flat.lower()
    nocom = re.sub(r"<!--.*?-->", " ", s, flags=re.S)
    # S1
    need(len(re.findall(r"<title>[^<]+</title>", s)) == 1, "S1 one <title>")
    for pat in (r'<meta name="description" content="[^"]{60,160}"', r'<link rel="canonical" href="%s"' % re.escape(URL),
                r'<meta property="og:url" content="%s"' % re.escape(URL), r'<meta name="robots" content="index, follow">'):
        need(re.search(pat, s), "S1 missing: " + pat)
    need("noindex" not in s and "hs-chip" not in s and "hs-preview" not in s and "Private preview" not in s,
         "S1 a preview marker is left (noindex, preview chip or band)")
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
    need(len(re.findall(r"<h1[\s>]", s)) == 1 and "<h1>The Hidden Shelter</h1>" in s, "S3 exactly one H1, the title")
    need("What if your family had a place to retreat when the unexpected happens?" in s, "S3 the hero question")
    need("pn-hero-compare__mtitle" not in nocom, "S3 a compact title repeats the heading above the image")
    # S4
    refs = set(re.findall(r'(?:href|src)="([^"#?]+)', nocom)) | {
        u.strip().split(" ")[0] for ss in re.findall(r'(?:srcset|imagesrcset)="([^"]+)"', nocom) for u in ss.split(",")}
    for ref in refs:
        if ref.startswith(("http:", "https:", "mailto:", "tel:", "data:", "/")) or not ref:
            continue
        need(files(ref.split("?", 1)[0].split("#", 1)[0]), "S4 local reference does not resolve: " + ref)
    # S5
    hero = re.search(r'<header class="d-hero[^"]*\bpn-hero-compare--std\b[^"]*">(.*?)</header>', s, re.S)
    h5 = hero.group(1) if hero else ""
    need(hero and "hs-hero" in hero.group(0)[:90], "S5 the standard slider hero")
    need('href="assets/identity/pn-compare.css?v=' in s and 'src="assets/identity/pn-compare.js?v=' in s, "S5 the shared slider stylesheet and script")
    need(re.search(r'<figure class="pn-compare pn-compare--hero" id="hsHeroCompare" data-start="100"', h5)
         and re.search(r'class="pn-compare__range" type="range" min="0" max="100" step="1" value="100"', h5), "S5 the slider opens at 100% BEFORE")
    for role, layer in (("BEFORE", "before"), ("POSSIBLE", "possible")):
        pc = re.search(r'<div class="pn-compare__%s">\s*<picture>(.*?)</picture>' % layer, h5, re.S)
        body = (pc.group(1) if pc else "").replace("?v=20261111", "")
        need(("assets/disc038/img/DISC-038-%s-1024.jpg" % role) in body and ("DISC-038-%s-M-819.webp" % role) in body
             and ("DISC-038-%s-1536.webp 1536w" % role) in body, "S5 the %s layer and its phone copy" % role)
        alt = re.search(r'alt="([^"]*)"', body)
        need(alt and alt.group(1).startswith(role.capitalize() + ":") and len(alt.group(1)) >= 60 and "AI-generated" in alt.group(1),
             "S5 the %s layer needs its descriptive, disclosing alt" % role)
        if role == "BEFORE":
            need('fetchpriority="high"' in body, "S5 BEFORE, seen first, is the priority image")
    need('<p class="pn-compare__tag is-before" aria-hidden="true">Before</p>' in h5 and '<p class="pn-compare__tag is-possible" aria-hidden="true">Possible</p>' in h5,
         "S5 the Before and Possible tags")
    need('aria-describedby="hsHeroCompareKeys"' in h5 and 'id="hsHeroCompareKeys"' in h5 and 'class="pn-compare__jump" role="group"' in h5,
         "S5 the keyboard help and the jump group")
    need('<p class="pn-compare__note">%s</p>' % AI in h5, "S5 the hero AI disclosure")
    need(re.search(r'</header>\n<p class="pn-hero-note pn-hero-note--inset"[^>]*>%s</p>' % re.escape(AI), s), "S5 the desktop AI disclosure beneath the hero")
    need('<meta property="og:image" content="https://plotnua.ie/assets/disc038/img/DISC-038-og-1200x630.jpg">' in s, "S5 the share image")
    # S6
    ks = re.findall(r'<div class="lg-chapter" id="lg-ch0(\d)">.*?<p class="lg-kicker">([^<]+)</p>', s)
    need([k for k, _t in ks] == list("123456"), "S6 six chapters in order: %s" % [k for k, _t in ks])
    need([html.unescape(t) for _k, t in ks] == CHAPTERS, "S6 the approved chapter titles: %s" % [t for _k, t in ks])
    # S7
    ch2 = re.search(r'id="lg-ch02".*?id="lg-ch03"', s, re.S)
    sec = re.search(r'<figure class="hs-section[^"]*">(.*?)</figure>', ch2.group(0) if ch2 else "", re.S)
    sb = sec.group(1) if sec else ""
    need("DISC-038-SECTION-1024.jpg" in sb and "DISC-038-SECTION-1536.webp" in sb, "S7 the chapter 02 section illustration")
    alt = re.search(r'alt="([^"]*)"', sb)
    need(alt and len(alt.group(1)) >= 60, "S7 the section illustration needs a descriptive alt")
    need("AI-generated illustration" in sb and "Not to scale" in sb and "not a specific product or installation" in sb, "S7 the section illustration lacks its AI disclosure")
    # S8
    # Stage 11 (10 Nov 2026): founder-approved relationship wording replaces the Stage 6 "None has confirmed" sentences.
    for must in ("PlotNua has no confirmed commercial relationship with the manufacturers listed",
                 "Irish availability, installation arrangements and final prices would need to be established directly with each supplier",
                 "Inclusion is not a recommendation", "no confirmed partnership or commercial relationship with any manufacturer",
                 "we are not a distributor or an installer", "PlotNua has no confirmed commercial relationship with Burrowed"):
        need(must in flat, "S8 supplier qualification missing: " + must)
    for bad in ("authorised distributor", "authorized distributor", "official distributor", "exclusive irish", "certified installer",
                "our partner", "partnered with", "endorsed by", "approved installer", "we install", "we supply"):
        need(bad not in low, "S8 distributor or endorsement wording: " + bad)
    # S9
    for must in ("not for human habitation", "30 m2", "Section 10 declaration", "€80", "not legal or planning advice", "Groundwater", "Radon"):
        need(must.replace("m2", "m²") in flat or must.replace("m2", "m 2") in flat, "S9 planning or feasibility caution missing: " + must)
    for bad in ("no planning permission needed", "does not need planning", "always exempt", "guaranteed exempt", "no permission required"):
        need(bad not in low, "S9 blanket exemption wording: " + bad)
    # 29 Dec 2026 (founder instruction): Section 10 of the 2024 Act replaced Section 5 on 26 Nov 2026. The old route may be
    # named once, only to say that it was replaced; building control must stay a separate caution.
    need(low.count("section 5") <= 1 and "26 November 2026" in flat
         and not re.search(r"(?:for|get|request|seek) an? section 5|section 5 fee", low),
         "S9 the replaced Section 5 route is presented as current")
    need("Building control is separate" in flat, "S9 the building control caution is missing")
    # Stage 11: Class 3A is mentioned only with the caution that neither class permits an underground shelter.
    need("Class 3A" in flat and "Neither class should be read as permitting an underground shelter" in flat,
         "S9 Class 3A context or its caution missing")
    # S10
    for must in ("Advertised prices in each maker’s home market", "None of these figures is a quote for an Irish installation",
                 "checked 10 November 2026",
                 "An Irish installed price isn’t known yet"):
        need(must in flat, "S10 price qualification missing: " + must)
    # Stage 11: claims corrected by the Stage 10 evidence verification must not return.
    for bad in ("twice the european", "order book has tripled", "can’t install outside the uk", "with nbc filtration included",
                "a safe maker since 1978", "a leading us maker", "for 72 hours", "no maker has quoted",
                # Stage 14 (founder-approved W1-W4, W6, 10 Nov 2026)
                "burrowed is not a plotnua partner", "no agreement with it", "£132,000–€170,000",
                "no irish business sells", "a shelter reduces some risks", "plotnua is looking into whether"):
        need(bad not in low, "S10 corrected claim has returned: " + bad)
    # S11
    # No-form publication route (founder Stage 6, 10 Nov 2026): no form or form control anywhere on the page, and the
    # exploratory-status statement is kept.
    need(not re.search(r"<(form|select|textarea)\b", s), "S11 a form or form control is present (no-form route)")
    inputs = re.findall(r"<input\b[^>]*>", s)   # only the shared search rail and the slider's own range control may remain
    need(len(inputs) == 2 and any('class="pns-input"' in i and 'type="search"' in i for i in inputs)
         and any('class="pn-compare__range"' in i and 'type="range"' in i for i in inputs),
         "S11 an input other than the site search and the slider range: %s" % [i[:60] for i in inputs])
    need("No shelter is available through PlotNua today" in flat and "not taking orders, deposits or quote requests" in flat,
         "S11 the exploratory-status statement is missing")
    # The generated site-wide header (pn_header.py, byte-checked by prove-global-header.py) carries PlotNua's general WhatsApp
    # contact pill on every page; it is not a DISC-038 enquiry route, so the scan covers everything outside the header blocks.
    page_only = re.sub(r"<!-- PLOTNUA HEADER v2 · (BAR|ROW) · BEGIN.*?<!-- PLOTNUA HEADER v2 · \1 · END -->", "", s, flags=re.S)
    need(page_only.count("PLOTNUA HEADER v2") == 0 and s.count("PLOTNUA HEADER v2") == 4, "S11 the header blocks are not exactly the generated pair")
    for bad in ("fetch(", "xmlhttprequest", "sendbeacon", "workers.dev", "formspree", "airtable", "wa.me/", "api.whatsapp"):
        need(bad not in page_only.lower(), "S11 data collection or enquiry routing: " + bad)
    # S12
    need("Features are not protection" in flat and "No guarantees" in flat, "S12 the protection cautions")
    for bad in ("guaranteed safe", "bomb-proof", "bombproof", "nuclear-proof", "fully protected", "100% safe", "survive any"):
        need(bad not in low, "S12 unsupported safety claim: " + bad)
    return problems


def main():
    s = read(PAGE)
    files = lambda p: os.path.exists(os.path.join(ROOT, p))
    problems = check(s, files)

    def need(cond, msg):
        if not cond:
            problems.append(msg)

    # S13 containment
    sm, idx, lib = read("sitemap.xml"), read("search-index-v1.json"), read("discoveries.html")
    tm = json.loads(read("atlas-tools/search-topic-map.json"))
    need(sm.count("<loc>https://plotnua.ie/%s</loc>" % PAGE) == 1, "S13 not exactly one sitemap entry")
    recs = [r for r in json.loads(idx)["records"] if r.get("route") == PAGE]
    need(len(recs) == 1 and recs[0].get("type") == "possibility",
         "S13 no Search record for the page (the Search build is blocked by its G10 180 KB guard; founder decision required)")
    # Stage 16A (founder decision, 10 Nov 2026): exactly one governed phrase may target the page, "garden bunker",
    # possibility scope, approved, targeting this page only. Any other phrase (e.g. a protection term) still fails.
    gov = [e for e in tm["entries"] if PAGE in e.get("targets", [])]
    need(len(gov) == 1 and gov[0].get("phrase") == "garden bunker" and gov[0].get("scope") == "possibility"
         and gov[0].get("status") == "APPROVED" and gov[0].get("targets") == [PAGE],
         "S13 governed search entries for the page must be exactly the approved 'garden bunker' (possibility scope)")
    cards = re.findall(r'<a class="lib-card" href="%s" data-cat="([^"]+)">(.*?)</a>' % re.escape(PAGE), lib, re.S)
    need(len(cards) == 1 and cards[0][0] == "Garden" and "assets/disc038/img/DISC-038-POSSIBLE-1024.jpg" in cards[0][1]
         and '<span class="lib-aichip">AI-generated illustration</span>' in cards[0][1] and "BEFORE" not in cards[0][1],
         "S13 the Library card (one, Garden, the POSSIBLE copy, with the AI chip)")
    # S14 provenance by hash
    reg = json.loads(read("image-provenance-records.json"))
    masters = {r["asset"]: r for r in reg["records"]}
    derivs = {d["asset"]: d for d in reg["derivatives"]}
    used = set(re.findall(r'assets/disc038/img/DISC-038-[A-Za-z0-9-]+\.(?:webp|jpg)', s))
    need(len(used) >= 18, "S14 the DISC-038 images in use (%d)" % len(used))
    sha = lambda a: hashlib.sha256(open(os.path.join(ROOT, a), "rb").read()).hexdigest()
    for a in sorted(used):
        d = derivs.get(a); src = (d or {}).get("derived_from", {}); m = masters.get(src.get("asset"))
        need(d and m and m.get("class") == "AI_ILLUSTRATION", "S14 %s is not a recorded derivative of a declared AI master" % a)
        need(m and "discovery" in m.get("permitted_surfaces", []), "S14 %s: its master does not permit the discovery surface" % a)
        need(d and files(a) and sha(a) == d["sha256"], "S14 %s differs from its recorded derivative" % a)
        need(m and src.get("sha256") == m["sha256"] and sha(m["asset"]) == m["sha256"], "S14 %s: its master is not the declared, unchanged file" % a)
    need("POSSIBLE" in derivs.get("assets/disc038/img/DISC-038-og-1200x630.jpg", {}).get("derived_from", {}).get("asset", ""),
         "S14 the share image is made from the POSSIBLE")

    if "--self-test" in sys.argv:
        faults = {
            "S1": s.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, nofollow">', 1),
            "S3": s.replace("<h1>The Hidden Shelter</h1>", "<h1>The Hidden Shelter</h1><h1>x</h1>", 1),
            "S3 ": s.replace('<header class="d-hero ns-hero rg-hero hs-hero', '<div class="pn-hero-compare__mtitle"></div><header class="d-hero ns-hero rg-hero hs-hero', 1),
            "S5": s.replace('id="hsHeroCompare" data-start="100"', 'id="hsHeroCompare" data-start="50"', 1),
            "S5 ": s.replace('<p class="pn-compare__note">%s</p>' % AI, '<p class="pn-compare__note"></p>', 1),
            "S6": s.replace('<p class="lg-kicker">Explore the possibility</p>', '<p class="lg-kicker">Buy now</p>', 1),
            "S7": s.replace('<figure class="hs-section', '<figure class="hs-gone', 1),
            "S8": s.replace("Inclusion is not a recommendation", "PlotNua is the authorised distributor", 1),
            "S9 ": s.replace("Neither class should be read as permitting an underground shelter", "Class 3A allows a shelter", 1),
            "S9": s.replace("not for human habitation", "fine for living in", 1),
            "S9  ": s.replace("for a Section 10 declaration", "for a Section 5 declaration", 1),
            "S9   ": s.replace("Building control is separate", "Building control", 1),
            "S10": s.replace("None of these figures is a quote for an Irish installation", "Irish price confirmed", 1),
            "S10 ": s.replace("about twice the worldwide average", "about twice the European level", 1),
            "S10  ": s.replace("A shelter may reduce some risks", "A shelter reduces some risks", 1),
            "S8 ": s.replace("PlotNua has no confirmed commercial relationship with Burrowed", "Burrowed is a PlotNua partner", 1),
            "S11": s.replace('<div class="rg-panel reveal">', '<form><textarea name="m"></textarea></form><div class="rg-panel reveal">', 1),
            "S11    ": s.replace('<div class="rg-panel reveal">', '<input type="email" name="email"><div class="rg-panel reveal">', 1),
            "S11 ": s.replace("No shelter is available through PlotNua today", "Shelters available now", 1),
            "S11  ": s.replace('<div class="rg-panel reveal">', '<a href="https://wa.me/353000000000?text=HS">WhatsApp us</a><div class="rg-panel reveal">', 1),
            "S11   ": s.replace('<div class="rg-panel reveal">', '<script>fetch("https://x.workers.dev/i")</script><div class="rg-panel reveal">', 1),
            "S12": s.replace("No guarantees", "Fully protected", 1),
        }
        missed = [k for k, t in faults.items() if not any(p.startswith(k.strip() + " ") for p in check(t, files))]
        print("DISC-038 PAGE · SELF-TEST " + ("OK (%d planted faults caught)" % len(faults) if not missed else "MISSED %s" % missed))
        if missed:
            sys.exit(1)
    if problems:
        print("DISC-038 PAGE · FAILED")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    print("DISC-038 PAGE · OK (S1-S14)")


if __name__ == "__main__":
    main()
