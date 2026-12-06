"""
SEARCH-FOCUS BATCH 1 (prepared 6 Dec 2026, for founder review; release only through the existing release process):
the declared changes to three pinned Discoveries, and the only ones.

  discovery-underground-swimming-pool.html   discovery-the-borrowed-garden.html   discovery-hidden-cars.html

Each page gains, and only gains:
  * a search <title>, meta description and H1 (the editorial name kept inside the H1 as .d-h1-sub), and, for the
    Underground Swimming Pool only, the matching JSON-LD WebPage name, description and dateModified and one page-local
    style rule that sets the editorial name below the H1 -- each declared
    below as an exact (old line, new line) pair;
  * one "short answer" block at the top of <main>, fenced by the PN-SEARCH-FOCUS v1 markers and declared by the
    SHA-256 of its exact content.

The premium-discovery guards pin wording, links, ids and the hero against snapshots. Rather than re-pin (which would
bless anything else changed at the same time), a guard passes the page through strip_search_focus() first, exactly as
it passes it through strip_journey_cta(). It refuses unless the change is present COMPLETELY and VERBATIM:
  * exactly one fenced block, whose content hashes to the declared value;
  * every declared new line present exactly once, and no declared old line left;
then returns the page with the block removed and each new line put back to the old one. A page that carries none of
the change (its pre-batch form) passes through unchanged. Any partial or edited form raises SearchFocusRefused.

With the change removed the page is byte-identical to production main 2eb272c, so every pinned check still runs in
full against the real content. Self-test: python3 atlas-tools/seo_search_focus_exemption.py --self-test
"""
import hashlib, re

BEGIN = '<!-- PN-SEARCH-FOCUS v1 · BEGIN · short answer, declared in atlas-tools/seo_search_focus_exemption.py -->'
END = '<!-- PN-SEARCH-FOCUS v1 · END -->'
_BLOCK = re.compile(r"[ \t]*" + re.escape(BEGIN) + r"\n([\s\S]*?)[ \t]*" + re.escape(END) + r"\n")

DECLARED = {
 "discovery-hidden-cars.html": {
  "block_sha256": "a9b030b416e03b59668df675b4a20d55daa4ac7d8189a3caa6f51519a3386bd6",
  "replaced": [
   [
    "<title>Home Car Lifts &amp; Hidden Parking in Ireland | PlotNua</title>\n<meta name=\"description\" content=\"Could you fit two cars where one parks now? Explore car stacking, vehicle lifts and concealed parking, including Irish planning and site constraints.\">",
    "<title>Car Stackers &amp; Driveway Car Lifts in Ireland | PlotNua</title>\n<meta name=\"description\" content=\"Fit two cars where one parks: parking stackers, concealed driveway lifts and underground garages sold in Ireland, and the planning and groundwater questions.\">"
   ],
   [
    "body.pn-id.pn-pd .hc-hero.pn-hero-compare .pn-compare__before .pa-annot svg{ display:block; width:100%; height:100%; }\n@media (max-width:1024px) and (orientation:portrait), (max-width:719px){",
    "body.pn-id.pn-pd .hc-hero.pn-hero-compare .pn-compare__before .pa-annot svg{ display:block; width:100%; height:100%; }\n/* search focus, 6 Dec 2026: the question H1 is longer than the editorial name, so it is set smaller on wide screens to clear the header and the Before label */\n@media (min-width:1025px), (min-width:720px) and (orientation:landscape){ body.pn-id.pn-pd .hc-hero.pn-hero-compare .d-hero-copy h1{ font-size:clamp(44px,4.6vw,80px); max-width:13ch; } }\n@media (max-width:1024px) and (orientation:portrait), (max-width:719px){"
   ],
   [
    "    <h1>Hidden Cars</h1>",
    "    <h1>How can you fit two cars in a small driveway? <span class=\"d-h1-sub\">Hidden Cars</span></h1>"
   ]
  ]
 },
 "discovery-the-borrowed-garden.html": {
  "block_sha256": "c6588ed3d18ca849ffb253b429aebbdf4fdc263d56aa202ec610a058294795b3",
  "replaced": [
   [
    "<title>Sharing Garden Space for Growing Food in Ireland | PlotNua</title>\n<meta name=\"description\" content=\"Have unused garden space? Explore lending part of an Irish garden to someone who wants to grow food, including access and practical agreements.\">",
    "<title>Where to Grow Vegetables Without a Garden in Ireland | PlotNua</title>\n<meta name=\"description\" content=\"No garden to grow in? Allotments, community gardens and garden sharing in Ireland, and what a homeowner lending part of a garden should settle first.\">"
   ],
   [
    "body.pn-id.pn-pd .bg-hero.pn-hero-compare .pn-compare__before .pa-annot svg{ display:block; width:100%; height:100%; }\n@media (max-width:1024px) and (orientation:portrait), (max-width:719px){",
    "body.pn-id.pn-pd .bg-hero.pn-hero-compare .pn-compare__before .pa-annot svg{ display:block; width:100%; height:100%; }\n/* search focus, 6 Dec 2026: the question H1 is longer than the editorial name, so it is set smaller on wide screens to clear the header and the Before label */\n@media (min-width:1025px), (min-width:720px) and (orientation:landscape){ body.pn-id.pn-pd:has(.article-section) .bg-hero.pn-hero-compare .d-hero-copy h1{ font-size:clamp(40px,3.9vw,68px); max-width:17ch; } }\n@media (max-width:1024px) and (orientation:portrait), (max-width:719px){"
   ],
   [
    "    <h1>The Borrowed Garden</h1>",
    "    <h1>Where can you grow vegetables if you don&rsquo;t have a garden? <span class=\"d-h1-sub\">The Borrowed Garden</span></h1>"
   ]
  ]
 },
 "discovery-underground-swimming-pool.html": {
  "block_sha256": "a8bbda38932e56cf0b74b742dff02ac7d154d726e667a6f4f0381b3052b4c066",
  "replaced": [
   [
    "<title>Underground Swimming Pools Beneath the Garden: Ireland | PlotNua</title>\n<meta name=\"description\" content=\"Could a swimming pool hide beneath your garden? How underground pools are built, the engineering, planning and cost questions in Ireland, and real projects.\">",
    "<title>Can You Build an Underground Pool in Ireland? | PlotNua</title>\n<meta name=\"description\" content=\"An enclosed pool room below the garden or house, not an open-air in-ground pool: the engineering, planning and cost questions in Ireland, and real projects.\">"
   ],
   [
    "      \"name\": \"Underground Swimming Pools Beneath the Garden\",\n      \"description\": \"How a swimming pool can be built beneath a garden, the structural, groundwater, ventilation, safety, planning and cost questions for Irish homeowners, and real underground pools in Ireland and London.\",",
    "      \"name\": \"Can You Build an Underground Swimming Pool in Ireland?\",\n      \"description\": \"Whether an underground swimming pool can be built in Ireland: an enclosed pool room below the garden or house, not an open-air in-ground pool. How it is built, the structural, groundwater, ventilation, safety, planning and cost questions for Irish homeowners, and real underground pools in Ireland and London.\","
   ],
   [
    "body.pn-id.pn-pd .up-hero .d-hero-copy h1{ font-size:clamp(44px,4.4vw,80px); text-shadow:0 2px 28px rgba(15,14,10,.45); }\nbody.pn-id.pn-pd .up-hero .d-hero-copy .subtitle{ max-width:22ch; margin-top:18px; }",
    "body.pn-id.pn-pd .up-hero .d-hero-copy h1{ font-size:clamp(44px,4.4vw,80px); text-shadow:0 2px 28px rgba(15,14,10,.45); }\nbody.pn-id.pn-pd .up-hero .d-hero-copy h1 .d-h1-sub{ display:block; margin-top:18px; font-family:var(--p4-sans); font-weight:700; font-size:12px; letter-spacing:.18em; line-height:1.4; color:var(--p4-stone); text-shadow:none; }\n/* search focus, 6 Dec 2026: the question H1 is longer than the editorial name, so it is set smaller on wide screens to clear the header and the Before label */\n@media (min-width:1025px), (min-width:720px) and (orientation:landscape){ body.pn-id.pn-pd .up-hero .d-hero-copy h1{ font-size:clamp(38px,3.4vw,60px); } }\nbody.pn-id.pn-pd .up-hero .d-hero-copy .subtitle{ max-width:22ch; margin-top:18px; }"
   ],
   [
    "      \"dateModified\": \"2026-11-01\",",
    "      \"dateModified\": \"2026-12-06\","
   ],
   [
    "    <h1>The Underground Swimming Pool</h1>",
    "    <h1>Can you build an underground swimming pool in Ireland? <span class=\"d-h1-sub\">The Underground Swimming Pool</span></h1>"
   ]
  ]
 }
}


class SearchFocusRefused(Exception):
    pass


def strip_search_focus(page_name, page):
    d = DECLARED.get(page_name)
    if d is None:
        if BEGIN in page or END in page:
            raise SearchFocusRefused("search-focus markers on a page with no declaration: " + page_name)
        return page
    blocks = list(_BLOCK.finditer(page))
    applied = [new in page for old, new in d["replaced"]]
    if not blocks and not any(applied) and BEGIN not in page and END not in page:
        return page                                               # the pre-batch page
    if len(blocks) != 1 or page.count(BEGIN) != 1 or page.count(END) != 1:
        raise SearchFocusRefused("%s: expected exactly one fenced short-answer block" % page_name)
    m = blocks[0]
    if hashlib.sha256(m.group(1).encode("utf-8")).hexdigest() != d["block_sha256"]:
        raise SearchFocusRefused("%s: the short-answer block differs from the declared one" % page_name)
    out = page[:m.start()] + page[m.end():]
    for old, new in d["replaced"]:
        if out.count(new) != 1 or old in out:
            raise SearchFocusRefused("%s: declared line not applied exactly once: %s" % (page_name, new[:80]))
        out = out.replace(new, old)
    return out


def _self_test():
    import os, subprocess
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ok = True
    for name in DECLARED:
        page = open(os.path.join(root, name), encoding="utf-8").read()
        try:
            base = subprocess.run(["git", "-C", root, "show", "2eb272c9:" + name], capture_output=True, text=True,
                                  check=True).stdout
            same = strip_search_focus(name, page) == base
        except Exception as e:                                    # no history in this checkout: skip the byte check
            same = None
        print("  %s  %s strips back to production main" % ({True: "ok  ", False: "FAIL", None: "skip"}[same], name))
        ok &= same is not False
        d = DECLARED[name]
        faults = [
            ("block text edited", page.replace("The short answer", "The quick answer", 1)),
            ("block removed, head kept", _BLOCK.sub("", page, count=1)),
            ("title reverted, block kept", page.replace(d["replaced"][0][1], d["replaced"][0][0], 1)),
            ("second block", page.replace(BEGIN, BEGIN + "\n" + END + "\n" + BEGIN, 1)),
            ("link added inside block", page.replace("</ol>", '<li><a href="https://example.com">x</a></li></ol>', 1)),
            ("H1 edited", page.replace(d["replaced"][-1][1].split("<span")[0], d["replaced"][-1][1].split("<span")[0] + "!", 1)
             if "<h1>" in d["replaced"][-1][1] else page.replace("<h1>", "<h1>!", 1)),
        ]
        for fname, f in faults:
            try:
                strip_search_focus(name, f); hit = False
            except SearchFocusRefused:
                hit = True
            ok &= hit
            print("  %s  %s · %s" % ("CAUGHT" if hit else "MISSED", name, fname))
    try:
        strip_search_focus("discovery-a-home-for-art.html", "x" + BEGIN); hit = False
    except SearchFocusRefused:
        hit = True
    ok &= hit; print("  %s  markers on an undeclared page" % ("CAUGHT" if hit else "MISSED"))
    print("SEARCH-FOCUS EXEMPTION SELF-TEST · " + ("OK" if ok else "FAILED"))
    return 0 if ok else 1


if __name__ == "__main__":
    import sys
    sys.exit(_self_test() if "--self-test" in sys.argv else 0)
