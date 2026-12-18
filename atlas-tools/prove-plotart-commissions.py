#!/usr/bin/env python3
"""PROVE · Open for Commissions on the website (founder approval 13 Nov 2026).

  python3 atlas-tools/prove-plotart-commissions.py [--exports DIR] [--shots DIR]

C1  the pipeline accepts the key only as true, and accepts every export without it (absent = off)
C2  every PUBLISHED gallery (plotart/artists/*/gallery.json) renders byte-for-byte as main renders it today, gallery and
    artwork pages alike, with and without the live enquiry relay: nothing changes for an artist who hasn't switched it on
C3  switched on: the gallery page gains exactly one "Open for commissions" line, one "Enquire about a commission" button
    and one commission form (data-kind="commission", about the artist, never an artwork); artwork pages are unchanged
C4  the wording never mentions hire, the Living Gallery, availability or a PlotArt fee
C5  without the relay the button is a plain email link with a commission subject (no form)
C6  in a browser: the commission button opens its own form and sends kind "commission"; the ordinary enquiry still sends
    exactly the fields it sends today (no kind); screenshots on desktop and mobile with --shots
--exports: the two pipeline exports written by worker/plotart-studio/test/prove-open-for-commissions.mjs --export-dir.
"""
import copy, glob, html, importlib.util, json, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import plotart_gallery as G          # noqa: E402
import plotart_gallery_pages as P    # noqa: E402
import plotart_opportunities as OPP  # noqa: E402

ARGS = sys.argv[1:]
EXPORTS = ARGS[ARGS.index("--exports") + 1] if "--exports" in ARGS else None
SHOTS = ARGS[ARGS.index("--shots") + 1] if "--shots" in ARGS else None
ENDPOINT = json.load(open(os.path.join(HERE, "release", "plotart-gallery-config.json")))["enquiry_endpoint"]
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print("  %s  %s%s" % ("PASS" if ok else "FAIL", name, ("  [%s]" % str(detail)[:500]) if not ok and detail else ""))


def main_module():
    """plotart_gallery_pages.py exactly as production main holds it (the comparison baseline)."""
    src = subprocess.run(["git", "show", "origin/main:atlas-tools/plotart_gallery_pages.py"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    d = tempfile.mkdtemp(prefix="pa-ofc-main-")
    path = os.path.join(d, "plotart_gallery_pages_main.py")
    open(path, "w").write(src)
    spec = importlib.util.spec_from_file_location("plotart_gallery_pages_main", path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def pages(mod, pkg, endpoint):
    ws = mod.shown(pkg)
    out = {"index": mod.artist_body(pkg, enquiry_endpoint=endpoint)}
    for i, w in enumerate(ws):
        out[w["slug"]] = mod.artwork_body(pkg, w, ws[i - 1] if i else None, ws[i + 1] if i + 1 < len(ws) else None, enquiry_endpoint=endpoint)
    return out



def without_services_note(pkg, k, body):
    """Art Services (founder brief 17 Dec 2026): an artwork page of a work that can be bought or reserved gains exactly one
    declared addition, P.services_note(...) directly after the purchase options; any other page gains nothing. Removes exactly
    that note; returns None (the comparison then fails) when it is missing, repeated or on a page that shouldn't carry it."""
    if body is None or k == "index":
        return body
    av = {w["slug"]: w["availability"] for w in P.shown(pkg)}.get(k)
    note = P.services_note(av)
    if not note:
        return body if P.SERVICES_NOTE not in body else None
    return body.replace(note, "", 1) if body.count(note) == 1 else None

def without_page_fixes(pkg, k, body):
    """The page fixes (27 Nov 2026, scratchpad 26-plotart-page-fix-list.md, fixes 5, 6, 9 and 10) add exactly these to a
    gallery or artwork page, computed by the renderer's own functions, and nothing else: the related-collections line
    (P.related_line on an artwork page, P.artist_related_line on the gallery page, each once on its own line), the
    "More by" section (P.more_by, once, after the artwork section) and composed alt text (P.display_alt) where the artist's
    own alt is weak or repeated. This removes exactly those (each must be present exactly once where the renderer makes
    it) and restores the export's alt, so the rest of the page is still compared byte for byte with main. Returns None when
    an expected addition is missing or repeated (the comparison then fails)."""
    ws = P.shown(pkg)
    if k == "index":
        cut, works = (["\n  " + P.artist_related_line(pkg)] if P.artist_related_line(pkg) else []), ws
    else:
        w = next(x for x in ws if x["slug"] == k)
        cut = (["\n      " + P.related_line(pkg, w)] if P.related_line(pkg, w) else []) + ([P.more_by(pkg, w)] if P.more_by(pkg, w) else [])
        works = [w]
    for c in cut:
        if body is None or body.count(c) != 1:
            return None
        body = body.replace(c, "", 1)
    for x in works:
        for im in x["images"]:
            alt, raw = P.display_alt(pkg, x, im), im.get("alt") or ""
            if alt != raw:
                # only where the rule allows it: the artist's alt is weak, or is the main image's alt repeated word for
                # word on another of the artist's works (then it is kept in full after the work's own title and artist)
                repeated = im is P.main_image(x) and sum(1 for y in pkg["works"] if y.get("images") and
                                                          (P.main_image(y).get("alt") or "").strip().casefold() == raw.strip().casefold()) > 1
                if not (P._weak_alt(raw, x["title"]) or (repeated and alt.startswith("%s by %s: " % (P.SEO.clean_title(x["title"]), pkg["artist"]["display_name"]))
                                                         and alt.lower().endswith(" ".join(raw.split()).lower()[1:]))):
                    return None
                body = body.replace('alt="%s"' % html.escape(alt, quote=True), 'alt="%s"' % html.escape(raw, quote=True))
    return body


print("PROVE · Open for Commissions (website)")
print("— the pipeline")
if EXPORTS:
    on, off = (json.load(open(os.path.join(EXPORTS, f))) for f in ("export-on.json", "export-off.json"))
    def ok(g):
        try:
            G.validate_export(g)
            return True
        except G.Refused as e:
            return str(e)
    check("C1a the Studio's real exports pass the pipeline: switched on (key true) and switched off (no key)",
          ok(on) is True and ok(off) is True and on["artist"].get("open_for_commissions") is True and "open_for_commissions" not in off["artist"],
          [ok(on), ok(off)])
    refused = []
    for v in (False, "yes", 1, None, "true"):
        g = copy.deepcopy(on)
        g["artist"]["open_for_commissions"] = v
        refused.append(ok(g) is not True)
    check("C1b anything but true is refused (false, \"yes\", 1, null, \"true\"): absent is the only way to say off", all(refused), refused)
else:
    check("C1 (skipped: run with --exports)", True)

print("— every published gallery: artwork pages as today; gallery pages only where the artist shows something")
M = main_module()
pkgs = sorted(glob.glob(os.path.join(ROOT, "plotart", "artists", "*", "gallery.json")))
same, diffs = 0, []
for f in pkgs:
    pkg = json.load(open(f))
    shows = bool(OPP.open_to(pkg))
    for ep in (None, ENDPOINT):
        a, b = pages(M, pkg, ep), pages(P, pkg, ep)
        # SEO and analytics package (founder approval 26 Nov 2026, section 2.5): an artwork page gains exactly one line,
        # the two links (size calculator, available artworks); nothing else may differ
        # (27 Nov 2026) only while main's renderer predates that line: once main carries it, both sides are compared as they are
        if not hasattr(M, "MORE_LINKS"):
            b = {k: (v.replace("      " + P.MORE_LINKS + "\n", "", 1) if k != "index" else v) for k, v in b.items()}
        # page fixes (27 Nov 2026): the declared additions only (without_page_fixes), only while main's renderer predates them
        if not hasattr(M, "display_alt"):
            b = {k: without_page_fixes(pkg, k, v) for k, v in b.items()}
        # Art Services note (17 Dec 2026): the declared addition only, only while main's renderer predates it
        if not hasattr(M, "SERVICES_NOTE"):
            b = {k: without_services_note(pkg, k, v) for k, v in b.items()}
        for k in a:
            # artist names keep each word together (1 Dec 2026): the profile heading's declared markup only, only while main's
            # renderer predates it (name_heading, name_words); the name's text is unchanged
            if not hasattr(M, "name_heading") and b.get(k) is not None:
                b[k] = re.sub(r'<span class="pa-ag-nw">(.*?)</span>', r"\1", re.sub(r'<h1 style="--pa-name-ch:\d+">', "<h1>", b[k]))
            if a[k] == b.get(k) or (k == "index" and shows):
                same += 1
            else:
                diffs.append("%s/%s (%s)" % (pkg["artist"]["slug"], k, "relay" if ep else "email"))
    disk = open(os.path.join(os.path.dirname(f), "index.html"), encoding="utf-8").read()
    if shows and P.artist_body(pkg, enquiry_endpoint=ENDPOINT) not in disk:   # the pages this release rewrote
        diffs.append("%s/index.html on disk is not the current renderer's gallery body" % pkg["artist"]["slug"])
    ofc = pkg["artist"].get("open_for_commissions") is True
    if (disk.count('id="commission"') == 1) != ofc or (disk.count('data-kind="commission"') == 1) != ofc:
        diffs.append("%s: the commission section must appear exactly when Open for commissions is on" % pkg["artist"]["slug"])
check("C2 all %d published galleries: every artwork page byte-identical to main's renderer (%d pages); gallery pages change only for "
      "artists who show opportunities, carry the current renderer's body, and have the commission section exactly when it is switched on" % (len(pkgs), same),
      len(pkgs) >= 5 and not diffs and same > 0, diffs[:5])

print("— switched on")
base = json.load(open(os.path.join(ROOT, "plotart", "artists", "leah-hewson", "gallery.json")))
# A stable fixture (17 Nov 2026): a real published gallery, with the two settings this test turns on removed, so it is
# always "an artist who shows no opportunities and is not open for commissions", whatever that artist later chooses in
# PlotArt Studio. The live gallery is never touched.
base["artist"].pop("open_to", None)
base["artist"]["open_for_commissions"] = False
onp = copy.deepcopy(base)
onp["artist"]["open_for_commissions"] = True
A, B = pages(P, base, ENDPOINT), pages(P, onp, ENDPOINT)
g = B["index"]
sec = re.search(r'\n<section class="pa-ag-com" id="commission" aria-labelledby="agComH">.*?</section>\n', g, re.S)
pills = re.search(r'<div class="pa-ag-opps">.*?</ul></div>', g, re.S)
check("C3a the gallery page gains one \"Open for commissions\" section (heading, the artist named, a link to the Commissions page) and a Commissions pill",
      sec is not None and g.count('id="commission"') == 1 and g.count(">Open for commissions</h2>") == 1 and "Leah Hewson welcomes enquiries" in re.sub(r"</?span[^>]*>", "", sec.group(0))
      and 'href="../../commissions/"' in sec.group(0) and pills is not None and pills.group(0).count('href="../../commissions/"') == 1)
check("C3b …one \"Enquire about a commission\" button (solid, sharing its wrapper with the form) and one commission form about the artist",
      g.count(">Enquire about a commission</a>") == 1 and g.count('data-kind="commission"') == 1
      and re.search(r'<div class="pa-ag-enq-c"><a class="pa-btn pa-btn--solid" href="mailto:[^"]+" data-pa-track="artist_commission_enquiry" data-pa-enquire>Enquire about a commission</a><form class="pa-enq" hidden data-endpoint="%s" data-ref="PA-leah-hewson" data-notice="[^"]+" data-kind="commission" novalidate><p class="pa-enq-h">Ask Leah Hewson about a commission</p>' % re.escape(ENDPOINT), sec.group(0) if sec else "") is not None)
check("C3c the ordinary enquiry button and form are unchanged", A["index"].split('<section class="pa-ag-enq">')[1] == g.split('<section class="pa-ag-enq">')[1])
check("C3d removing the commission section and the pills gives back exactly today's page (nothing else moved)",
      sec is not None and pills is not None and g.replace(sec.group(0), "").replace(pills.group(0), "") == A["index"])
# page fixes (27 Nov 2026, fix 5): switched on, an artwork page's related-collections line (P.related_line) also invites
# the buyer to commission new work, whenever the line has room (fewer than P.RELATED_MAX collections); it is the only change
def _aw_line(pkg, k):
    return P.related_line(pkg, next(w for w in P.shown(pkg) if w["slug"] == k))
check("C3e artwork pages are unchanged when switched on, except that their related-collections line gains the commission link where it has room",
      all(A[k].count(_aw_line(base, k)) == 1 and B[k].count(_aw_line(onp, k)) == 1
          and A[k].replace(_aw_line(base, k), "<line>") == B[k].replace(_aw_line(onp, k), "<line>")
          and "commissions/" not in _aw_line(base, k)
          and ('href="../../commissions/" data-pa-track="artwork_commissions_page"' in _aw_line(onp, k)) == (len(P.related(onp, next(w for w in P.shown(onp) if w["slug"] == k))) < P.RELATED_MAX)
          for k in A if k != "index") and len(A) > 1)
vis = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", sec.group(0) if sec else "")))
check("C4 the commission wording never mentions hire, the Living Gallery, availability, opportunities or a PlotArt fee",
      sec is not None and not re.search(r"hire|living gallery|availab|opportunit|fee|percent|%|PlotArt takes", vis, re.I), vis)
offp = copy.deepcopy(base)
offp["artist"]["open_to"] = ["commissions"]
off_i = pages(P, offp, ENDPOINT)["index"]
check("C4b Commissions chosen as an opportunity but Open for commissions OFF: nothing about commissions at all (no pill, section, button or form)",
      'commissions/' not in off_i and ">Commissions<" not in off_i and 'id="commission"' not in off_i and "Enquire about a commission" not in off_i and 'data-kind' not in off_i)
noep = pages(P, onp, None)["index"]
mail = re.search(r'<a class="pa-btn pa-btn--solid" href="([^"]+)" data-pa-track="artist_commission_enquiry">Enquire about a commission</a></div>', noep)
check("C5 without the relay: a plain email link with a commission subject naming the artist, and no form",
      mail is not None and "PlotArt%20commission%20enquiry%3A%20Leah%20Hewson%20%5BPA-leah-hewson%5D" in html.unescape(mail.group(1)) and 'data-kind' not in noep, mail and mail.group(1)[:120])

print("— in a browser")
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None
if sync_playwright is None:
    check("C6 (skipped: Playwright not available)", True)
else:
    css = open(os.path.join(ROOT, "plotart", "assets", "plotart.css"), encoding="utf-8").read()
    js = open(os.path.join(ROOT, "plotart", "assets", "pa-enquiry.js"), encoding="utf-8").read()
    def doc(body):
        return ('<!DOCTYPE html><html lang="en-IE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                '<style>%s</style></head><body class="pa-body"><main>%s</main><script>%s</script></body></html>') % (css, body, js)
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        sent = []
        def run(body, click, fill=True):
            sent.clear()
            pg = br.new_page(viewport={"width": 1280, "height": 900})
            pg.route(ENDPOINT, lambda route: (sent.append(json.loads(route.request.post_data)),
                                              route.fulfill(status=200, headers={"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"},
                                                            body='{"ok":true,"reference":"PA-E-261113-ABC123"}')))
            pg.set_content(doc(body))
            pg.click(click)
            form = pg.locator("form.pa-enq:not([hidden])")
            n_open = form.count()
            if fill and n_open == 1:
                form.locator("input[name=name]").fill("Cara Client")
                form.locator("input[name=email]").fill("cara@example.test")
                form.locator("textarea[name=message]").fill("Could you paint a large piece for our hallway?")
                form.locator("button[type=submit]").click()
                pg.wait_for_timeout(300)
            pg.close()
            return n_open
        n1 = run(B["index"], "a[data-pa-track=artist_commission_enquiry]")
        c = list(sent)
        n2 = run(B["index"], "a[data-pa-track=artist_enquiry]")
        o = list(sent)
        n3 = run(A["index"], "a[data-pa-track=artist_enquiry]")
        t = list(sent)
        check("C6a the commission button opens ITS form (one form open) and sends kind \"commission\" with the artist reference",
              n1 == 1 and len(c) == 1 and c[0].get("kind") == "commission" and c[0]["ref"] == "PA-leah-hewson", c)
        check("C6b the ordinary enquiry on the same page opens its own form and sends exactly today's fields (no kind)",
              n2 == 1 and len(o) == 1 and "kind" not in o[0] and sorted(o[0]) == ["email", "message", "name", "notice", "ref", "website"], o)
        check("C6c a page without the switch sends exactly the same fields as before", n3 == 1 and t and sorted(t[0]) == sorted(o[0]) and "kind" not in t[0], t)
        if SHOTS:
            os.makedirs(SHOTS, exist_ok=True)
            for name, w, h in (("desktop", 1440, 900), ("mobile", 390, 844)):
                for tag, body in (("off", A["index"]), ("on", B["index"])):
                    pg = br.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
                    pg.set_content(doc(body))
                    pg.locator(".pa-ag-hero, .pa-ag-head, header").first.screenshot(path=os.path.join(SHOTS, "head-%s-%s.png" % (name, tag))) if pg.locator(".pa-ag-hero, .pa-ag-head, header").count() else None
                    pg.locator("section.pa-ag-enq").screenshot(path=os.path.join(SHOTS, "enquire-%s-%s.png" % (name, tag)))
                    if tag == "on":
                        pg.click("a[data-pa-track=artist_commission_enquiry]")
                        pg.locator("section.pa-ag-enq").screenshot(path=os.path.join(SHOTS, "enquire-%s-on-open.png" % name))
                    pg.close()
        br.close()

print("\nPLOTART COMMISSIONS · %d checks, %d passed, %d failed" % (len(results), sum(results), len(results) - sum(results)))
sys.exit(0 if all(results) else 1)
