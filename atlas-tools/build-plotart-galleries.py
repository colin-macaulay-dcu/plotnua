#!/usr/bin/env python3
"""PlotArt · four galleries (Everyday added 15 Dec 2026). Builds:

  plotart/index.html               the region between the pa-galleries markers: the one heading "A new home for Irish art.",
                                   the curatorial statement and the four gallery entrances:
                                   Contemporary. · Spaces. · Being. · Everyday. (heading and tagline)
  plotart/gallery/index.html       the gallery tabs (pa-gallery-tabs markers) and the heading region (pa-gallery-hero
                                   markers): "Contemporary.", its tagline and its curatorial introduction. The collection,
                                   order and Featured Artists are untouched. The address gallery/ is unchanged.
  plotart/spaces/index.html        the holding page of a gallery in preparation (whole page, from the shared shell); once its
                                   launch switch is open (Phase E, founder decision 29 Nov 2026), the open gallery page: the
                                   heading block, then the two generated regions the publisher fills from the founder's Curate
                                   arrangement (opening row and the gallery), kept exactly as last published
  plotart/being/index.html         the same
  plotart/everyday/index.html      Everyday (founder brief 15 Dec 2026): ALWAYS the open gallery page (never a holding page);
                                   while it has no artist to show, its gallery region carries the growing-gallery note
                                   (plotart_featured.EMPTY_NOTES) with one link for artists to apply
  plotart/environment/index.html, plotart/landscape/index.html, plotart/places-and-spaces/index.html,
  plotart/portraiture/index.html   redirect pages for the former names (Environment, Landscape Art, Places & Spaces →
                                   Spaces; Portraiture → Being), each pointing straight at the final address (no chains)

Every gallery page opens with the same heading block (pa-gt): the heading with its full stop, the tagline, then the
curatorial introduction, at the same sizes and spacing on all three.

The full stop is an editorial treatment: it is written on the homepage entrances and the gallery headings only, never in
navigation, tabs, labels or other functional text (those come from plotart_shell.GALLERIES, without it).

  python3 atlas-tools/build-plotart-galleries.py ROOT            write
  python3 atlas-tools/build-plotart-galleries.py ROOT --check    exit 1 if any file differs from what would be written

Only images PlotArt already publishes are used: the founder's own credited painting on the Contemporary entrance, shown
whole (never cropped). A gallery in preparation shows a neutral "in preparation" panel instead of artwork, says it is in
preparation, and shows no artist, artwork or image (guard L21). Opening a gallery is Phase E: the shell refuses any state
other than in_preparation for Spaces and Being."""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plotart_seo as SEO  # noqa: E402
import plotart_shell as S  # noqa: E402
import plotart_search_content as C  # noqa: E402  (the homepage availability line, Sprint 1, 26 Nov 2026)
S.HIRE_NAV = SEO.switches().get("art_for_hire_page") is True   # as plotart-gallery-publish.py: the Art for Hire tab follows its switch

E = S.E
OPEN_FINE = "Artworks in PlotArt galleries are offered by their artists: PlotArt introduces buyers; the artist is the seller."
HOME_BEGIN, HOME_END = "<!-- pa-galleries:begin -->", "<!-- pa-galleries:end -->"
TABS_BEGIN, TABS_END = "<!-- pa-gallery-tabs:begin -->", "<!-- pa-gallery-tabs:end -->"
FOUNDER_IMG = ('<img src="assets/hero/founder-01-abstract.webp" width="1332" height="940" alt="Painting by Colin MacAulay: an abstract '
               'of bold yellow outlined shapes over deep violet loops and pink and blue lines on grey" decoding="async" fetchpriority="high">')
FOUNDER_CREDIT = "Original artwork by Colin MacAulay, founder of PlotArt."

# The final curatorial identity (agreed by the founder, 25 Nov 2026). "title" is the functional name (no full stop); headings
# add the full stop. "text" is the tagline (homepage entrance and gallery page); "intro" is the curatorial introduction on the
# gallery page. Photography belongs in whichever gallery suits the work's artistic
# intention and subject: there is no separate photography gallery.
GALLERY = {
    # Contemporary has no curatorial introduction (founder refinement 26 Nov 2026, Report 35): the heading and tagline only,
    # so the artwork begins closer to the tagline. Spaces and Being now do the same (founder refinement 1 Dec 2026).
    "contemporary": {"title": "Contemporary", "text": "Abstraction, expression and experimentation.",
                     "tagline": "Original Irish contemporary art, with a focus on abstraction, expression and experimentation.", "intro": None},
    "spaces": {"title": "Spaces", "text": "The spaces we inhabit, encounter and imagine.",
               "tagline": "Original Irish landscape and seascape art, from woodland and coast to abstract views of place.",
               "search_title": "Irish Landscape & Seascape Art | Spaces | PlotArt",
               "search_description": "Explore contemporary Irish landscape and seascape art, from woodland and rivers to coastal paintings and abstract landscapes.",
               "intro": None,
               "desc": "Spaces at PlotArt: original Irish art exploring the spaces we inhabit, encounter and imagine.",
               "artists": "PlotArt welcomes expressions of interest from artists whose work explores the world around us: natural landscapes and "
                          "coastlines, urban environments, architecture, interiors and imagined places, in any medium, photography included.",
               "icon": '<svg viewBox="0 0 160 100" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="1" y="1" width="158" height="98" rx="2"/><circle cx="128" cy="24" r="8"/><path d="M1 72 C26 60 42 62 58 68"/><path d="M58 99 V52 H84 V99"/><path d="M84 99 V36 L98 26 L112 36 V99"/><path d="M66 62 H76 M66 74 H76 M92 46 H104 M92 60 H104 M92 74 H104"/><path d="M112 74 C126 68 140 70 159 66"/></svg>'},
    # portraiture, figurative art and imaginative interpretations of being: deliberately not limited to conventional portraits,
    # and (founder direction) not promoting animal or wildlife art at this stage
    "being": {"title": "Being", "text": "Life, identity, emotion and existence.",
              "tagline": "Original Irish figurative art and portraiture exploring people, identity and emotion.",
              "search_title": "Irish Figurative Art & Portraiture | Being | PlotArt",
              "search_description": "Explore Irish figurative paintings, expressive portraits and mixed-media work about people, identity and emotion.",
              "intro": None,
              "desc": "Being at PlotArt, in preparation: original Irish art exploring life, identity, emotion and existence.",
              "artists": "PlotArt welcomes expressions of interest from artists whose work explores what it means to exist: portraiture, "
                         "figurative art, identity, relationships, emotion and interpretations of life, in any medium, photography included.",
              "icon": '<svg viewBox="0 0 100 124" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="1" y="1" width="98" height="122" rx="2"/><ellipse cx="50" cy="50" rx="17" ry="21"/><path d="M18 123 C20 96 34 84 50 84 S80 96 82 123"/></svg>'},
    # Everyday (founder brief 15 Dec 2026): animals, still life, familiar objects, boats and scenes of ordinary life. Always
    # open. Curatorial boundaries (founder): a landscape or coastal scene that merely contains a boat stays in Spaces; human
    # portraiture and identity-led figurative work stay in Being; non-representational or experimental work stays in
    # Contemporary. Placement is the founder's decision in PlotArt Studio, never inferred from titles or keywords.
    "everyday": {"title": "Everyday", "text": "Animals, objects and the character of ordinary life.",
                 "tagline": "Original Irish art celebrating animals, objects and the character of ordinary life.",
                 "search_title": "Everyday | Animal, Still Life & Boat Art | PlotArt",
                 "search_description": "Original Irish art of animals, still life, flowers, domestic objects, boats and recognisable scenes of daily life, at PlotArt.",
                 "intro": "Everyday is PlotArt’s gallery for original art of animals and wildlife, still life and flowers, domestic objects, "
                          "boats and working harbours, and recognisable scenes of daily life.",
                 "desc": "Everyday at PlotArt: original Irish art celebrating animals, objects and the character of ordinary life.",
                 "artists": "PlotArt is inviting artists whose work explores animals, still life, boats and familiar subjects.",
                 "always_open": True},
}
# The one compact navigation link approved beneath each gallery tagline. These are links, not curatorial introductions;
# the launch guard independently pins the exact destinations and labels so content publishing cannot add arbitrary copy.
COLLECTION_LINKS = {
    "contemporary": ("../abstract-contemporary-art-ireland.html", "Browse abstract art"),
    "spaces": ("../landscape-paintings-ireland/", "Browse landscape paintings"),
    "being": ("../figurative-art-ireland/", "Browse figurative art"),
    "everyday": None,   # no collection page of its own yet: its introduction carries the buyer-facing description
}
# Founder decision (26 Nov 2026, SEO release): the gallery headings keep the 25 Nov curatorial identity ("Contemporary.");
# the search keyword is carried by the page title and description instead.
PAGE_HEADING = {}
HREF = {k: h for k, h, _l, _t in S.GALLERIES}
ENTRANCES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "release", "plotart-gallery-entrances.json")
ART_KEYS = {"artist_slug", "image", "width", "height", "alt", "credit", "consent_ref"}


def entrances(path=None):
    """The founder's entrance artwork for the galleries in preparation (null = the neutral panel). Shape-checked here;
    the guard (L21) also checks the image's provenance record and the consent reference."""
    import json
    d = json.load(open(path or ENTRANCES, encoding="utf-8"))
    out = {}
    for key in ("spaces", "being"):
        art = (d.get(key) or {}).get("artwork")
        if art is not None:
            if set(art) != ART_KEYS or not re.fullmatch(r"artists/%s/img/[a-z0-9-]+-\d{2,5}\.webp" % re.escape(str(art["artist_slug"])), str(art["image"])):
                raise ValueError("plotart-gallery-entrances.json: %s artwork must have exactly %s and an image in that artist's img/ folder" % (key, sorted(ART_KEYS)))
            if not str(art.get("consent_ref") or "").strip():
                raise ValueError("plotart-gallery-entrances.json: %s artwork has no consent_ref (per-use consent, licence §3.2)" % key)
        out[key] = art
    return out


def prep_panel(key, where):
    g = GALLERY[key]
    return ('<div class="pa-gx-prep" data-pa-placeholder="%s" role="img" aria-label="%s is in preparation. No artwork is shown yet.">%s'
            '<p>Artwork will be shown here once this gallery’s artists have been selected.</p></div>') % (key, E(g["title"]), g["icon"])


def title_block(key, hid):
    """The heading block every gallery page opens with: heading (with the editorial full stop), tagline, and the
    introduction where the gallery has one, followed by its approved collection link."""
    g = GALLERY[key]
    intro = '\n  <p class="pa-gt-intro">%s</p>' % E(g["intro"]) if g["intro"] else ""
    link = COLLECTION_LINKS[key]
    browse = '\n  <p class="pa-gt-intro"><a href="%s">%s →</a></p>' % (E(link[0]), E(link[1])) if link else ""
    return ('<div class="pa-gt"><h1 class="pa-gt-h" id="%s">%s.</h1>\n  <p class="pa-gt-tag">%s</p>%s%s</div>'
            % (hid, E(PAGE_HEADING.get(key, g["title"])), E(g.get("tagline", g["text"])), intro, browse))


# The design standard (founder approval 29 Nov 2026): the homepage is the entrance to PlotArt, not another gallery. Each
# gallery panel shows the FIRST work of that gallery's own Studio-curated opening (its page's pa-op row), read from the
# published gallery page, so there is no separate homepage curation: when the founder changes the opening in Studio, the
# publication rebuilds this region (plotart-gallery-publish.py) and the homepage follows. A gallery with no opening yet
# (Spaces and Being, in preparation) is a quiet text panel: no placeholder artwork, no date, nothing saying it is open.
# Once every gallery has an opening, the three panels are equal (is-equal). While exactly two are open, a separate
# has-two-open layout keeps both Studio-selected works balanced and the remaining preparation panel compact.
_OPENING = re.compile(r'<li class="pa-op-item" data-pa-opening="[^"]*"[^>]*><figure class="pa-op-fig"><a class="pa-op-art" href="([^"]+)"[^>]*>'
                      r'<img src="([^"]+)"[^>]*?width="(\d+)" height="(\d+)" alt="([^"]*)"[^>]*></a><figcaption[^>]*>.*?<i>(.*?)</i>.*?'
                      r'<h[23] class="pa-fa-name">(.*?)</h[23]>', re.S)


def opening_work(root, key):
    """(img src, width, height, alt, title, artist) of the first work of a gallery's Studio-curated opening, paths relative to
    plotart/; None when the gallery page has no opening (or does not exist)."""
    p = os.path.join(root, "plotart", HREF[key], "index.html")
    if not os.path.exists(p):
        return None
    m = _OPENING.search(open(p, encoding="utf-8").read())
    if not m:
        return None
    fix = lambda u: os.path.normpath(os.path.join(HREF[key], u)).replace(os.sep, "/")
    return fix(m.group(2)), int(m.group(3)), int(m.group(4)), m.group(5), m.group(6), m.group(7)


def tile(key, arts, work=None):
    """One gallery panel. work: opening_work() for an open gallery (Contemporary today)."""
    g, state = GALLERY[key], S.gallery_state(key)
    if state == "open" and work:
        img, w, h, alt, title, artist = work
        art = ('<span class="pa-gxp-art"><img src="%s" width="%d" height="%d" alt="%s" decoding="async" fetchpriority="high"></span>'
               % (E(img), w, h, alt))
        cap = '<small>%s, %s</small>' % (title, artist)
        return ('    <li class="pa-gxp pa-gxp--art" data-pa-gallery="%s"><a href="%s" data-pa-track="home_gallery_%s">%s<span class="pa-gxp-t">'
                '<h2>%s.</h2><p>%s</p>%s</span></a></li>\n') % (key, HREF[key], key, art, E(g["title"]), E(g["text"]), cap)
    a = arts.get(key) if state != "open" else None
    art = ""
    if a:                 # authorised entrance artwork supplied by the founder (L21 checks provenance and consent)
        art = ('<span class="pa-gxp-art" data-pa-entrance-art="%s"><img src="%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async"></span>'
               % (key, E(a["image"]), int(a["width"]), int(a["height"]), E(a["alt"])))
    # Everyday (always open) before its first opening work: an honest line, never "In preparation" (founder brief 15 Dec 2026)
    status = "In preparation" if state == "in_preparation" else "Now inviting artists" if g.get("always_open") else ""
    return ('    <li class="pa-gxp%s" data-pa-gallery="%s"><a href="%s" data-pa-track="home_gallery_%s">%s<span class="pa-gxp-t">'
            '<h2>%s.</h2><p>%s</p>%s</span></a></li>\n') % (" pa-gxp--art" if a else "", key, HREF[key], key, art, E(g["title"]), E(g["text"]),
                                                          '<small>%s</small>' % status if status else "")


# The curatorial statement (founder wording, 28 Nov 2026; not to be altered). It follows the homepage identity heading.
# The four gallery entrances follow it; Why Buy is displayed only in gallery pop-ups.
STATEMENT_LINE = "Independently curated. Artist-led. Rooted in Ireland."
STATEMENT_TEXT = ("PlotArt celebrates originality, artistic integrity and the individual creative voice. Through considered curation, "
                  "we bring together distinctive artistic practices from established and emerging artists, creating meaningful "
                  "connections between art, people and spaces.")


def statement():
    # Design standard (29 Nov 2026): the homepage keeps only the heading and this one line; STATEMENT_TEXT is no longer shown.
    return '  <p class="pa-gx-line">%s</p>' % E(STATEMENT_LINE)


# Homepage feature cards (founder briefs 18 Dec 2026): two compact landscape cards directly under the heading and its line,
# before "Explore our galleries", each card one link. Art for Hire shows a work from the hire catalogue uncropped, as every
# artwork on PlotArt (David King, Configuration Series - Red-Blue); Art Services shows Hang-It's approved, credited listing
# photograph (wider PlotArt use confirmed by the founder, 18 Dec 2026, recorded in Atlas). Each card follows its page's
# launch switch. They replace the former Art for Hire band after the galleries.
HOME_FEATURES = (
    ("art_for_hire_page", "art-for-hire/", "home_feature_art_for_hire", "Art for Hire", "Original art. For your space.",
     "Explore Art for Hire",
     '<span class="pa-hf-art"><img src="artists/david-king/img/configuration-series-red-blue-1-1200.webp" '
     'srcset="artists/david-king/img/configuration-series-red-blue-1-600.webp 600w, artists/david-king/img/configuration-series-red-blue-1-1200.webp 1200w" '
     'sizes="(max-width:720px) 34vw, 22vw" width="1200" height="900" alt="Configuration Series, Red-Blue, a geometric abstract painting by David King" '
     'loading="lazy" decoding="async"></span>', "Configuration Series, Red-Blue, David King"),
    ("services_page", "services.html", "home_feature_art_services", "Art Services", "From the artist’s studio to your wall.",
     "Explore Art Services",
     '<span class="pa-hf-photo"><picture><source type="image/webp" srcset="assets/services/hang-it-hung-wall-800.webp 800w, assets/services/hang-it-hung-wall-1600.webp 1600w" '
     'sizes="(max-width:720px) 34vw, 50vw"><img src="assets/services/hang-it-hung-wall-1600.jpg" width="1600" height="900" '
     'alt="A row of framed photographs hung level along a living-room wall" data-kind="Photograph" loading="lazy" decoding="async"></picture></span>',
     "Photo: Hang-It"),
)


def home_features():
    sw = SEO.switches()
    cards = ['  <li class="pa-hf pa-hf--%s"><a href="%s" data-pa-track="%s">%s<span class="pa-hf-t"><h2>%s</h2><p>%s</p>'
             '<span class="pa-hf-cta">%s <span aria-hidden="true">→</span></span></span><small class="pa-hf-credit">%s</small></a></li>\n'
             % (href.split("/")[0].split(".")[0], href, track, media, h, line, cta, E(credit))
             for switch, href, track, h, line, cta, media, credit in HOME_FEATURES if sw.get(switch) is True]
    return ('<div class="pa-wrap pa-hf-wrap"><ul class="pa-hf-list n-%d" aria-label="More from PlotArt">\n%s</ul></div>\n' % (len(cards), "".join(cards))) if cards else ""


def home_region(arts=None, avail=None, root=None):
    """avail: the homepage availability line's generated region (Commercial Conversion Sprint 1, founder approval 26 Nov
    2026): the discreet "Browse available artworks" link with its figures, directly after the gallery panels (design
    standard, 29 Nov 2026). This builder never writes its CONTENT: it keeps the region exactly as the publishing pipeline
    last refreshed it (plotart_search_content, checked by L3 and recomputed by L22)."""
    arts = entrances() if arts is None else arts
    avail = (C.BEGIN + "\n" + C.END) if avail is None else avail
    root = root or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    works = {k: (opening_work(root, k) if S.gallery_state(k) == "open" else None) for k, *_ in S.GALLERIES}
    open_count, n = sum(bool(work) for work in works.values()), len(works)
    # Panels with an opening work share one row; the others (a gallery in preparation, or Everyday before its first artist)
    # are compact text panels beneath. Four galleries (Everyday, 15 Dec 2026): all four with a work make a 2 x 2 grid.
    panel_class = (" is-equal" if open_count == n else " has-two-open" if open_count == 2 else " has-three-open" if open_count == 3 else "") + (" n-%d" % n if n > 3 else "")
    return (HOME_BEGIN + '\n<section class="pa-gx pa-gx--std" aria-labelledby="homeH">\n'
            '<div class="pa-wrap pa-gx-intro">\n'
            '  <h1 class="pa-gx-h1" id="homeH">A new home for Irish art.</h1>\n' + statement() + '\n'
            '</div>\n' + home_features() +
            '<div class="pa-wrap pa-gx-explore" aria-labelledby="exploreGalleriesH">\n'
            '  <h2 class="pa-gx-explore-title" id="exploreGalleriesH">Explore our galleries.</h2>\n'
            '  <p class="pa-gx-explore-copy">Choose a gallery below, or use the gallery links at the top of the page.</p>\n'
            '  <p class="pa-gx-browse"><a class="pa-textlink" href="artworks/" data-pa-track="home_browse_all_artworks">Browse all artworks <span aria-hidden="true">→</span></a></p>\n'
            '  <ul class="pa-gx-panels%s" aria-label="PlotArt galleries">\n' % panel_class +
            "".join(tile(k, arts, works[k]) for k, *_ in S.GALLERIES) + '  </ul>\n' + avail + '\n</div></section>\n' + HOME_END)


def tabs_region(current):
    # Design standard (29 Nov 2026): no gallery tabs; the header names the three galleries. The empty region stays so a
    # later build can never put a second gallery navigation back unnoticed (guard L24).
    return TABS_BEGIN + TABS_END


def open_page(key, root):
    """An open Spaces or Being page (Phase E, founder decision 29 Nov 2026): the same heading block, then the opening row
    region and the gallery region, exactly as on the Contemporary page. This builder never writes their CONTENT: it keeps
    both regions as the publisher (plotart-gallery-publish.py) last wrote them from the founder's arrangement in Studio."""
    import plotart_featured as FEAT
    import plotart_gallery_pages as GP
    g = GALLERY[key]
    path = HREF[key] + "index.html"
    feat, vg = FEAT.FEAT_BEGIN + FEAT.FEAT_END, GP.VG_BEGIN + "\n  <!-- pa-held: -->\n  " + GP.VG_END
    if g.get("always_open"):
        # Everyday's first page: verified empty (no members yet), with its growing-gallery note. The publisher fills it from
        # the founder's arrangement and verified members in PlotArt Studio from then on, exactly as Spaces and Being.
        # The published artists are recorded as verified non-members, exactly as the publisher records them, so an empty
        # Everyday page is already what every publication writes (no change, and no task, until its first member).
        pub = sorted(p["artist"]["slug"] for p in SEO.public_packages(root) if p.get("publication", {}).get("state") == "approved")
        vg = FEAT.collection({"opening": [], "rest": [], "held": [], "members": [], "outside": pub}, [], empty=key)
    fp = os.path.join(root, "plotart", path)
    if os.path.exists(fp):
        cur = open(fp, encoding="utf-8").read()
        if FEAT.REGION.search(cur) and GP.vg_region(cur):
            feat = FEAT.region(cur)
            a, b = GP.vg_region(cur)
            vg = cur[a:b]
    body = (tabs_region(key) + '\n\n<section class="pa-vg2-hero"><div class="pa-wrap pa-vg2-hero-row">\n  %s\n'
            '  <p class="pa-vg2-act pa-vg2-browse"><a class="pa-textlink" href="../artworks/" data-pa-track="%s_browse_artworks">All artworks</a></p>\n'
            '</div></section>\n\n%s\n\n<section class="pa-vg2-collection pa-vgc" aria-label="The gallery"><div class="pa-wrap">\n  %s\n</div></section>\n'
            ) % (title_block(key, "ghH"), key, feat, vg)
    _p, doc = S.artist_page(path, g["search_title"], g["search_description"], body, current=key, fine=OPEN_FINE,
                            styles=("../assets/plotart-galleries.css", "../assets/plotart-featured.css", "../assets/plotart-county.css"))
    doc = doc.replace('</body>', '<script src="../assets/plotart-county.js" defer></script>\n</body>')
    return path, doc


def holding_page(key):
    g = GALLERY[key]
    path = HREF[key] + "index.html"
    # For artists: the same in every application state (L18 keeps recruitment links to the Join page while it is open only),
    # so this section points to the For artists page, which always exists.
    # Design standard (29 Nov 2026): heading block, "In preparation", one discreet link and one compact line for artists. No
    # placeholder artwork, no second navigation, no buttons.
    body = (tabs_region(key) + '\n\n<section class="pa-gh pa-gh--std" aria-labelledby="ghH"><div class="pa-wrap">\n'
            '  %s\n'
            '  <p class="pa-gh-status">In preparation</p>\n'
            '  <p class="pa-gh-next"><a class="pa-textlink" href="../gallery/" data-pa-track="%s_to_contemporary">Visit Contemporary</a></p>\n'
            '</div></section>\n'
            '<section class="pa-gh-artists pa-gh-artists--std" aria-label="For artists"><div class="pa-wrap">\n'
            '  <p>%s <a class="pa-textlink" href="../for-artists.html" data-pa-track="%s_for_artists">How PlotArt works with artists</a></p>\n'
            '</div></section>\n') % (title_block(key, "ghH"), key, E(g["artists"]), key)
    title = "%s | In Preparation | PlotArt" % g["title"]          # plain text: the shell escapes the title and description
    desc = g.get("desc") or "%s at PlotArt: a gallery of original Irish art, in preparation. %s" % (g["title"], g["text"])
    fine = OPEN_FINE + " %s is in preparation: no artists or artworks are shown in it yet." % E(g["title"])
    _p, doc = S.artist_page(path, title, desc, body, current=key, fine=fine, styles=("../assets/plotart-galleries.css",))
    return path, doc


# Former addresses: Environment (environment/, live 24-25 Nov 2026), Landscape Art (landscape/), Places & Spaces
# (places-and-spaces/, a development name that never reached the live site) and Portraiture (portraiture/). Each points
# straight at its final address, so there is never a chain. GitHub Pages cannot send a server 301, so each page is the site's
# established permanent redirect (see discovery-open-your-home-to-art.html): canonical to the new address, noindex, an
# immediate script redirect that keeps any query string and fragment, and a meta refresh for browsers without script.
LEGACY = {"environment/index.html": ("spaces", "Environment"), "landscape/index.html": ("spaces", "Landscape Art"),
          "places-and-spaces/index.html": ("spaces", "Places &amp; Spaces"), "portraiture/index.html": ("being", "Portraiture")}


def legacy_redirect(rel):
    key, old = LEGACY[rel]
    to, title = HREF[key], GALLERY[key]["title"]
    return ('<!DOCTYPE html>\n<html lang="en-IE">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<title>%s | PlotArt</title>\n<meta name="robots" content="noindex, follow">\n<link rel="canonical" href="https://plotnua.ie/plotart/%s">\n'
            '<!-- PERMANENT REDIRECT. The %s gallery is now %s (final curatorial identity, agreed by the founder 25 Nov 2026); this is a\n'
            '     former address. Generated by atlas-tools/build-plotart-galleries.py. Not in the sitemap. -->\n'
            '<script>location.replace("../%s" + location.search + location.hash);</script>\n'
            '<noscript><meta http-equiv="refresh" content="0; url=../%s"></noscript>\n'
            '<style>body{font-family:system-ui,sans-serif;background:#27282A;color:#EDEBE7;margin:0;padding:12vh 7vw;line-height:1.6}a{color:#C9D88A}</style>\n'
            '</head>\n<body>\n<p>This gallery is now <a href="../%s">%s</a>.</p>\n</body>\n</html>\n') % (title, to, old, title, to, to, to, title)


# The Contemporary gallery's heading region (gallery/index.html): the same heading block as Spaces and Being.
HERO_BEGIN, HERO_END = "<!-- pa-gallery-hero:begin -->", "<!-- pa-gallery-hero:end -->"


def hero_region():
    return HERO_BEGIN + '\n  ' + title_block("contemporary", "vgH") + '\n' + HERO_END


def replace_region(text, begin, end, new, name):
    if text.count(begin) != 1 or text.count(end) != 1 or text.index(begin) > text.index(end):
        raise ValueError("%s: expected exactly one %s … %s region" % (name, begin, end))
    a, b = text.index(begin), text.index(end) + len(end)
    return text[:a] + new + text[b:]


def plan(root, entrances_path=None):
    pa = os.path.join(root, "plotart")
    out = {}
    home = open(os.path.join(pa, "index.html"), encoding="utf-8").read()
    kept = C.REGION.findall(home)
    if len(kept) > 1:
        raise ValueError("index.html: more than one availability region")
    avail = kept[0] if kept else C.BEGIN + "\n" + C.content("index.html", SEO.public_packages(root)) + "\n" + C.END
    # Why Buy is gallery-only (founder decision 17 Dec 2026). Do not regenerate the former homepage campaign.
    out["index.html"] = replace_region(home, HOME_BEGIN, HOME_END,
                                      home_region(entrances(entrances_path), avail, root), "index.html")
    vg = open(os.path.join(pa, "gallery", "index.html"), encoding="utf-8").read()
    vg = replace_region(vg, TABS_BEGIN, TABS_END, tabs_region("contemporary"), "gallery/index.html")
    out["gallery/index.html"] = replace_region(vg, HERO_BEGIN, HERO_END, hero_region(), "gallery/index.html")
    for key in ("spaces", "being", "everyday"):
        path, doc = open_page(key, root) if S.gallery_state(key) == "open" else holding_page(key)
        out[path] = doc
    for rel in LEGACY:
        out[rel] = legacy_redirect(rel)
    return out


def main(root, check=False):
    pa = os.path.join(root, "plotart")
    try:
        files = plan(root)
    except ValueError as e:
        print("REFUSED (nothing written): %s" % e)
        return 2
    stale = []
    for rel, doc in files.items():
        p = os.path.join(pa, rel)
        cur = open(p, encoding="utf-8").read() if os.path.exists(p) else None
        if cur != doc:
            stale.append(rel)
            if not check:
                os.makedirs(os.path.dirname(p), exist_ok=True)
                open(p, "w", encoding="utf-8").write(doc)
    print("PLOTART GALLERIES · %d files, %d %s" % (len(files), len(stale), "stale" if check else "written") + (": " + ", ".join(stale) if stale else ""))
    return 1 if (check and stale) else 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1], "--check" in sys.argv))
