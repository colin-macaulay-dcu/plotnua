"""PlotArt Contemporary gallery page · one manually curated gallery (founder approval 26 Nov 2026, migration 0029).

The page (plotart/gallery/index.html) shows ONE arrangement, chosen by the founder in PlotArt Studio (Galleries -> Curate):
  - places 1-3: the prominent opening row (larger artwork presentation), in the generated region FEAT_BEGIN..FEAT_END;
  - places 4 onwards: "Explore the Gallery", in the generated collection region (plotart_gallery_pages.VG_BEGIN..VG_END),
    followed by the Artists A-Z list.
Every artist appears ONCE. Artists in Focus is no longer a separate section (its historical selection is kept in the
Studio, never shown). Each artist is introduced by the same editorial card (the former Artists in Focus card): the
representative artwork, its title and year, the photographic credit where the artist gave one, the artist's name, their
practice and their public location line where they authorised one (plotart_gallery_pages.meta_line), a concise
process-led introduction drawn from their published statement or biography, the selected work's public price or
display status, and "View Gallery". The descriptions use the same one-sentence editorial form so every artist receives
equal space; full statements and biographies remain in the artist's own gallery.

What can be shown comes ONLY from the published galleries (plotart/artists/*/gallery.json):
  - opening row: the founder's chosen work must be shown AND available in the approved, published gallery, with a main
    photograph; otherwise the place is LEFT EMPTY (no substitution; the Studio names the vacancy to the founder);
    (1 Dec 2026) places 4+ only: for an artist with NO available work, a display-only work (sold or not for sale) may be
    chosen, and the first one is used automatically. Cards show the honest display status instead of a price.
    (1 Dec 2026, 22:37) DELIBERATE founder curation: an item marked "display": true names a display-only work the founder
    chose on purpose; it is shown in any place, the opening row included, while it stays published for display. The page
    records these choices in a pa-display list. Automatic selection is unchanged (available work first).
  - places 4+: the founder's chosen work when it is eligible in the same way, otherwise the artist's first eligible work
    (their own order); with no eligible work the card shows the artist without an artwork image (never a broken one);
  - a published artist the arrangement does not name is added at the end, in the order galleries were first approved
    (never into the opening row, never displacing anyone); an artist whose opening place is empty is not added below.
Images are the artist's own published derivatives, never cropped (CSS: contain, natural proportions), with their alt text.

The arrangement the publishing pipeline receives (gallery addresses and artwork ids only) is
  {"opening": [{"artist", "work", "display"?}...<=3], "rest": [{"artist", "work" or null, "display"?}...], "held": [gallery address...]}
and the page records it (data-pa-opening / data-pa-curated, and a held list), so it can be read back and re-rendered
exactly (arrangement_in), which is how the guards prove the page is what the published galleries render.
"""
import html
import os
import re

import plotart_gallery_pages as P

FEAT_BEGIN, FEAT_END = "<!-- pa-featured-artists:begin -->", "<!-- pa-featured-artists:end -->"   # the opening row's region
REGION = re.compile(re.escape(FEAT_BEGIN) + r".*?" + re.escape(FEAT_END), re.S)
OPEN_ITEM = re.compile(r'data-pa-opening="([a-z0-9-]+):([a-z0-9]+)"')
CUR_ITEM = re.compile(r'data-pa-curated="([a-z0-9-]+):([a-z0-9]+|auto)"')
HELD = re.compile(r"<!-- pa-held:([a-z0-9,-]*) -->")
# Gallery membership is authoritative (founder approval 29 Nov 2026): the page shows ONLY the gallery's live members in PlotArt
# Studio, as last verified by the publisher (GET /api/pipeline/galleries), recorded on the page. There is no catch-all: a
# published artist who is not a recorded member is never shown, never appended, never in the opening row. A page without the
# record is the earlier, unverified page; the publisher never writes one, and refuses to publish an artist whose membership it
# cannot verify (see plotart-gallery-publish.py).
MEMBERS = re.compile(r"<!-- pa-members:([a-z0-9,-]*) -->")
OUTSIDE = re.compile(r"<!-- pa-outside:([a-z0-9,-]*) -->")
# the founder's DELIBERATE display-only choices (1 Dec 2026, 22:37): "address:work" pairs, written only when there are any
CHOSEN_DISPLAY = re.compile(r"<!-- pa-display:([a-z0-9,:-]*) -->")     # published artists verified as NOT members at the same time
# A gallery that is always open and may have no artists yet (Everyday, founder brief 15 Dec 2026) carries
# <!-- pa-empty:KEY --> in its collection region. While the gallery has no artist to show, the region renders that gallery's
# growing-gallery note (EMPTY_NOTES) in place of the cards; the first published member replaces it on the next publication,
# and leaving the region empty again brings it back. Never placeholder artwork, never invented artists, never "in preparation".
EMPTY = re.compile(r"<!-- pa-empty:([a-z]+) -->")
EMPTY_NOTES = {
    "everyday": ("Everyday is growing.",
                 "PlotArt is currently inviting artists whose work explores animals, still life, boats and familiar subjects."),
}
PAGE = "gallery/index.html"           # under plotart/
BASE = "../"                         # from plotart/gallery/ to plotart/
OPEN_MAX = 3
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+){0,6}$")
WORK_ID = re.compile(r"^w[0-9a-z]{4,30}$")
E = lambda s: html.escape(str(s), quote=True)
_SENT = re.compile(r"(?<=[.!?])\s+(?=[A-ZÀ-ɏ\"'‘“(])")
# The opening row before the founder's first Curate publication (21 Nov 2026), kept only for the old proofs' fixtures.
OPENING = [("carmel-marrinan", "wg1by72jg3b"), ("daniel-chester", "wfhtcyurvgf"), ("clare-o-connor", "w226r60hfsh")]

# Contemporary gallery process lines (founder brief, 8 Dec 2026). Each is grounded in the artist's published statement
# or biography; the four lines used in the PlotArt Dublin film are kept in that film's concise editorial style.
PROCESS_INTRO = {
    "anna-marie-savage": "Brings environmental research, fieldwork and microscopy into abstract paintings that make unseen ecological systems visible.",
    "anna-matykiewicz": "Uses spontaneous acrylic and ink marks to transform faces and figures into layered studies of presence and identity.",
    "carmel-marrinan": "Uses bold brushstrokes and expressive colour to transform observed places into joyful, symbolic landscapes.",
    "carolyn-walsh": "Combines painting, photography, printmaking and collage to explore places, memory and belonging.",
    "ciara-tuite": "Combines bright tones, gestural brushwork and poetic text to explore body memory, ritual and motherhood.",
    "clare-o-connor": "Creates tactile abstract labyrinths through colour, flow and movement, exploring energy, consciousness and the subconscious mind.",
    "daire-lynch": "Paints the human form and Atlantic landscapes to bring emotion, memory and the nuances of lived experience forward.",
    "daniel-chester": "Paints Irish landscapes through a Romantic lens, using atmosphere and light to heighten their emotional presence.",
    "david-king": "Uses painting and sculpture to investigate identity, memory, power and the individual’s place within wider structures.",
    "derval-freeman": "Lets colour and intuition lead abstract paintings where memory, landscape and emotion meet.",
    "fintan-whelan": "Layers pigments and unconventional materials with precision to evoke the forces of nature.",
    "helen-o-connell": "Uses colour, shape and symbolism to explore contradictions, small joys and the complexity of being human.",
    "jonathan-dickson": "Intensifies his visceral response to compelling places and objects through sustained, perceptive acts of painting.",
    "karen-ebbs": "Works intuitively with colour and abstraction to explore perception, consciousness and the nature of reality.",
    "kevin-sharkey": "Paints bold colour-driven abstractions and figurative works, using energetic gesture and contrast for immediate visual impact.",
    "leah-hewson": "Paints in a flow state to explore the unconscious through evolving abstract forms, colour and movement.",
    "leah-ward": "Builds intuitive abstract paintings through colour, movement and texture, guided by mountains, coastline and emotion.",
    "lena-fawaz": "Layers bold colours, shapes and scratches in a playful flow state, using painting for reflection and healing.",
    "liv-webster": "Moves between portraiture and abstraction, using colour and gesture to explore identity, emotion and memory.",
    "louise-shearer": "Moves between abstraction and representation to explore nature, human experience and the unseen forces connecting them.",
    "mark-kavanagh-rasher": "Uses psychologically charged oil painting and raw immediacy to explore relationships and the human experience.",
    "martina-furlong": "Layers and works back into paint, mixing landscape, memory and intuition to create tactile, colour-rich surfaces.",
    "naomi-taitz-duffy": "Uses acrylic, ink and raw pigment to turn fragmented forms into bold, textured geometric puzzles.",
    "nessa-mccormack": "Uses vibrant colour, rhythm and movement to celebrate the energy connecting nature and human experience.",
    "nick-munier": "Draws on music, fashion and everyday life to experiment with shape, texture and contrast.",
    "olivia-jones": "Uses hard-edge geometry and linear perspective to construct passages, thresholds and otherworldly spaces.",
    "paul-kerr": "Begins with mystery, building intricate, flowing colour into imaginative and otherworldly paintings.",
    "pigsy": "Layers bold marks, imagery and fragmented language to explore the psyche, memory and identity.",
    "ronan-bowes": "Constructs, deconstructs and reassembles paint, textiles and found materials to process memory, trauma and the lived environment.",
    "sarah-fitzgibbon": "Layers translucent halftone colour and geometric forms in hand-pulled screenprints that shift, vibrate and fold.",
    "siobhan-heraty": "Builds light-filled landscapes in intuitive acrylic and mixed-media layers shaped by sea, mountains and shifting skies.",
    "sophia-vigne-welsh": "Builds colour-driven abstractions on unprimed canvas, exploring how landscape, sensation and memory remain within us.",
    "steve-healy": "Paints ordinary moments, landscape and island history to hold the character and atmosphere of Inis Mór.",
    "thomas-scerri": "Layers and subtracts paint and sculptural material to examine tension between human intervention and the natural world.",
}


def intro(bio, words=(30, 45)):
    """The start of the artist's published biography, verbatim: whole sentences up to the word limit (at least the first
    sentence; later ones are added while the total stays within it, and the excerpt always ends at a complete sentence).
    Only a first sentence longer than the limit is shortened, at a comma or word, with an ellipsis. A leading one-to-three-word heading line without a full
    stop (e.g. "Statement") is skipped. Whitespace is normalised only. No biography: no introduction (never invented)."""
    lo, hi = words
    if not isinstance(bio, str) or not bio.strip():
        return ""
    paras = [re.sub(r"\s+", " ", p).strip() for p in re.split(r"\n\s*\n", bio.strip()) if p.strip()]
    while len(paras) > 1 and len(paras[0].split()) <= 3 and not re.search(r"[.!?]$", paras[0]):
        paras.pop(0)
    sents = [s for p in paras for s in _SENT.split(p)]   # later paragraphs only while the introduction is still short
    out, n = [], 0
    for s in sents:
        k = len(s.split())
        if out and n + k > hi:
            break
        out.append(s)
        n += k
        if n >= lo:
            break
    if n <= hi:
        return " ".join(out)       # whole sentences only (founder refinement 26 Nov 2026), even when a little short
    # a single first sentence longer than the limit: shortened verbatim at a comma or word, marked with an ellipsis
    words_ = sents[0].split()[:hi - 4]
    text = " ".join(words_)
    cut = max(text.rfind(","), text.rfind(";"))
    if cut > 0 and len(text[:cut].split()) >= lo:
        text = text[:cut]
    return text.rstrip(",;:—–- ") + "…"


def _main(w):
    return next((i for i in w.get("images") or [] if i.get("role") == "main" and i.get("derivatives")), None)


def _eligible(pkg, w):
    """A representative artwork must be shown AND available in its approved, published gallery, with a main photograph."""
    return (pkg.get("publication", {}).get("state") == "approved" and w in P.shown(pkg)
            and w.get("availability") == "available" and _main(w) is not None)


DISPLAY = ("sold", "not_for_sale")   # display-only (founder, 1 Dec 2026): approved for public display, not for sale


def _display(pkg, w):
    """A display-only work may represent its artist: shown in the approved, published gallery with a main photograph,
    and sold or not for sale. The gallery card labels that status, so nothing here offers it for sale."""
    return (pkg.get("publication", {}).get("state") == "approved" and w in P.shown(pkg)
            and w.get("availability") in DISPLAY and _main(w) is not None)


def check_arrangement(arr):
    """The arrangement from PlotArt Studio (or read back from the page), checked: public identifiers only, each artist
    once, at most three opening places. An arrangement already checked is returned as it is."""
    if isinstance(arr, dict) and arr.get("_checked"):
        return arr
    if not isinstance(arr, dict) or set(arr) - {"opening", "rest", "held", "members", "outside"}:
        raise ValueError("the gallery arrangement carries an unexpected field")
    op, rest, held, mem = arr.get("opening") or [], arr.get("rest") or [], arr.get("held") or [], arr.get("members")
    if not isinstance(op, list) or len(op) > OPEN_MAX or not isinstance(rest, list) or not isinstance(held, list) or not (mem is None or isinstance(mem, list)):
        raise ValueError("the gallery arrangement is malformed")
    out = {"opening": [], "rest": [], "held": [], "members": None, "outside": []}
    outside = arr.get("outside") or []
    if mem is not None:
        for s_ in list(mem) + list(outside):
            if not isinstance(s_, str) or not SLUG.match(s_):
                raise ValueError("a gallery member is not a gallery address")
        if set(mem) & set(outside):
            raise ValueError("an artist is recorded both as a member and as not a member")
        out["members"], out["outside"] = sorted(set(mem)), sorted(set(outside))
    elif outside:
        raise ValueError("non-members recorded without the members they were verified with")
    keep = (lambda s_: True) if out["members"] is None else (lambda s_, m=set(out["members"]): s_ in m)
    chosen = set()     # deliberate display-only choices: {"display": true} on an item that names its work
    for it in list(op) + list(rest):
        if isinstance(it, dict) and "display" in it:
            if it["display"] is not True or not isinstance(it.get("work"), str):
                raise ValueError("a display-only choice must be true and name its artwork: %r" % (it,))
            chosen.add((it.get("artist"), it["work"]))
    for it in op:
        if not isinstance(it, dict) or set(it) - {"position", "artist", "work", "display"} or not isinstance(it.get("artist"), str) or not SLUG.match(it["artist"]) \
                or not isinstance(it.get("work"), str) or not WORK_ID.match(it["work"]):
            raise ValueError("an opening place carries an unexpected field or value: %r" % (it,))
        if keep(it["artist"]):                  # never a non-member, whatever the arrangement says
            out["opening"].append((it["artist"], it["work"]))
    for it in rest:
        w = it.get("work") if isinstance(it, dict) else None
        if not isinstance(it, dict) or set(it) - {"artist", "work", "display"} or not isinstance(it.get("artist"), str) or not SLUG.match(it["artist"]) \
                or not (w is None or (isinstance(w, str) and WORK_ID.match(w))):
            raise ValueError("a gallery place carries an unexpected field or value: %r" % (it,))
        if keep(it["artist"]):
            out["rest"].append((it["artist"], w))
    for s in held:
        if not isinstance(s, str) or not SLUG.match(s):
            raise ValueError("a held opening place is not a gallery address")
        if keep(s):
            out["held"].append(s)
    out["display"] = sorted(p for p in chosen if p in set(out["opening"]) | set(out["rest"]))
    names = [s for s, _ in out["opening"]] + [s for s, _ in out["rest"]]
    if len(names) != len(set(names)):
        raise ValueError("an artist appears more than once in the gallery arrangement")
    out["_checked"] = True
    return out


def representative(pkg, choice, deliberate=False):
    """(work, main image) the card shows: the chosen work when eligible, else the artist's first eligible (available)
    work. An artist with NO available work (founder, 1 Dec 2026): the chosen display-only work, else their first one.
    Else (None, None): the artist is introduced by name only, never with an empty tile.
    deliberate (founder curation, 1 Dec 2026, 22:37): the founder chose this display-only work on purpose, so it is shown
    while it stays published for display, whatever else the artist has. Pages that need an available work (Art for Hire,
    the opportunity lists) never pass it."""
    if deliberate:
        d = next((x for x in pkg["works"] if x.get("id") == choice and _display(pkg, x)), None)
        if d is not None:
            return d, _main(d)
    ws = [w for w in pkg["works"] if _eligible(pkg, w)]
    ds = [] if ws else [w for w in pkg["works"] if _display(pkg, w)]   # display-only only when nothing is available
    w = next((x for x in ws + ds if x.get("id") == choice), None) or (ws[0] if ws else None) or (ds[0] if ds else None)
    return (w, _main(w)) if w else (None, None)


def _credit(pkg, w, im, page):
    year = (", %s" % E(w["year"])) if w.get("year") else ""
    photo = (' · <span class="pa-fa-photo">Photo: %s</span>' % E(im["photo_credit"])) if im.get("photo_credit") else ""
    return ('<span class="pa-fa-work"><a href="%s" data-pa-track="gallery_card_work"><i>%s</i></a>%s%s</span>'
            '<strong class="pa-fa-price">%s%s</strong>') % (
                E(page), E(w["title"]), year, photo, E(P.price_line(w)), P.klarna_card_badge(pkg["artist"], w))


def _text(pkg, gallery, cls=""):
    a = pkg["artist"]
    meta = P.meta_line(a)
    words = PROCESS_INTRO.get(a["slug"]) or intro(a.get("statement") or P.display_bio(a), (12, 24))
    return ('<div class="pa-fa-text%s"><h2 class="pa-fa-name">%s</h2>%s%s'
            '<p class="pa-fa-act"><a class="pa-fa-cta" href="%s" data-pa-track="gallery_card_artist">View Gallery <span aria-hidden="true">&rarr;</span>'
            '<span class="pa-vgc-sr"> of %s</span></a></p></div>') % (
        cls, E(a["display_name"]), ('<p class="pa-fa-practice">%s</p>' % E(meta)) if meta else "",
        ('<p class="pa-fa-intro">%s</p>' % E(words)) if words else "", E(gallery), E(a["display_name"]))


def _img(im, gallery, sizes, lazy=True):
    d = P.pick(im, 1200)
    return '<img src="%simg/%s" srcset="%s" sizes="%s" width="%d" height="%d" alt="%s"%s decoding="async">' % (
        E(gallery), E(d["file"]), E(P.srcset(im, gallery + "img/")), sizes, d["pixels"][0], d["pixels"][1], E(im["alt"]),
        ' loading="lazy"' if lazy else "")


def _county_attr(pkg):
    """The public county only; Studio exports it solely when the artist chose to show their location."""
    county = (pkg["artist"].get("county") or "").strip()
    return ' data-county="%s"' % E(county) if county else ""


def _opening_item(pkg, w, im, base):
    slug = pkg["artist"]["slug"]
    gallery = "%sartists/%s/" % (base, slug)
    page = "%s%s.html" % (gallery, w["slug"])
    return ('\n    <li class="pa-op-item" data-pa-opening="%s:%s" data-pa-artist-county%s><figure class="pa-op-fig">'
            '<a class="pa-op-art" href="%s" data-pa-track="gallery_opening_artwork" tabindex="-1" aria-hidden="true">%s</a>'
            '<figcaption class="pa-fa-credit pa-op-credit">%s</figcaption></figure>%s</li>') % (
        slug, w["id"], _county_attr(pkg), E(page), _img(im, gallery, "(max-width:639px) 78vw, 31vw", lazy=False), _credit(pkg, w, im, page),
        _text(pkg, gallery, " pa-op-text"))


def _card(pkg, w, im, base, choice):
    slug = pkg["artist"]["slug"]
    gallery = "%sartists/%s/" % (base, slug)
    if w is None:   # no eligible artwork: the artist is introduced without an image (never a broken or unavailable one)
        fig = ""
    else:
        page = "%s%s.html" % (gallery, w["slug"])
        fig = ('<figure class="pa-fa-fig"><a class="pa-fa-art" href="%s" data-pa-track="gallery_card_artwork">%s</a>'
               '<figcaption class="pa-fa-credit">%s</figcaption></figure>') % (
            E(gallery), _img(im, gallery, "(max-width:639px) 92vw, (max-width:1099px) 46vw, 31vw"), _credit(pkg, w, im, page))
    return '\n    <li class="pa-fa-item%s" data-pa-curated="%s:%s" data-pa-artist-county%s>%s%s</li>' % (
        "" if fig else " is-textonly", slug, choice or "auto", _county_attr(pkg), fig, _text(pkg, gallery))


def resolve(arr, packages):
    """(opening [(pkg, work, image)], rest [(pkg, work|None, image|None, choice|None)]) as the page shows them."""
    a = check_arrangement(arr)
    by = {p["artist"]["slug"]: p for p in packages if p.get("publication", {}).get("state") == "approved"}
    opening, chosen = [], set(a.get("display") or [])
    for slug, wid in a["opening"]:
        pkg = by.get(slug)
        w = next((x for x in pkg["works"] if x.get("id") == wid), None) if pkg else None
        if w is not None and (_eligible(pkg, w) or ((slug, wid) in chosen and _display(pkg, w))):
            opening.append((pkg, w, _main(w)))
    named = {s for s, _ in a["opening"]} | {s for s, _ in a["rest"]} | set(a["held"])
    # members not yet placed are added at the end; with no verified record (the earlier page only) every published artist was
    members = (lambda s_: True) if a["members"] is None else (lambda s_, m=set(a["members"]): s_ in m)
    rest = []
    for slug, choice in a["rest"] + [(p["artist"]["slug"], None) for p in P.gallery_order(list(by.values())) if p["artist"]["slug"] not in named and members(p["artist"]["slug"])]:
        pkg = by.get(slug)
        if pkg:
            w, im = representative(pkg, choice, (slug, choice) in chosen)
            rest.append((pkg, w, im, choice))
    return opening, rest


def opening(arr, packages, base=BASE):
    items = resolve(arr, packages)[0]
    if not items:
        return ""
    # on phones and tablets the row scrolls sideways; as a focusable region keyboard users can move it with the arrow keys
    row = '\n  <ol class="pa-op-row n-%d" aria-label="Selected artists" tabindex="0">%s\n  </ol>' % (
        len(items), "".join(_opening_item(p, w, im, base) for p, w, im in items))
    return '<section class="pa-op" aria-label="Selected artists" data-pa-county-auto-hide><div class="pa-wrap">%s\n</div></section>' % row


def empty_note(key, base=BASE):
    """The growing-gallery note of an always-open gallery with no artist to show yet, with one clear route for artists: the
    application form while applications are open (guard L18 allows Join links only then), otherwise How PlotArt works with
    artists (always available)."""
    import plotart_seo as SEO
    head, text = EMPTY_NOTES[key]
    join = SEO.switches().get("gallery_application_state") == "open"
    href, label = (base + "join.html", "Apply to show your work") if join else (base + "for-artists.html", "How PlotArt works with artists")
    return ('\n  <div class="pa-gempty" data-pa-gallery-empty="%s"><p class="pa-gempty-h">%s</p><p class="pa-gempty-t">%s</p>'
            '<p class="pa-gempty-a"><a class="pa-gempty-btn" href="%s" data-pa-track="%s_empty_apply">%s <span aria-hidden="true">→</span></a></p></div>'
            % (key, E(head), E(text), href, key, E(label)))


def collection(arr, packages, base=BASE, empty=None):
    """Everything between VG_BEGIN and VG_END: the held list, the gallery's artist cards in the founder's order, then
    the Artists A-Z list (every published artist). empty: the key of an always-open gallery (Everyday) whose region keeps
    its pa-empty marker and shows its growing-gallery note while there is no artist to show."""
    a = check_arrangement(arr)
    first, rest = resolve(a, packages)
    cards = "".join(_card(p, w, im, base, c) for p, w, im, c in rest)
    ol = ('\n  <ol class="pa-fa-list pa-gl n-%d" aria-label="Artists in the gallery">%s\n  </ol>' % (min(len(rest), 3), cards)) if rest else ""
    if empty is not None and empty not in EMPTY_NOTES:
        raise ValueError("no growing-gallery note for %r" % empty)
    marker = "\n  <!-- pa-empty:%s -->" % empty if empty else ""
    note = empty_note(empty, base) if empty and not first and not rest else ""
    shown = [p for p, _w, _im in first] + [p for p, _w, _im, _c in rest]
    counties = sorted({(p["artist"].get("county") or "").strip() for p in shown} - {""}, key=str.casefold)
    opts = "".join('<option value="%s">Co. %s</option>' % (E(c), E(c)) for c in counties)
    county = ('\n  <div class="pa-county" data-pa-county-filter data-pa-county-items="[data-pa-artist-county]" '
              'data-pa-county-noun="artist" hidden><label for="pa-artist-county">County</label>'
              '<select id="pa-artist-county"><option value="">All counties</option>%s</select>'
              '<span class="pa-county-status" data-pa-county-status aria-live="polite"></span></div>' % opts) if counties else ""
    pkgs = [p for p in packages if p.get("publication", {}).get("state") == "approved"]
    # design standard (founder approval 29 Nov 2026): no Artists A–Z list; every artist appears once above
    nm = ("\n  <!-- pa-members:%s -->\n  <!-- pa-outside:%s -->" % (",".join(a["members"]), ",".join(a["outside"]))) if a["members"] is not None else ""
    dm = ("\n  <!-- pa-display:%s -->" % ",".join("%s:%s" % p for p in a["display"])) if a.get("display") else ""
    return "%s%s\n  <!-- pa-held:%s -->%s%s%s%s%s\n  %s" % (P.VG_BEGIN, marker, ",".join(a["held"]), nm, dm, county, ol, note, P.VG_END)


def region(doc):
    m = REGION.findall(doc)
    if len(m) != 1:
        raise ValueError("the opening row region is missing or repeated")
    return m[0]


def arrangement_in(doc):
    """The arrangement the page shows, read back from its items (opening, then every card in order, then the held list)."""
    span = P.vg_region(doc)
    if span is None:
        raise ValueError("the gallery collection region is missing or repeated")
    reg = doc[span[0]:span[1]]
    h, n, o, d = HELD.search(reg), MEMBERS.search(reg), OUTSIDE.search(reg), CHOSEN_DISPLAY.search(reg)
    dc = {tuple(x.split(":", 1)) for x in (d.group(1).split(",") if d else []) if ":" in x}
    flag = lambda s, w: {"display": True} if (s, w) in dc else {}
    return {"opening": [{"artist": s, "work": w, **flag(s, w)} for s, w in OPEN_ITEM.findall(region(doc))],
            "rest": [{"artist": s, "work": None if w == "auto" else w, **flag(s, w)} for s, w in CUR_ITEM.findall(reg)],
            "held": [x for x in (h.group(1).split(",") if h else []) if x],
            "members": [x for x in n.group(1).split(",") if x] if n else None,
            "outside": [x for x in (o.group(1).split(",") if o else []) if x]}


def choices_in(doc):
    """The founder's representative artwork for each artist, as published on the gallery page: {gallery address: artwork
    id}. Opening-row artists: their opening work; everyone else: the work chosen in Curate (artists left on Automatic are
    absent). Other PlotArt pages that show an artist's artwork (Living Gallery, Art for Hire, the opportunity lists) use
    the same choice, so each artist's image is curated once (founder requirement, 26 Nov 2026)."""
    a = arrangement_in(doc)
    # Ordered (Art for Business, 15 Dec 2026): the opening row first, in its order, then the rest in Curate order. The
    # mapping is unchanged (an opening work still wins); the order lets the Art for Business page show the founder's
    # curation in the same sequence.
    out = {x["artist"]: x["work"] for x in a["opening"]}
    out.update({x["artist"]: x["work"] for x in a["rest"] if x["work"] and x["artist"] not in out})
    return out


def choices(root):
    """choices_in() for the gallery page under root; {} when the page or its regions are missing."""
    path = root / "plotart" / PAGE if hasattr(root, "__truediv__") else os.path.join(str(root), "plotart", PAGE)
    try:
        return choices_in(open(path, encoding="utf-8").read())
    except (OSError, ValueError):
        return {}


def shown_artists(doc):
    """Every artist the page introduces, in order (opening row, then the gallery)."""
    a = arrangement_in(doc)
    return [x["artist"] for x in a["opening"]] + [x["artist"] for x in a["rest"]]


def update(doc, arr, packages):
    """Re-render both generated regions from the arrangement and the published galleries."""
    a = check_arrangement(arr)
    first = opening(a, packages)
    doc = REGION.sub(lambda m: FEAT_BEGIN + ("\n" + first + "\n" if first else "") + FEAT_END, doc, count=1)
    span = P.vg_region(doc)
    if span is None:
        raise ValueError("the gallery collection region is missing or repeated")
    em = EMPTY.findall(doc[span[0]:span[1]])
    if len(em) > 1:
        raise ValueError("the gallery collection region names more than one empty-gallery note")
    return doc[:span[0]] + collection(a, packages, empty=em[0] if em else None) + doc[span[1]:]


def consistent(doc, packages):
    """True when the page is exactly what its own arrangement renders from the published galleries."""
    try:
        return doc == update(doc, arrangement_in(doc), packages)
    except ValueError:      # a doctored page (an artist twice, a malformed item, a missing region) is never consistent
        return False


def outside(doc):
    """The page with the opening row region emptied (the collection region is pinned separately)."""
    region(doc)
    return REGION.sub(FEAT_BEGIN + FEAT_END, doc, count=1)


def refresh(root, packages, arr=None):
    """Re-render the page from the published galleries; with no arrangement from the Studio, keep the one the page shows,
    so withdrawn or unpublished work drops out (and newly published artists are added) on every publication."""
    path = root / "plotart" / PAGE if hasattr(root, "__truediv__") else root + "/plotart/" + PAGE
    doc = open(path, encoding="utf-8").read()
    new = update(doc, arrangement_in(doc) if arr is None else arr, packages)
    if new != doc:
        open(path, "w", encoding="utf-8").write(new)
    return new != doc
