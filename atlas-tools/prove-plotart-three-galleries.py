#!/usr/bin/env python3
"""PROOF · the three-gallery rules of the PlotArt launch guard can fail (Phase A, 24 Nov 2026). Read-only on the repository.

    python3 atlas-tools/prove-plotart-three-galleries.py

Copies the published PlotArt pages to a scratch site, confirms prove-plotart-launch.py passes on the untouched copy, then
breaks one thing at a time and requires the guard to refuse with the rule that is meant to catch it. Also checks that the
standard header and footer (plotart-standard-chrome.py) and the gallery builder (build-plotart-galleries.py) have nothing left to do.
A guard that cannot fail proves nothing."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SW = os.path.join(ROOT, "atlas-tools", "release", "plotart-launch-switches.json")
MAN = os.path.join(ROOT, "atlas-tools", "release", "plotart-launch-manifest.json")
results = []


def guard(site, switches=SW, entrances=None):
    p = subprocess.run([sys.executable, os.path.join(ROOT, "atlas-tools", "prove-plotart-launch.py"), site, "--switches", switches, "--manifest", MAN]
                       + (["--entrances", entrances] if entrances else []),
                       capture_output=True, text=True, cwd=ROOT)
    return p.stdout + p.stderr


def copy_site(tmp, n):
    site = os.path.join(tmp, "s%d" % n)
    shutil.copytree(os.path.join(ROOT, "plotart"), os.path.join(site, "plotart"))
    for f in ("sitemap.xml", "image-provenance-records.json"):   # L11 reads the sitemap, L14 the provenance records
        shutil.copy(os.path.join(ROOT, f), os.path.join(site, f))
    return site


def edit(site, rel, old, new):
    p = os.path.join(site, "plotart", rel)
    s = open(p, encoding="utf-8").read()
    if old not in s:
        raise SystemExit("PROOF SETUP: %r not found in %s" % (old[:60], rel))
    open(p, "w", encoding="utf-8").write(s.replace(old, new, 1))


def check(name, ok, detail=""):
    results.append((name, ok, detail))


# the homepage availability count, as published (it moves with every content release: 114 → 115 on 28 Nov 2026)
_m = re.search(r">(\d+) original works by (\d+) artists, from €100 ", open(os.path.join(ROOT, "plotart", "index.html"), encoding="utf-8").read())
_AVAIL, _ARTISTS = int(_m.group(1)), int(_m.group(2))   # both move with content releases (18 → 19 artists on 29 Nov 2026)
FAULTS = [
    # Design standard (founder approval 29 Nov 2026): the homepage gallery panels, the standard header and footer, no tabs.
    ("F1 an image on the Being panel (in preparation)", "index.html", '<li class="pa-gxp" data-pa-gallery="being"><a href="being/" data-pa-track="home_gallery_being">', '<li class="pa-gxp" data-pa-gallery="being"><a href="being/" data-pa-track="home_gallery_being"><img src="assets/hero/founder-01-abstract.webp" alt="x">', "L21 the being panel shows an image but no authorised entrance artwork"),
    ("F2 'Opening 2027' on the Being panel", "index.html", '<h2>Being.</h2><p>Life, identity, emotion and existence.</p><small>In preparation</small>', '<h2>Being.</h2><p>Life, identity, emotion and existence.</p><small>Opening 2027</small>', "L21 the being panel must say In preparation"),
    ("F3 an Artists in Focus section on a holding page", "being/index.html", '<p class="pa-gh-status">In preparation</p>', '<p class="pa-gh-status">In preparation</p><h2>Artists in Focus</h2>', "L21 being/index.html must be a holding page"),
    ("F3b an open gallery page doctored outside its arrangement (an extra artist card)", "spaces/index.html", '<!-- pa-held: -->', '<!-- pa-held: --><li class="pa-fa-item" data-pa-curated="leah-hewson:auto"></li>', "L21 spaces/index.html is open: its gallery must be exactly what its arrangement renders"),
    ("F4 an artist's artwork on a holding page", "being/index.html", '<p class="pa-gh-status">In preparation</p>', '<p class="pa-gh-status">In preparation</p><img src="../artists/carolyn-walsh/img/coastal-series-8-1-600.webp" alt="x">', "L21 being/index.html must be a holding page"),
    ("F5 a holding page made indexable", "being/index.html", '<meta name="robots" content="noindex, follow">', '<meta name="robots" content="index, follow">', "L21 being/index.html must be noindex"),
    ("F6 panel artwork cropped", "assets/plotart.css", "max-width:100%; object-fit:contain;", "max-width:100%; object-fit:cover;", "L21 gallery panel artwork must keep its original proportions and be shown whole"),
    ("F7 gallery tabs brought back on Contemporary", "gallery/index.html", '<!-- pa-gallery-tabs:begin --><!-- pa-gallery-tabs:end -->', '<!-- pa-gallery-tabs:begin --><nav class="pa-gtabs"></nav><!-- pa-gallery-tabs:end -->', "L21 gallery/index.html carries gallery tabs"),
    ("F8 the Contemporary heading reverted", "gallery/index.html", 'id="vgH">Contemporary.</h1>', 'id="vgH">Contemporary Art.</h1>', "L21 gallery/index.html must open with the shared compact heading block"),
    ("F9 an extra sentence under the homepage heading", "index.html", "<p class=\"pa-gx-line\">Independently curated. Artist-led. Rooted in Ireland.</p>", "<p class=\"pa-gx-line\">Independently curated. Artist-led. Rooted in Ireland.</p><p>Original work by artists in Ireland, shown in three galleries.</p>", "L21 the homepage must open with the heading and the one line"),
    ("F10 'Real art. Real homes.' on the homepage", "index.html", "<h2>Host Art</h2>", "<h2>Real art. Real homes.</h2>", "L21 the homepage presents a programme in development as operational"),
    ("F11 the homepage promises free hosted art", "index.html", "A place for an artist’s work to be seen, discovered and sold", "Free art for your walls: a place for an artist’s work to be seen, discovered and sold", "L21 the homepage Art for Hire and Host Art band promises"),
    ("F12 the old pill navigation back on an artwork page", "artists/carolyn-walsh/coastal-series-8.html", '<nav class="pa-nav" aria-label="PlotArt">', '<nav class="pa-pills" aria-label="PlotArt"><a class="pa-pill" href="../../index.html">Discover PlotArt</a></nav><nav class="pa-nav" aria-label="PlotArt">', "L24 artists/carolyn-walsh/coastal-series-8.html carries pills"),
    ("F13 a holding page implying it is open", "being/index.html", '<p class="pa-gh-status">In preparation</p>', '<p class="pa-gh-status">Gallery open</p>', "L21 being/index.html must be a holding page"),
    ("F14 a header link changed on the homepage", "index.html", 'href="being/" data-pa-track="nav_gallery_being">Being</a>', 'href="being/" data-pa-track="nav_gallery_being">Beings</a>', "L11 index.html does not carry the standard PlotArt header"),
    ("F16 an artist link on the Being panel", "index.html", '<p>Life, identity, emotion and existence.</p>', '<a href="artists/carolyn-walsh/">x</a><p>Life, identity, emotion and existence.</p>', "L21 the being panel must say In preparation, link only to its holding page and never to an artist"),
    ("F17 the Contemporary search title reverted", "gallery/index.html", "<title>Contemporary Irish Art: Expressive &amp; Experimental | PlotArt</title>", "<title>Irish Artists &amp; Original Art | Artists’ Gallery | PlotArt</title>", "L11 the Contemporary Art gallery's search title"),
    ("F21 a former name (Landscape Art) back in a footer", "about.html", '<li><a href="spaces/">Spaces</a></li>', '<li><a href="spaces/">Landscape Art</a></li>', "L21 about.html still uses a former gallery name"),
    ("F22 a link to a former address (portraiture/)", "for-artists.html", 'href="being/" data-pa-track="nav_gallery_being">', 'href="portraiture/" data-pa-track="nav_gallery_being">', "L21 for-artists.html still uses a former gallery name"),
    ("F23 an introduction added below Spaces", "spaces/index.html", '<p class="pa-gt-tag">The spaces we inhabit, encounter and imagine.</p>\n  <p class="pa-gt-intro"><a href="../landscape-paintings-ireland/">', '<p class="pa-gt-tag">The spaces we inhabit, encounter and imagine.</p>\n  <p class="pa-gt-intro">Extra introduction.</p>\n  <p class="pa-gt-intro"><a href="../landscape-paintings-ireland/">', "L21 spaces/index.html must carry only its approved browse link"),
    ("F23b a gallery browse link pointed elsewhere", "being/index.html", '<a href="../figurative-art-ireland/">Browse figurative art →</a>', '<a href="../gallery/">Browse figurative art →</a>', "L21 being/index.html must carry only its approved browse link"),
    ("F24 a redirect made indexable", "portraiture/index.html", '<meta name="robots" content="noindex, follow">', '<meta name="robots" content="index, follow">', "L21 portraiture/index.html must be exactly the generated permanent redirect"),
    ("F25 a redirect chain (landscape/ → places-and-spaces/)", "landscape/index.html", 'location.replace("../spaces/"', 'location.replace("../places-and-spaces/"', "L21 landscape/index.html must be exactly the generated permanent redirect"),
    ("F27 a full stop in the navigation", "index.html", 'data-pa-track="nav_gallery_being">Being<', 'data-pa-track="nav_gallery_being">Being.<', "L21 the navigation must name the galleries Contemporary, Spaces and Being, without full stops"),
    ("F28 the editorial full stop dropped from a panel", "index.html", "<h2>Spaces.</h2>", "<h2>Spaces</h2>", "L21 the spaces panel must read 'Spaces.'"),
    ("F29 a Being tagline changed", "index.html", "<p>Life, identity, emotion and existence.</p>", "<p>Portraits and the human subject.</p>", "L21 the being panel must read 'Being.'"),
    ("F30 the Places & Spaces redirect pointed elsewhere", "places-and-spaces/index.html", 'location.replace("../spaces/"', 'location.replace("../gallery/"', "L21 places-and-spaces/index.html must be exactly the generated permanent redirect"),
    ("F31 the Spaces tagline altered on its page", "spaces/index.html", '<p class="pa-gt-tag">The spaces we inhabit, encounter and imagine.</p>', '<p class="pa-gt-tag">The places we live in.</p>', "L21 spaces/index.html must open with the shared compact heading block"),
    ("F33 the Being heading style overridden for one page", "being/index.html", '<div class="pa-gt"><h1 class="pa-gt-h"', '<div class="pa-gt-x"><h1 class="pa-gt-h"', "L21 being/index.html must open with the shared compact heading block"),
    ("F34 the former name Environment back in the footer", "about.html", '<li><a href="spaces/">Spaces</a></li>', '<li><a href="spaces/">Environment</a></li>', "L21 about.html still uses a former gallery name"),
    ("F35 a link to the former address environment/", "for-artists.html", 'href="spaces/" data-pa-track="nav_gallery_spaces">', 'href="environment/" data-pa-track="nav_gallery_spaces">', "L21 for-artists.html still uses a former gallery name"),
    ("F37 the environment/ redirect made indexable", "environment/index.html", '<meta name="robots" content="noindex, follow">', '<meta name="robots" content="index, follow">', "L21 environment/index.html must be exactly the generated permanent redirect"),
    ("F38 the gallery heading style removed", "assets/plotart-galleries.css", ".pa-gt .pa-gt-tag{", ".pa-gt-tag-old{", "L21 the gallery heading block (pa-gt) must be styled once"),
    ("F39 Mobile Gallery back in a page header", "about.html", '<nav class="pa-nav" aria-label="PlotArt">', '<nav class="pa-nav" aria-label="PlotArt"><a class="pa-nav-c" href="mobile-gallery/">Mobile Gallery</a>', "L11 about.html does not carry the standard PlotArt header"),
    ("F40 a page's footer changed", "join.html", '<h2>Buying art</h2>', '<h2>Shop</h2>', "L24 1 page(s) do not carry the standard header and footer: join.html"),
    ("F41 a selected-works section on the homepage", "index.html", "<!-- pa-home-services:begin", "<section><h2>Available now</h2></section>\n<!-- pa-home-services:begin", "L6 the homepage carries a selected or featured works section"),
    ("F42 Beyond the Gallery restored", "index.html", "<!-- pa-home-services:begin", "<!-- pa-beyond:begin --><!-- pa-beyond:end -->\n<!-- pa-home-services:begin", "L21 the homepage carries a section the design standard removed"),
    ("F43 the Host Art link pointed elsewhere", "index.html", '<a href="living-gallery.html" data-pa-track="home_host_art">', '<a href="mobile-gallery/" data-pa-track="home_host_art">', "L21 the homepage must carry the Art for Hire and Host Art band"),
    ("F44 the founder's painting on the Contemporary panel", "index.html", 'src="artists/leah-hewson/', 'src="assets/hero/founder-01-abstract.webp" data-x="artists/leah-hewson/', "L6 the homepage's only artwork must be the first work"),
    ("F45 the A Home for Art line removed", "index.html", 'href="../discovery-a-home-for-art.html" data-pa-track="cross_home_for_art">A Home for Art</a>, from PlotNua.', 'href="../discoveries.html">Discoveries</a>.', "L21 the homepage must keep its compact link to A Home for Art"),
    ("F46 an Artists A–Z list back under the gallery", "gallery/index.html", "<!-- pa-vg-collection:end -->", '<nav class="pa-vgc-az" aria-labelledby="vgAzH"></nav><!-- pa-vg-collection:end -->', "L11 the gallery carries an Artists A–Z list"),
    ("F47 a closing link band back on the gallery", "gallery/index.html", "</main>", '<section class="pa-vg2-close"><p>Art begins with discovery.</p></section></main>', "L24 gallery/index.html carries pills, a Galleries menu, gallery tabs or a closing navigation band"),
    ("F56 a published page brings back the former footer label", "about.html", 'living-gallery.html">Host Art</a></li>', 'living-gallery.html">Living Gallery</a></li>', "L21 about.html carries a former Living Gallery label"),
    ("F57 an artist page brings back the former opportunity pill", "artists/carolyn-walsh/index.html", 'artist_opportunity_link">Art Hosting</a>', 'artist_opportunity_link">Living Gallery</a>', "L21 artists/carolyn-walsh/index.html carries a former Living Gallery label"),
    ("F49 an availability figure inflated", "index.html", ">%d original works by %d artists, from €100 " % (_AVAIL, _ARTISTS), ">%d original works by %d artists, from €100 " % (_AVAIL + 36, _ARTISTS), "L22 the availability line must read"),
    ("F50 a lower starting price than the published data holds", "index.html", "by %d artists, from €100 " % _ARTISTS, "by %d artists, from €50 " % _ARTISTS, "L22 the availability line must read"),
    ("F51 the line claims the artists are Irish", "index.html", "by %d artists, from €100 " % _ARTISTS, "by %d Irish artists, from €100 " % _ARTISTS, "L22 the availability line claims more than the published data shows"),
    ("F52 the line claims online purchase", "index.html", "Browse available artworks<", "Buy online<", "L22 the availability line claims more than the published data shows"),
    ("F53 the line links somewhere else", "index.html", '<a href="artworks/" data-pa-track="home_browse_artworks">', '<a href="large-artworks/" data-pa-track="home_browse_artworks">', "L22 the availability line must link to the available-artworks page only"),
    ("F54 the line moved away from the galleries", "index.html", '  </ul>\n<!-- pa-guide-collection:begin -->', '  </ul>\n<p>x</p>\n<!-- pa-guide-collection:begin -->', "L22 the availability line must sit directly after the gallery panels"),
]


def main():
    tmp = tempfile.mkdtemp(prefix="pa-3g-")
    try:
        base = guard(copy_site(tmp, 0))
        check("G0 the guard passes on the untouched pages", "PLOTART LAUNCH · OK" in base, base.strip().splitlines()[0] if base.strip() else "")
        for i, (name, rel, old, new, want) in enumerate(FAULTS, 1):
            site = copy_site(tmp, i)
            edit(site, rel, old, new)
            out = guard(site)
            check(name + " → refused", "PLOTART LAUNCH · FAILED" in out and want in out, "" if want in out else out[:300])
        sw = json.load(open(SW, encoding="utf-8"))
        sw["being_gallery_state"] = "open"
        swp = os.path.join(tmp, "switches-open.json")
        json.dump(sw, open(swp, "w", encoding="utf-8"))
        out = guard(copy_site(tmp, 99), swp)
        # Phase E (founder decision 29 Nov 2026): Spaces may be opened, but only together with its built open page; a switch
        # flipped without rebuilding the pages is still refused
        check("F15 Being switched open without its open gallery page being built → refused", "L21 being/index.html is not exactly what build-plotart-galleries.py writes" in out, out[:300])
        sw = json.load(open(SW, encoding="utf-8")); sw["environment_gallery_state"] = "in_preparation"
        swp2 = os.path.join(tmp, "switches-legacy.json"); json.dump(sw, open(swp2, "w", encoding="utf-8"))
        out = guard(copy_site(tmp, 98), swp2)
        check("F26 a retired gallery switch (environment_gallery_state) reintroduced → refused", "L21 retired gallery switches must not come back" in out, out[:300])
        # entrance artwork (final Phase A refinement): only an artist's published artwork with per-use consent, shown whole
        import importlib.util
        spec = importlib.util.spec_from_file_location("gx", os.path.join(ROOT, "atlas-tools", "build-plotart-galleries.py"))
        GX = importlib.util.module_from_spec(spec); spec.loader.exec_module(GX)
        good = {"artist_slug": "carolyn-walsh", "image": "artists/carolyn-walsh/img/coastal-series-8-1-1200.webp", "width": 900, "height": 1200,
                "alt": "Coastal Series 8 by Carolyn Walsh", "credit": "Carolyn Walsh, Coastal Series 8", "consent_ref": "TEST-CONSENT-0001"}
        cases = [("F18 entrance artwork with a provenance record and per-use consent → accepted, shown whole", dict(good), True, ""),
                 ("F19 entrance artwork without a consent reference → refused", dict(good, consent_ref=""), False, "no consent_ref"),
                 ("F20 the artist's portrait photograph as entrance artwork → refused", dict(good, image="artists/carolyn-walsh/img/portrait-600.webp", width=398, height=600),
                  False, "L21 the being panel artwork must be an artist's published artwork")]
        for n, (name, art, ok, want) in enumerate(cases, 200):
            site = copy_site(tmp, n)
            ent = os.path.join(tmp, "entrances-%d.json" % n)
            d = json.load(open(GX.ENTRANCES, encoding="utf-8")); d["being"]["artwork"] = art
            json.dump(d, open(ent, "w", encoding="utf-8"))
            try:
                built = GX.home_region(GX.entrances(ent))
                home = os.path.join(site, "plotart", "index.html")
                doc = GX.replace_region(open(home, encoding="utf-8").read(), GX.HOME_BEGIN, GX.HOME_END, built, "index.html")
                open(home, "w", encoding="utf-8").write(doc)
            except ValueError as e:
                check(name, not ok and want in str(e), str(e)[:200]); continue
            out = guard(site, entrances=ent)
            l21 = [l for l in out.splitlines() if l.strip().startswith(("L21", "L6"))]
            if ok:   # the only complaint allowed is the manifest pin of the rebuilt homepage
                check(name, not l21 and 'src="artists/carolyn-walsh/img/coastal-series-8-1-1200.webp"' in built, "; ".join(l21)[:300])
            else:
                check(name, want in out, out[:300])
        for tool in ("plotart-standard-chrome.py", "build-plotart-galleries.py"):
            p = subprocess.run([sys.executable, os.path.join(ROOT, "atlas-tools", tool), ROOT, "--check"], capture_output=True, text=True)
            check("C %s --check has nothing left to do" % tool, p.returncode == 0, (p.stdout + p.stderr).strip()[:200])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    for name, ok, detail in results:
        print("  %s  %s%s" % ("PASS" if ok else "FAIL", name, ("  [" + detail + "]") if (detail and not ok) else ""))
    bad = sum(not ok for _, ok, _ in results)
    print("PLOTART THREE GALLERIES · %d checks, %d passed, %d failed" % (len(results), len(results) - bad, bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
