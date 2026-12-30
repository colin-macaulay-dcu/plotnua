#!/usr/bin/env python3
"""GUARD · PlotArt limited public launch (founder decision 27 Oct 2026). Read-only.

    python3 atlas-tools/prove-plotart-launch.py SITE_DIR [--switches FILE] [--manifest FILE]

SITE_DIR is the directory that holds plotart/ as it would be published (a launch
build from `build-plotart.py --launch --out SITE_DIR`, or the repository root
once the launch pages are released). Prints "PLOTART LAUNCH · OK" only when:

  L1  plotart/ holds exactly the launch files: index, founding-25,
      living-gallery, gallery/index (the Virtual Gallery), invitation and about pages, plotart.css, plotart.js (and f25-apply.js only when
      the form switch is on). No artist, artwork, story, listing, collection or
      data file is published.
  L2  every link and image on those pages resolves: PlotArt links to a launch
      page, PlotNua links to a page that exists on the site. No broken link to
      an unpublished page.
  L3  no fictional content: no demonstration artist name, artwork title, story or
      listing title (read from the prototype data when it is available), no euro
      price, no "Example price", no "demonstration" wording.
  L4  no commission rate; the only percentages are the approved "100% free" and
      "100% of your artwork sales".
  L5  every page is noindex unless its own launch switch is on, and then carries
      index + canonical; demonstration content can never be indexable.
  L6  no development banner on any page (founder approval 29 Oct 2026); the status is
      stated in the content instead: the homepage says the gallery isn't open yet, that
      no artists or artworks have been published yet, and that no artwork is currently
      available through PlotArt.
  L7  forms never have an action; the application form posts only through the one
      approved script and route; no upload, address, phone or date-of-birth field.
  L8  application state (founder decision 27 Oct 2026): f25_application_state is one
      of the five states and is never inferred from the endpoint. The Founding 25
      description and the homepage status line are exactly that state's wording.
  L9  only "open" has an application form: in every other state the Founding 25
      page has no <form>, no application script, no "Apply to become a Founding
      Artist" call to action and no "Applications are open"; "not_open" and
      "configured_closed" say "Applications are not yet open." No page implies an
      opening date ("soon", "coming", a date) or says applications are being reviewed.
  L10 sale and status wording: every page says "No artwork is currently available
      through PlotArt."; no page says "no artwork is for sale" or "nothing is for
      sale" (unqualified); no page says "Prototype"; the Founding 25 title is the
      approved one; the Living Gallery is presented as a proposed programme; no
      Founding Artist is presented as already selected.
  L11 the Virtual Gallery (founder decision 28 Oct 2026) is published EMPTY: exactly 25
      placeholders, "Gallery 01" to "Gallery 25", each carrying only the approved
      placeholder wording; no image, portrait, name, price, biography or testimonial;
      the exact sentence "No artists have been selected, and no galleries are published
      yet."; a link to the Founding 25 page; noindex, follow; never in the sitemap. Every
      launch page's navigation (founder decision 29 Oct 2026) is exactly four pills:
      PlotArt Home, Virtual Gallery (gallery/), Living Gallery, PlotNua Home, each current
      on its own page; the Founding 25 page has no current pill; PlotNua Home is never
      current; Founding 25 and About are not in the navigation. The Virtual Gallery shows
      an honest empty state, not placeholder slots or counters.
      It says the Virtual Gallery grows beyond its first 25 galleries and that every
      accepted artist receives their own gallery (founder decision 28 Oct 2026).
  L12 the Founding 25 and the Living Gallery are separate programmes (founder decision
      28 Oct 2026): in the main content, the Founding 25 page names the Living Gallery
      only in the approved separation sentence; neither page offers Founding Artists any
      Living Gallery priority or place; the Living Gallery page never links to the
      Founding 25 application page and links to A Home for Art; the Founding 25 page says
      the founding year begins when the gallery is first published.
  L18 Join PlotArt (Gallery Artist Programme Phase 3, 13 Nov 2026): gallery_application_state is one of four
      states and is never inferred from the endpoint. Nothing of the recruitment is published unless it is "open"
      (founder decision 13 Nov 2026): no join.html, curatorial-policy.html, pa-apply.js, homepage artist band or
      Founding 25 pointer. When open, they are exactly the build (build-plotart-join.py), with one form posting only
      to the approved route and the Worker's own confirmations; the only percentage is the approved 15% wording
      and the only price the approved worked example; no discount, waiver or individual-terms wording.
  L21 Three galleries, Phase A (founder approval 24 Nov 2026): the homepage opens with the one heading "A new home for
      Irish art." and the three gallery entrances exactly as build-plotart-galleries.py writes them; Contemporary (the
      existing gallery/, unchanged collection, order and Featured Artists) shows the founder's credited painting whole, never
      cropped; Spaces and Being stay "In preparation" (no other state is accepted before Phase E): their
      entrances and holding pages show no image, artist or artwork, are noindex and outside the sitemap, and nothing says
      they are open. The three gallery pages carry the same gallery tabs; every PlotArt page carries the one Galleries menu.
      Final curatorial identity (agreed by the founder 25 Nov 2026): Contemporary. · Spaces. · Being. (the full stop only on
      the homepage entrances and the gallery headings; never in navigation), each with the founder's exact tagline on its
      entrance and page and no further introduction, in the same compact heading block (pa-gt) on all three, at
      gallery/, spaces/ and being/. No page names Environment, Landscape Art, Places & Spaces or Portraiture as a gallery or
      links to environment/, landscape/, places-and-spaces/ or portraiture/, which are only generated redirect pages (noindex,
      canonical straight to the final address, outside the sitemap; no chains).
  L22 The homepage availability line (Commercial Conversion Sprint 1, founder approval 26 Nov 2026): one generated
      region directly under the heading, whose works, artists and lowest public price are recomputed here from the
      published galleries independently of the builder; it claims nothing the data does not hold (no "Irish", no
      online purchase) and links only to the available-artworks page; with nothing available there is no line.
  L23 Analytics (SEO and analytics package, founder approval 26 Nov 2026, section 1.2): every PlotArt page except the
      four generated former-address redirect pages carries exactly the approved consent and analytics block
      (plotart_shell.ANALYTICS_HEAD: Consent Mode v2 defaults, then the self-hosted consent module for GA4 G-PKKJ0RK6N8 with
      content group PlotArt; consent architecture of 27 Nov 2026, checked against fixed expectations, module included), once, as the first script in <head>, and loads no other third-party script; the redirect
      pages carry none.
  L24 The PlotArt design standard (founder approval 29 Nov 2026): the header provides navigation, the page provides
      content, the footer provides supporting links. Every PlotArt page with a header carries exactly the ONE standard
      header and footer (plotart_shell.std_header / std_footer, applied by plotart-standard-chrome.py): logo (home) ·
      Contemporary · Spaces · Being · Art for Hire (Host Art retired 3 Dec 2026), the PlotNua link and Artist login; the five-column footer.
      No page carries pills, a Galleries menu, gallery tabs or a second navigation band.
  L16 Mobile Gallery (3 Nov 2026): no provider marked participating; the published provider data holds no internal
      notes, contacts, terms or prices; the unconfirmed-participation wording stays; nothing collects or sends
      homeowner information; no structured data. The page alone may be indexed and listed in the sitemap.
  L26 LotArt and its Original Art. For Everyone. campaign, only while the switch oafe_page is on: the page has no
      form, entry mechanism, prize, date, confirmed sponsor, PDF or funding claim; its exact campaign wording; one partnership email to
      hello@plotnua.ie; only the approved master poster (and its two WebP derivatives), its alt text disclosing the AI generation.
  L27 Artwork browsing and header refinements (founder brief 8 Dec 2026; Contemporary Klarna placement 18 Dec 2026):
      enlarged artwork views are one arrow-key and on-screen-arrow carousel; previous/next artwork controls are copied beside
      the painting; the homepage Klarna outline fits its content; Contemporary uses a compact Klarna link beneath All artworks
      in the right-hand hero action column; the standard-header Instagram control is visibly larger.
  L28 Klarna artwork marks and external artist websites (founder brief 10 Dec 2026): every artwork-card renderer uses the
      payment pilot's eligibility rule for one compact pink Klarna badge, and artist website links open in a new tab.
"""
import hashlib, html, json, os, posixpath, re, sys
import plotart_business_rental as BUSINESS
import plotart_seo as SEO
import plotart_search_content as C
import plotart_opportunities as OPP
import plotart_featured as FEAT
import plotart_shell as SHELL
import plotart_gallery_pages as P
from plotart_gallery_pages import ARTIST_SHOWCASE_POSTERS
import importlib.util as _ilu
_ch_spec = _ilu.spec_from_file_location("plotart_standard_chrome", os.path.join(os.path.dirname(os.path.abspath(__file__)), "plotart-standard-chrome.py"))
CHROME = _ilu.module_from_spec(_ch_spec)
_ch_spec.loader.exec_module(CHROME)
_gx_spec = _ilu.spec_from_file_location("build_plotart_galleries", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-plotart-galleries.py"))
GX = _ilu.module_from_spec(_gx_spec); _gx_spec.loader.exec_module(GX)
# the founder's entrance artwork for the galleries in preparation (null until an authorised work is supplied; L6, L21)
GX_ENTRANCES = sys.argv[sys.argv.index("--entrances") + 1] if "--entrances" in sys.argv else GX.ENTRANCES
try:
    GX_ART_COUNT = sum(1 for _a in GX.entrances(GX_ENTRANCES).values() if _a)
except (ValueError, OSError):
    GX_ART_COUNT = 0          # L21 reports the problem

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 2:
    sys.exit(__doc__)
SITE = os.path.abspath(sys.argv[1])
PA = os.path.join(SITE, "plotart")
problems = []
def need(ok, msg):
    if not ok:
        problems.append(msg)

# The launch switches: plotart/data/launch.json on the development branch; on a release
# branch (where plotart/ holds only the published pages) pass --switches FILE.
SWITCHES = sys.argv[sys.argv.index("--switches") + 1] if "--switches" in sys.argv else os.path.join(ROOT, "plotart", "data", "launch.json")
launch = json.load(open(SWITCHES, encoding="utf-8"))
SEO.switches = lambda: launch   # every generator this guard compares against renders the state being checked (29 Nov 2026)
ENDPOINT = launch.get("f25_form_endpoint")
PAGES = ["index.html", "founding-25.html", "living-gallery.html", "gallery/index.html", "invitation.html", "about.html",
         "mobile-gallery/index.html", "mobile-gallery/gallery.html"] + (["join.html", "curatorial-policy.html"] if launch.get("gallery_application_state") == "open" else []) + list(SEO.GENERATED_PATHS) + list(SEO.EDITORIAL_PATHS) + list(SEO.TOOL_PATHS)  # invitation.html: private Founding Artist invitation (noindex, mailto only, no form)
# Mobile Gallery (founder release authorisation, 3 Nov 2026): a public work-in-progress page (indexable only by its own
# switch) and an illustrative gallery profile that is never indexed while participation is unconfirmed.
MG_FILES = {"mobile-gallery/mobile-gallery.css", "mobile-gallery/mobile-gallery.js", "mobile-gallery/mobile-gallery-data.js",
            "mobile-gallery/img/mg-hero-colin-macaulay-880.webp",
            "mobile-gallery/img/mg-hero-colin-macaulay-600.webp"}
MG_URL = "https://plotnua.ie/plotart/mobile-gallery/"
# The application script ships only in the "open" state (never inferred from the endpoint).
# The homepage hero image: ONE original painting by the founder, credited (founder decision, 29 Oct 2026).
# It is not a Founding 25 submission, not for sale and not part of the collection.
HERO_IMAGES = {"assets/hero/founder-01-abstract.webp"}
# The Living Gallery image (consolidated brief, 29 Oct 2026): the founder's painting in an AI-generated interior visualisation.
LG_IMAGE = "assets/living/plotart-living-gallery-colin-macaulay-artwork.webp"
CAMPAIGN_IMAGES = {"assets/campaigns/one-painting-three-rooms-840.webp", "assets/campaigns/one-painting-three-rooms-1672.webp"}
ALLOWED = {"downloads/plotart-art-buying-checklist.pdf"} | set(PAGES) | MG_FILES | {"assets/plotart.css", "assets/plotart-guides.css", "assets/plotart-artworks.css", "assets/plotart-wall-size.css", "assets/plotart-wall-size.js", "assets/plotart.js", "assets/pa-enquiry.js", "assets/pa-basket.js", LG_IMAGE} | HERO_IMAGES | CAMPAIGN_IMAGES | ({"assets/f25-apply.js"} if launch.get("f25_application_state") == "open" else set()) | ({"assets/pa-apply.js", "assets/plotart-join.css"} if launch.get("gallery_application_state") == "open" else set())
# Join PlotArt (Phase 3, 13 Nov 2026): the application page and the curatorial policy; the script ships only in "open".
GA_STATE = launch.get("gallery_application_state")
GA_EP = launch.get("gallery_application_endpoint")
GA_OPEN = GA_STATE == "open"
# Published artist galleries (Phase 1, 29 Oct 2026; checked in full by L14). Only these shapes are allowed:
#   artists/<slug>/index.html · artists/<slug>/<artwork-slug>.html · artists/<slug>/img/<name>.webp
ART_FILE = re.compile(r"^artists/([a-z0-9]+(?:-[a-z0-9]+){0,6})/(?:[a-z0-9]+(?:-[a-z0-9]+){0,6}\.html|gallery\.json|img/[a-z0-9-]+-\d{2,5}\.webp)$")
# Retired artist addresses (artist-requested identity corrections, 30 Nov 2026; worker/plotart-site/redirects.json): the
# old address keeps ONLY its listed redirect pages (checked byte-for-byte by L25), which are not galleries.
import plotart_redirects as _RD
REDIRECT_PAGES = _RD.pages()
RETIRED = _RD.retired()
ARTIST_FILES, REDIRECT_FILES, _RETIRED_OTHER = set(), set(), []
for _d, _, _fs in os.walk(os.path.join(PA, "artists")):
    for _f in _fs:
        _r = os.path.relpath(os.path.join(_d, _f), PA).replace(os.sep, "/")
        if _r.split("/")[1] in RETIRED:
            (REDIRECT_FILES.add(_r) if _r in REDIRECT_PAGES else _RETIRED_OTHER.append(_r))
        elif ART_FILE.match(_r):
            ARTIST_FILES.add(_r)
GALLERY_SLUGS = sorted({ART_FILE.match(f).group(1) for f in ARTIST_FILES if f.endswith("/index.html")})
ALLOWED |= ARTIST_FILES | REDIRECT_FILES | {f"assets/{slug}-showcase.mp4" for slug in ARTIST_SHOWCASE_POSTERS}
ALLOWED.add("assets/redmond-herrity-sandstone-cable.mp4")
# Artist opportunity lists (16 Nov 2026): the opportunities page and the lists' stylesheet (plotart_opportunities)
OPP_FILES = {"opportunities/index.html", "commissions/index.html", "assets/plotart-opportunities.css"}
ALLOWED |= OPP_FILES
ALLOWED |= {"assets/plotart-living.css"}
ALLOWED |= {"for-artists.html", "assets/plotart-for-artists.css"}   # the For artists page (17 Nov 2026)
# Issued agreement texts (PR #73, founder approval 27 Nov 2026): standalone, noindex documents linked from the invitation pages.
# Pinned by the manifest; L23 requires them to carry no script at all (no consent block is needed where nothing is measured).
LEGAL_DOCS = {"legal/PA-GAA-2026-11-R2.html", "legal/PA-GPIL-2026-11-R2.html"}
ALLOWED |= LEGAL_DOCS
# Art Services & Providers (founder brief 19 Nov 2026): the page and its stylesheet, reached by the "Services" tab
SERVICES_PAGE = "services.html"
# paused 19 Nov 2026 (founder; both providers asked for changes): the page, its stylesheet and the tab exist ONLY while the
# launch switch services_page is on. Off: no services file may exist and no page may link to it or carry the tab (L11).
SERVICES_ON = launch.get("services_page") is True
if SERVICES_ON:
    ALLOWED |= {SERVICES_PAGE, "assets/plotart-services.css"}
    # provider images, each hosted under a recorded written permission (image-rights-records.json; P4 binds every copy)
    ALLOWED |= {"assets/services/" + f for f in ("hang-it-hung-wall-1600.jpg", "hang-it-hung-wall-1600.webp",
                                                  "hang-it-hung-wall-800.webp", "hang-it-logo.png",
                                                  # FastLane Couriers, 22 Nov 2026 (owner-supplied; ORG-FASTLANE / IPO-FASTLANE-20261122)
                                                  "fastlane-van-1077.jpg", "fastlane-van-1077.webp", "fastlane-van-800.webp",
                                                  "fastlane-logo.png",
                                                  # DropBy, 25 Nov 2026 (supplier-supplied; ORG-DROPBY / IPO-DROPBY-20261125)
                                                  "dropby-logo-969.jpg", "dropby-logo-969.webp", "dropby-logo-800.webp",
                                                  # N.I. Couriers logo, 25 Nov 2026 (ORG-NICOURIERS / IPO-NICOURIERS-20261125)
                                                  "nicouriers-logo.png",
                                                  # Irish Art Services, 17 Dec 2026 (provider's media pack; ORG-IRISHARTSERVICES / IPO-IRISHARTSERVICES-20261217)
                                                  "ias-transport-1128.jpg", "ias-transport-1128.webp", "ias-transport-800.webp",
                                                  "ias-logo.png",
                                                  "ias-installation-1200.jpg", "ias-installation-1200.webp", "ias-installation-800.webp")}
    PAGES.append(SERVICES_PAGE)
# Original Art. For Everyone. (founder brief 3 Dec 2026): the campaign teaser page, its stylesheet and the approved master
# poster's web derivatives (image-provenance-records.json) exist ONLY while the launch switch oafe_page is on, and the one
# discreet navigation link with them. Off: no teaser file may exist and no page may link to it (L1, L2). Checked by L26.
OAFE_ON = launch.get("oafe_page") is True
OAFE_PAGE = "original-art-for-everyone/index.html"
OAFE_IMAGES = {"assets/campaign/original-art-for-everyone" + f for f in (".png", "-720.webp", "-1086.webp")}
if OAFE_ON:
    ALLOWED |= {OAFE_PAGE, "assets/oafe.css"} | OAFE_IMAGES
    PAGES.append(OAFE_PAGE)
# No prices on the Services page (Hang-It asked for its pricing to be removed, 19 Nov 2026): the ordinary L3 rule applies.
ALLOWED |= {"assets/fonts/" + f for f in os.listdir(os.path.join(SITE, "plotart", "assets", "fonts"))} if os.path.isdir(os.path.join(SITE, "plotart", "assets", "fonts")) else set()   # self-hosted fonts (founder approval 27 Nov 2026)
ALLOWED |= {"assets/plotart-refine.css", "assets/plotart-refine.js"}   # Refine on All Artworks (founder approval 21 Nov 2026)
ALLOWED |= {"assets/plotart-sort.css", "assets/plotart-sort.js"}       # Price ordering on All Artworks and its eight browse categories (founder 9 Dec 2026)
ALLOWED |= {"assets/plotart-county.css", "assets/plotart-county.js"}   # Consented artist county filters on artist and artwork galleries (founder 10 Dec 2026)
# Three galleries, Phase A (founder approval 24 Nov 2026): the holding pages of the two galleries in preparation and the
# galleries stylesheet (L21). They are launch pages, so every L2-L10 rule applies to them as well.
GX_PAGES = ["spaces/index.html", "being/index.html", "everyday/index.html"]   # Everyday (15 Dec 2026): always open
GX_LEGACY = ["environment/index.html", "landscape/index.html", "places-and-spaces/index.html", "portraiture/index.html"]   # former addresses: generated redirects only
PAGES += GX_PAGES
ALLOWED |= set(GX_PAGES) | {"assets/plotart-galleries.css"} | set(GX_LEGACY)
ALLOWED |= {"assets/plotart-beyond.css"}   # Beyond the Gallery on the homepage (founder brief 25 Nov 2026)
ALLOWED |= {"assets/plotart-featured.css"}   # Featured Artists in the Artists' Gallery (17 Nov 2026; was plotart-home.css on the homepage)   # the Living Gallery page refinement (17 Nov 2026)
# Art for Hire (Stage 3B-6): the page, its two assets and the fourth gallery tab exist ONLY when the founder switches
# art_for_hire_page on (release approval). Off (or absent): no hire file may exist and no page may link to it or carry the tab.
HIRE_ON = launch.get("art_for_hire_page") is True
BUSINESS_ON = HIRE_ON and launch.get("business_rental_information") is True
if BUSINESS_ON:
    ALLOWED.add(BUSINESS.PDF)
HIRE_FORM = launch.get("art_for_hire_enquiry_form") is True
HIRE_PAGE = "art-for-hire/index.html"
HIRE_FILES = {HIRE_PAGE, "art-for-hire/art-for-hire.css", "art-for-hire/hire-live.js", "art-for-hire/business-enquiry.js"}   # business-enquiry.js: Art for Business form (15 Dec 2026)
if HIRE_ON:
    ALLOWED |= HIRE_FILES
HIRE_BEGIN, HIRE_END = b"<!-- pa-hire-catalogue:begin -->", b"<!-- pa-hire-catalogue:end -->"


def outside_hire(raw):
    """The Art for Hire page with its generated catalogue region blanked out (as outside_grid)."""
    a, b = raw.find(HIRE_BEGIN), raw.find(HIRE_END)
    if raw.count(HIRE_BEGIN) != 1 or raw.count(HIRE_END) != 1 or not 0 <= a < b:
        return raw
    return raw[:a] + HIRE_BEGIN + b"<!-- catalogue -->" + raw[b:]

# L1
found = set()
for d, _, fs in os.walk(PA):
    for f in fs:
        found.add(os.path.relpath(os.path.join(d, f), PA).replace(os.sep, "/"))
need(found == ALLOWED, "L1 plotart/ must hold exactly the launch files; extra %s, missing %s" % (sorted(found - ALLOWED), sorted(ALLOWED - found)))

VG_BEGIN, VG_END = b"<!-- pa-vg-collection:begin -->", b"<!-- pa-vg-collection:end -->"


def outside_grid(raw):
    """The Virtual Gallery page with its generated collection region (Direction C2, 5 Nov 2026: the open galleries
    and the twenty-five positions, between the two markers) blanked out. Without exactly one pair of markers the
    page is returned unchanged, so it can never match the pinned fingerprint."""
    a, b = raw.find(VG_BEGIN), raw.find(VG_END)
    if raw.count(VG_BEGIN) != 1 or raw.count(VG_END) != 1 or not 0 <= a < b:
        return raw
    raw = raw[:a] + VG_BEGIN + b"<!-- collection -->" + raw[b:]
    # The opening row (one curated gallery, 26 Nov 2026) above the collection is generated too; its content is checked
    # by L20. Without exactly one pair of its markers the page is returned unchanged (never matches the pin).
    try:
        return FEAT.outside(raw.decode()).encode()
    except ValueError:
        return raw + b"<!-- no featured region -->"


def visible_text(s):
    s = re.sub(r"<script.*?</script>|<style.*?</style>|<!--.*?-->|<svg.*?</svg>", " ", s, flags=re.S)
    return html.unescape(re.sub(r"<[^>]+>", " ", s))

AP_FILE = '<input id="ap-images" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-ap-file>'
# Design refinement (founder direction 14 Nov 2026): the 15% appears ONLY once, in plain type, in "The practical details" on
# join.html. This remains the rule outside the exact published Why Buy campaign below.
APPROVED_15_MARKUP = []
# Founder-approved 17 Dec 2026: the one public homepage campaign may compare a fully hypothetical
# €12,000 sale at the 50% gallery benchmark and PlotArt's standard 15%. Only the exact reviewed
# region is governed; changed content, other prices and other commission statements remain refused.
WHY_BUY_BEGIN = "<!-- pa-why-buy:begin -->"
WHY_BUY_END = "<!-- pa-why-buy:end -->"
WHY_BUY_SHA256 = "a33f48b5a5de26a25ecdde968f94d1783c8a0c26d6ebe762fee31ddf10cfa0e7"

def outside_governed_why_buy(document, name):
    if name != "index.html":
        return document
    if WHY_BUY_BEGIN not in document and WHY_BUY_END not in document:
        return document
    regions = re.findall(re.escape(WHY_BUY_BEGIN) + r".*?" + re.escape(WHY_BUY_END), document, re.S)
    exact = (document.count(WHY_BUY_BEGIN) == 1 and document.count(WHY_BUY_END) == 1
             and len(regions) == 1 and hashlib.sha256(regions[0].encode("utf-8")).hexdigest() == WHY_BUY_SHA256)
    need(exact, "L3/L4 homepage Why Buy campaign differs from the founder-approved example")
    return document.replace(regions[0], "", 1) if exact else document

# Klarna credit disclosure is allowed on the homepage and the pilot pages only.
KLARNA_APR_DISCLOSURE = '<p class="pa-klarna-risk"><strong>Caution! There is a financial cost to borrowing money.</strong> Credit subject to status (0% APR). 18+. Republic of Ireland residents only. Missed payments may affect future access to Klarna. <a href="https://www.klarna.com/ie/terms-and-conditions/">Klarna terms apply</a>.</p>'
KLARNA_ARTIST_PAGES = {
    "artists/pigsy/index.html", "artists/pigsy/disconnected-head.html", "artists/pigsy/void.html",
}

APPROVED_15_TEXT = ["PlotArt’s commission is 15% of the price of an original work or signed limited-edition print sold to a collector PlotArt introduced to you"]

# demonstration names, from the prototype data when present (it is never published)
demo_names = set()
cat_path = os.path.join(ROOT, "plotart", "data", "catalogue.demo.json")
board_path = os.path.join(ROOT, "plotart", "data", "board.art-and-space.demo.json")
if os.path.exists(cat_path):
    cat = json.load(open(cat_path, encoding="utf-8"))
    demo_names |= {a["name"] for a in cat["artists"]} | {w["title"] for w in cat["artworks"]} | {s["title"] for s in cat["stories"]}
    demo_names |= {(a.get("representation") or {}).get("name") for a in cat["artists"]} - {None}
if os.path.exists(board_path):
    demo_names |= {l["title"] for l in json.load(open(board_path, encoding="utf-8"))["listings"]}

for name in PAGES:
    p = os.path.join(PA, name)
    if not os.path.exists(p):
        continue
    s = open(p, encoding="utf-8").read()
    vt = visible_text(s)
    # L2
    for ref in re.findall(r'(?:href|src)="([^"]+)"', s):
        # tel: (22 Nov 2026, FastLane Couriers' telephone on the Services page): a phone link, never a site file
        if ref.startswith(("https://", "http://", "mailto:", "#")) or re.fullmatch(r"tel:\+\d{8,15}", ref):
            continue
        path = ref.split("#")[0].split("?")[0]
        if not path:
            continue
        # resolve against the page's own folder (pages may sit in plotart/gallery/)
        site_rel = path.lstrip("/") if path.startswith("/") else posixpath.normpath(posixpath.join("plotart", posixpath.dirname(name), path))
        if path.endswith("/") or site_rel in ("plotart", "plotart/gallery"):
            site_rel = posixpath.join(site_rel, "index.html")
        if site_rel.startswith("plotart/"):
            target = os.path.join(PA, site_rel[len("plotart/"):])
            need(site_rel[len("plotart/"):] in ALLOWED, "L2 %s links to an unpublished PlotArt file: %s" % (name, ref))
        else:
            need(not site_rel.startswith(".."), "L2 %s links outside the site: %s" % (name, ref))
            target = os.path.join(ROOT, site_rel)
        need(os.path.exists(target), "L2 %s has a broken link: %s" % (name, ref))
    # L3
    for n in demo_names:
        need(not re.search(r"\b%s\b" % re.escape(n), vt) and not re.search(r"\b%s\b" % re.escape(html.escape(n)), s),
             "L3 %s carries demonstration content (text or markup): %s" % (name, n))
    if name in ("gallery/index.html", "spaces/index.html", "being/index.html", "everyday/index.html"):
        # Gallery cards (founder brief 8 Dec 2026) show the selected work's public price or honest display status. Both
        # gallery regions are independently re-derived and checked below; euro figures remain forbidden everywhere else.
        _outside_gallery = outside_grid(s.encode()).decode()
        need("€" not in visible_text(_outside_gallery) and "&euro;" not in _outside_gallery,
             "L3 %s shows a euro price outside its generated gallery" % name)
    elif name == OPP.COMMISSIONS:
        # Commissions price guide (growth round 2, 27 Nov 2026): euro figures only inside the generated artist list, which
        # L19 proves is exactly OPP.update() of the published galleries (each artist's available-work price range);
        # outside that region the page, like every other page, carries no euro figure.
        try:
            need("€" not in visible_text(OPP.outside(s)) and "&euro;" not in OPP.outside(s), "L3 %s shows a euro price outside its generated list" % name)
        except ValueError as e:
            need(False, "L3 " + str(e))
    elif name not in SEO.GENERATED_PATHS:
        need("€" not in vt and "&euro;" not in s, "L3 %s shows a euro price" % name)
    else:
        try:
            need(C.update(s, name, SEO.public_packages(SITE)) == s, "L3 %s has stale or unapproved collection content" % name)
            # Original art under €500 (growth package, 27 Nov 2026): that page alone may name its fixed threshold
            # (C.UNDER_LABEL, i.e. C.UNDER_EUR) outside the collection; any other euro figure there is still refused.
            _outside_vt = visible_text(outside_governed_why_buy(C.outside(s), name))
            if name == "original-art-under-500/index.html" and C.UNDER_LABEL == "€%d" % C.UNDER_EUR:
                _outside_vt = _outside_vt.replace(C.UNDER_LABEL, "")
            # Growth 3 (28 Nov 2026): the same narrow exception for the under-€1,000 page, declared in C.PRICE_LABELS. Only
            # that page's own threshold, and only while the label is exactly the euro-formatted threshold.
            _lbl = getattr(C, "PRICE_LABELS", {}).get(name)
            if name == "original-art-under-1000/index.html" and _lbl and _lbl[0] == "€{:,}".format(_lbl[1]) == "€1,000":
                _outside_vt = _outside_vt.replace(_lbl[0], "")
            need("€" not in _outside_vt, "L3 %s has an ungoverned price outside its collection" % name)
        except ValueError as e:
            need(False, "L3 " + str(e))
    need(not re.search(r"example price|demonstration|fictional", vt, re.I), "L3 %s uses demonstration wording" % name)
    # L4
    if name == "index.html":
        vt = visible_text(outside_governed_why_buy(s, name).replace(KLARNA_APR_DISCLOSURE, "", 1))
    vt4 = re.sub(r"\b100% (?:free\b|of your artwork sales\b)", " ", vt, flags=re.I)
    s4 = s
    if name == "join.html":   # the standard Gallery Artist terms, in the approved wording only (founder, 13-14 Nov 2026)
        for _m in APPROVED_15_MARKUP:
            s4 = s4.replace(_m, " ")
        vt4 = visible_text(s4)
        vt4 = re.sub(r"\b100% (?:free\b|of your artwork sales\b)", " ", vt4, flags=re.I)
        for _t in APPROVED_15_TEXT:
            vt4 = vt4.replace(_t, " ")
    need(not re.search(r"\d+(?:\.\d+)?\s?(?:%|per\s?cent)", vt4, re.I), "L4 %s shows a percentage" % name)
    need(not re.search(r"commission (?:rate )?of|\d+\s?(?:%|per\s?cent)\s+commission", vt4, re.I), "L4 %s states a commission rate" % name)
    # L5
    indexable = SEO.indexable(name, launch)
    if indexable:
        canon = SEO.canonical(name)
        need(s.count('<meta name="robots" content="index, follow">') == 1 and 'noindex' not in re.sub(r'<!--.*?-->', '', s.split('</head>')[0], flags=re.S)
             and re.findall(r'<link rel="canonical" href="([^"]+)"', s) == [canon],
             "L5 %s is switched indexable but lacks exact index/canonical" % name)
    else:
        need('<meta name="robots" content="noindex, follow">' in s and 'rel="canonical"' not in s,
             "L5 %s must be exactly 'noindex, follow' with no canonical until its switch is approved" % name)
    # L6
    need('class="pa-proto"' not in s, "L6 %s carries a development banner (removed by founder approval, 29 Oct 2026)" % name)
    # L7
    need(not re.search(r"<form[^>]*\saction=", s), "L7 %s has a form action" % name)
    # The ONE permitted upload (founder approval of development, 29 Oct 2026): artwork images on the Founding 25 form,
    # JPG/PNG/WebP only, sent only to the approved route's /image address.
    F25_FILE = '<input id="f25-images" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-f25-file>'
    s7 = s.replace(F25_FILE, "", 1) if name == "founding-25.html" else s.replace(AP_FILE, "", 1) if (name == "join.html" and GA_OPEN) else s
    need(not re.search(r'type="file"|name="(?:address|eircode|phone|dob|date_of_birth)"', s7), "L7 %s asks for an upload (other than artwork images), address, phone or date of birth" % name)
    ep_ok = s.replace('data-endpoint="%s"' % ENDPOINT, "").replace('data-image-endpoint="%s/image"' % ENDPOINT, "") if ENDPOINT else s
    if name == "join.html" and GA_OPEN and GA_EP:
        ep_ok = ep_ok.replace('data-endpoint="%s"' % GA_EP, "", 1).replace('data-image-endpoint="%s/image"' % GA_EP, "", 1)
    # The one approved plain LINK to a workers.dev address (founder decision 17 Nov 2026): the PlotArt Studio, behind its own
    # sign-in, from the footer and the For artists page. Exactly this href, never a form or data endpoint.
    ep_ok = ep_ok.replace('href="https://plotart-studio.colin-a41.workers.dev/"', "")
    need(not re.search(r"workers\.dev|airtable", ep_ok), "L7 %s references a live endpoint outside the approved form" % name)

home = open(os.path.join(PA, "index.html"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "index.html")) else ""
# Design standard (founder approval 29 Nov 2026): the homepage is the entrance, not another gallery. Its only artwork is the
# Contemporary panel's image, which is the first work of the Studio-curated opening on gallery/ (and any authorised
# entrance artwork of a gallery in preparation); no founder painting, illustration, campaign or interior is shown.
_open_w = GX.opening_work(SITE, "contemporary")
# Homepage feature cards (founder briefs 18 Dec 2026): their images are exactly the approved ones builder HOME_FEATURES names
# (the hire catalogue work, shown uncropped; the Services feature is text-only pending permission), and are counted apart from the
# gallery artwork below; L21 checks the cards' place, links and words.
_hf_block = re.search(r'<ul class="pa-hf-list[^"]*"[^>]*>.*?</ul>', home, re.S)
_hf_imgs = re.findall(r"<img\b[^>]*>", _hf_block.group(0)) if _hf_block else []
_hf_want = [m.group(0) for f in GX.HOME_FEATURES if f[0] == "art_for_hire_page" and SEO.switches().get(f[0]) is True for m in re.finditer(r"<img\b[^>]*>", f[6])]
# Until the provider grants are extended, the category cards must contain no photographs.
if SERVICES_ON:
    _sv_doc = open(os.path.join(PA, SERVICES_PAGE), encoding="utf-8").read()
    _sv_features = re.search(r'<nav class="pa-sv3-cards"[^>]*>.*?</nav>', _sv_doc, re.S)
    need(bool(_sv_features) and not re.search(r"<(?:img|picture|source)\b", _sv_features.group(0), re.I), "L6 Services feature cards must be text-only pending wider image permission")
need(_hf_imgs == _hf_want, "L6 the homepage feature cards must show only their approved images (founder briefs 18 Dec 2026)")
_home_wo_hf = home.replace(_hf_block.group(0), "") if _hf_block else home
_home_imgs = [i for i in re.findall(r"<img\b[^>]*>", _home_wo_hf) if 'class="pa-logo"' not in i and 'class="pa-pn-p"' not in i and "plotart-logo-stacked.svg" not in i]
# Phase E (29 Nov 2026): an OPEN Spaces or Being panel adds exactly one image, the first work of its own curated opening (L21)
_open_more = [GX.opening_work(SITE, _k) for _k in ("spaces", "being", "everyday") if SHELL.gallery_state(_k) == "open" and GX.opening_work(SITE, _k)]
need(_open_w is not None and len(_home_imgs) == 1 + GX_ART_COUNT + len(_open_more) and ('src="%s"' % _open_w[0]) in _home_imgs[0]
     and all(any(('src="%s"' % _w[0]) in _i for _i in _home_imgs[1:]) for _w in _open_more)
     and not any(x in home for x in HERO_IMAGES | CAMPAIGN_IMAGES | {LG_IMAGE, "mg-hero-colin-macaulay", "dfb125ba9dd7cd87"}),
     "L6 the homepage's only artwork must be the first work of the Contemporary gallery's curated opening (design standard, 29 Nov 2026)")
need("pa-home-featured" not in home and "pa-home-feat" not in home and "plotart-home.css" not in home and "data-pa-home-item" not in home
     and "Available now" not in visible_text(home) and "Selected works" not in visible_text(home),
     "L6 the homepage carries a selected or featured works section (none: the galleries are the collection, 29 Nov 2026)")
LG_CAP = "Original artwork by Colin MacAulay. The room is an AI-generated interior visualisation for PlotArt, not a real home."
_lgs = open(os.path.join(PA, "living-gallery.html"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "living-gallery.html")) else ""
need(_lgs.count(LG_IMAGE) == 1 and LG_CAP in visible_text(_lgs) and "AI-generated illustration" in visible_text(_lgs),
     "L6 living-gallery.html must show the Living Gallery visualisation once, credited and labelled as an AI-generated illustration")
# Three galleries (24 Nov 2026): the gallery entrances replaced the hero; the founder's painting is now the Contemporary Art
# entrance and must still carry no AI-image label.
_hero = re.search(r'<section class="pa-gx[^"]*".*?</section>', home, re.S)
need(_hero is not None and not re.search(r"(?i)AI-generated|conceptual image|illustration", visible_text(_hero.group(0))), "L6 the homepage gallery panels carry an illustration or AI-image label (they show artists' own work only)")
need(not re.search(r'pa-vg-card|pa-vg-grid|pa-vg-count|galleries reserved|waiting for their artists', home), "L6 the homepage shows empty gallery slots or counters (removed, 29 Oct 2026)")
# The application link is required only while applications are open. The state is read here directly: STATE itself is
# defined with L8 below, and this line raised a NameError in every state but "open" (found closing Founding 25, 13 Nov 2026).
need('href="gallery/"' in home and ('href="founding-25.html#apply"' in home or launch.get("f25_application_state") != "open"), "L6 the homepage must link to the Virtual Gallery and, while applications are open, the Founding 25 application")
OPEN = launch.get("galleries_open") is True     # the gallery opening switch (Phase 3, founder-controlled; L15)
OPEN_FINE = "Artworks in PlotArt galleries are offered by their artists: PlotArt introduces buyers; the artist is the seller."
need(("No artwork is currently available through PlotArt." in visible_text(home)) if not OPEN else (OPEN_FINE in visible_text(home)),
     "L6 the homepage must state availability for the current state (galleries %s)" % ("open" if OPEN else "not open"))
# Founder decision 29 Oct 2026: the introduction is the approved lede, and availability is stated by the
# Virtual Gallery line and the footer (the "Where PlotArt is now" panel was removed).
# Three galleries (founder decisions 24 Nov 2026): the homepage has one heading, "A new home for Irish art.", directly above
# the gallery entrances, and no introductory label or lede (the earlier introduction was retired with the hero). Since 28 Nov
# 2026 the founder's curatorial statement introduces the entrances (build-plotart-galleries.py; checked by L21).
need(re.findall(r"<h1\b[^>]*>(.*?)</h1>", home, re.S) == ["A new home for Irish art."] and "Three curated galleries" not in visible_text(home),
     "L6 the homepage heading must be exactly 'A new home for Irish art.' with no added label")
need(len(demo_names) > 0 or not os.path.exists(cat_path), "L3 demonstration names could not be read")

# L3 on a release branch: the prototype data is never published, so demonstration names
# cannot be read there. --manifest FILE pins every published PlotArt file to the SHA-256
# of the build that passed L1-L10 WITH the names (on the development branch).
if "--manifest" in sys.argv:
    import hashlib
    man = json.load(open(sys.argv[sys.argv.index("--manifest") + 1], encoding="utf-8"))
    # Artist gallery files are published by the content-only pipeline and verified by L14 (provenance fingerprints),
    # so the manifest pins every OTHER PlotArt file: code, styles and the launch pages.
    need(set(man["files"]) == found - ARTIST_FILES - REDIRECT_FILES, "L3 manifest lists %s, plotart/ holds %s" % (sorted(man["files"]), sorted(found - ARTIST_FILES - REDIRECT_FILES)))
    # The Virtual Gallery's collection grid changes as galleries are published (content-only releases); everything
    # OUTSIDE the grid stays pinned by "outside_grid" (the grid itself is checked by L11 and L14).
    for rel, sha in man["files"].items():
        fp = os.path.join(PA, rel)
        raw = open(fp, "rb").read() if os.path.exists(fp) else None
        got = hashlib.sha256(raw).hexdigest() if raw is not None else None
        og = man.get("outside_grid", {}).get(rel)
        oh = man.get("outside_hire_catalogue", {}).get(rel)
        guide_pin = man.get("outside_search_content", {}).get(rel)
        guide_ok = False
        if guide_pin is not None and raw is not None and rel in SEO.GENERATED_PATHS:
            try:
                guide_ok = hashlib.sha256(C.outside(raw.decode()).encode()).hexdigest() == guide_pin
            except ValueError:
                pass
        # the artist opportunity lists (16 Nov 2026): outside their generated region (and, on the Art for Hire page, outside
        # the works catalogue too) the four pages are pinned by "outside_opportunity_lists"; the lists are checked by L19
        # Featured Artists (17 Nov 2026): the Artists' Gallery page's "outside_grid" pin covers everything outside BOTH of its
        # generated regions (the collection and Featured Artists); the homepage has no generated region any more and is
        # pinned in full. A page that matches its full pin must also match its outside-the-regions pin (no stale pin).
        need("outside_home_featured" not in man, "L3 the manifest still pins a homepage featured region (moved to the Artists' Gallery)")
        need(og is None or raw is None or got != sha or hashlib.sha256(outside_grid(raw)).hexdigest() == og,
             "L3 %s: its outside_grid pin is stale (re-pin it with the page)" % rel)
        oo, opp_ok = man.get("outside_opportunity_lists", {}).get(rel), False
        if oo is not None and raw is not None and rel in OPP.PAGES:
            try:
                blank = OPP.outside(raw.decode()).encode()
                opp_ok = hashlib.sha256(outside_hire(blank) if rel == HIRE_PAGE else blank).hexdigest() == oo
            except ValueError:
                pass
        # a page that matches its full pin must also match its outside-the-lists pin, so a re-pin of the page can never
        # leave the lists pin stale (found 16 Nov 2026: 43930cd re-pinned living-gallery.html only, which would have
        # refused the first Living Gallery listing at publish time)
        need(oo is None or raw is None or got != sha or opp_ok,
             "L3 %s: its outside_opportunity_lists pin is stale (re-pin it with the page)" % rel)
        need(got == sha or guide_ok or opp_ok or (og is not None and raw is not None and hashlib.sha256(outside_grid(raw)).hexdigest() == og)
             or (oh is not None and raw is not None and hashlib.sha256(outside_hire(raw)).hexdigest() == oh),
             "L3 %s differs from the verified build (manifest)" % rel)
elif not os.path.exists(cat_path):
    need(False, "L3 no demonstration data and no --manifest: content cannot be verified")

# L8-L10 · application state and wording
STATES = ("not_open", "configured_closed", "open", "paused", "closed")
STATE = launch.get("f25_application_state")
need(STATE in STATES, "L8 f25_application_state is missing or not one of %s" % ", ".join(STATES))
LINE = {"open": "Applications are open.", "paused": "Applications are paused at the moment.", "closed": "Applications have closed."}.get(STATE, "Applications are not yet open.")
DESC = "PlotArt will select up to 25 artists based or working in Ireland for a free first-year gallery. " + \
       {"open": "Applications are open.", "paused": "Applications are paused at the moment.", "closed": "Applications have closed."}.get(STATE, "Applications are not yet open.")
# The programme has concluded (founder direction 28 Nov 2026): with applications closed, the page is a historical record and
# its description says so, exactly. The other states keep their wording.
F25_CONCLUDED_DESC = ("The Founding 25 programme, which opened the PlotArt Artists’ Gallery in 2026, has concluded. "
                      "Current information for artists is on the For Artists page.")
F25_TITLE = "The Founding 25 | PlotArt" if STATE == "closed" else "Founding 25: Free First-Year Artist Galleries | PlotArt"
if STATE == "closed":
    DESC = F25_CONCLUDED_DESC
f25p = os.path.join(PA, "founding-25.html")
f25 = open(f25p, encoding="utf-8").read() if os.path.exists(f25p) else ""
f25v = visible_text(f25)
m = re.search(r'<meta name="description" content="([^"]*)">', f25)
need(m is not None and html.unescape(m.group(1)) == DESC, "L8 the Founding 25 description is not the %s wording" % STATE)
_badge = re.findall(r'<span class="pa-open-badge[^"]*">([^<]*)</span>', home)
# Since Join PlotArt (13 Nov 2026) the homepage band is the artist-application band and its badge follows
# gallery_application_state (L18); the Founding 25 state is then shown only on the Founding 25 page.
_HOME_STATE = "open" if GA_OPEN else STATE        # closed recruitment: the homepage keeps the closed Founding 25 band
_HOME_LINE = {"open": "Applications are open.", "paused": "Applications are paused at the moment.", "closed": "Applications have closed."}.get(_HOME_STATE, "Applications are not yet open.")
# design standard (29 Nov 2026): while submissions are open the homepage carries one understated line and no badge
need((len(_badge) == 0) if GA_OPEN else (len(_badge) == 1 and html.unescape(_badge[0]) == ("Applications open" if _HOME_STATE == "open" else _HOME_LINE)), "L8 the homepage badge is not the %s wording" % _HOME_STATE)
for other in {"Applications are open.", "Applications are paused at the moment.", "Applications have closed.", "Applications are not yet open."} - {_HOME_LINE}:
    need(other not in visible_text(home), "L8 the homepage shows another state's line: %s" % other)
if STATE == "open":
    need(ENDPOINT is not None and f25.count("<form") == 1 and ('data-f25-form data-endpoint="%s"' % ENDPOINT) in f25, "L9 open: exactly one live form posting to the approved route")
else:
    need("<form" not in f25, "L9 %s: the Founding 25 page must have no form" % STATE)
    need("f25-apply.js" not in f25 and not os.path.exists(os.path.join(PA, "assets", "f25-apply.js")), "L9 %s: no application script" % STATE)
    need("Apply to become a Founding Artist" not in f25v, "L9 %s: no 'Apply to become a Founding Artist' call to action" % STATE)
    need("Applications are open" not in f25v + visible_text(home), "L9 %s: nothing may say applications are open" % STATE)   # the homepage badge reads "Applications open"
    if STATE in ("not_open", "configured_closed"):
        need("Applications are not yet open." in f25v, "L9 %s: the Founding 25 page must say 'Applications are not yet open.'" % STATE)
    for name in PAGES:
        p = os.path.join(PA, name)
        if os.path.exists(p):
            s = open(p, encoding="utf-8").read()
            vt = visible_text(s) + " " + " ".join(re.findall(r'<meta (?:name|property)="[^"]*" content="([^"]*)"', s))
            # "opens on/in" counts only when a date or a time follows ("opens in March", "opens in a few weeks"): the private
            # invitation page's "it opens in the PlotArt Artists' Gallery" names a place, not a date (13 Nov 2026).
            # "New work coming soon" is the approved empty state of a gallery whose artist has withdrawn every work (founder
            # decision 1 Nov 2026); it is about artwork, not applications, so it is set aside here. Without this, closing
            # applications would make the content pipeline refuse a live withdrawal (found by the journey proof, 13 Nov 2026).
            vt = vt.replace("New work coming soon", " ")
            need(not re.search(r"\b(?:open(?:ing)? soon|coming soon|opens? (?:on|in) (?:the )?(?:\d|early|mid|late|spring|summer|autumn|winter|a few|the (?:coming|next|new) |(?:January|February|March|April|May|June|July|August|September|October|November|December)\b|(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b|(?:next|this) )|from (?:January|February|March|April|May|June|July|August|September|October|November|December))", vt, re.I),
                 "L9 %s: %s implies an opening date" % (STATE, name))
            need(not re.search(r"\b(?:are|is) (?:still )?being reviewed\b|already received", vt, re.I), "L9 %s: %s says applications are being reviewed" % (STATE, name))
            if not (name == "join.html" and GA_OPEN):   # Join PlotArt has its own state (L18)
                need("Applications are open" not in vt, "L9 %s: %s says applications are open" % (STATE, name))
for name in PAGES:
    p = os.path.join(PA, name)
    if not os.path.exists(p):
        continue
    s = open(p, encoding="utf-8").read(); vt = visible_text(s)
    need(("No artwork is currently available through PlotArt." in vt) if not OPEN else (OPEN_FINE in vt and "No artwork is currently available" not in vt),
         "L10 %s must state availability for the current state (galleries %s)" % (name, "open" if OPEN else "not open"))
    need(not OPEN or "room view" not in vt, "L15 %s still promises a room view (the gallery opening removes that promise)" % name)
    need(not re.search(r"no artwork is for sale|nothing is for sale", vt, re.I), "L10 %s uses the unqualified 'not for sale' wording" % name)
    need("Prototype" not in vt and "prototype" not in vt, "L10 %s says Prototype" % name)
need(("<title>%s</title>" % F25_TITLE) in f25, "L10 the Founding 25 title is not the approved one")
if STATE == "closed":   # the concluded programme (28 Nov 2026): said near the top, the founding entitlements kept, artists pointed to For Artists
    need("The Founding 25 programme has concluded." in f25v and "Founding Artists’ terms, founding-year entitlements and the Founding Artist badge continue as agreed." in f25v
         and 'href="for-artists.html">For Artists</a>' in f25, "L10 the concluded Founding 25 page must say it has concluded, keep the founding entitlements and point to For Artists")
# No Founding Artist may be presented as already selected (founder and SEO workstream,
# 27 Oct 2026). The one approved sentence that names "the selected Founding Artists" also
# says plainly that none has been selected; it is removed before the claim check.
GALLERIES_LINE = "Artist galleries. Planned for the selected Founding Artists. No artists have been selected, and no galleries are published yet."
for name in PAGES:
    p = os.path.join(PA, name)
    if os.path.exists(p):
        vt = re.sub(r"\s+", " ", visible_text(open(p, encoding="utf-8").read())).replace(GALLERIES_LINE, " ")
        need(not re.search(r"\bour Founding Artists?\b|\b(?:selected|chosen|confirmed|current|existing) Founding Artists?\b|Founding Artists? (?:include|are now|have joined|already)", vt, re.I),
             "L10 %s presents Founding Artists as already selected" % name)
need("Where PlotArt is now" not in visible_text(home), "L10 the homepage status panel was removed (founder decision 29 Oct 2026)")
lg = open(os.path.join(PA, "living-gallery.html"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "living-gallery.html")) else ""
# Consolidated brief (29 Oct 2026): positive, but truthful. The Living Gallery is presented as an emerging
# initiative; nothing may claim that homes, installations, listings or sales already exist.
need("an emerging PlotArt initiative" in visible_text(lg), "L10 the Living Gallery must be presented as an emerging PlotArt initiative")
need(not re.search(r"homes (?:are|now) (?:hosting|taking part)|now hosting|available to buy|buy now|currently on display|installations? (?:is|are) live", visible_text(lg), re.I),
     "L10 the Living Gallery claims homes, installations or sales that do not exist")

# L11 · the Virtual Gallery, published empty (founder decision 28 Oct 2026)
VG_EMPTY = "No artists have been selected, and no galleries are published yet."
VG_SLOT = "Founding Artist gallery Gallery %02d Awaiting its artist"
vgp = os.path.join(PA, "gallery", "index.html")
vg = open(vgp, encoding="utf-8").read() if os.path.exists(vgp) else ""
need(bool(vg), "L11 the Virtual Gallery page plotart/gallery/index.html is missing")
if vg:
    vgv = re.sub(r"\s+", " ", visible_text(vg))
    # Consolidated brief (29 Oct 2026): 25 initial gallery spaces, the collection's centrepiece. A space is
    # never a link and carries no name, image, place or availability; no Founding 25 promotion on this page.
    # Gallery order (founder decision 31 Oct 2026): the founder places artists in positions 01-25 and may reserve a
    # position. Item N of the grid (N <= 25) is position N: a published artist's card, or space N (its number, or its
    # number and RESERVED). Cards beyond the 25 positions follow. A space never links, shows an image or names anyone.
    # Direction C2 (founder approval 5 Nov 2026): between the two markers, the open galleries hang as works (one per
    # published gallery, in position order, then any without a position), followed by the index of the twenty-five
    # founding positions. Position N of the index is: the published artist placed there (number, name, link to that
    # gallery), or its number and exactly one of Reserved / In preparation / Available -- never a name, link or image.
    _ra, _rb = vg.find(VG_BEGIN.decode()), vg.find(VG_END.decode())
    _region = vg[_ra:_rb] if (vg.count(VG_BEGIN.decode()) == 1 and vg.count(VG_END.decode()) == 1 and 0 <= _ra < _rb) else ""
    need(bool(_region), "L11 the Virtual Gallery collection region (pa-vg-collection markers) is missing or duplicated")
    # One curated gallery (founder approval 26 Nov 2026): below the opening row, "Explore the Gallery" introduces every
    # other artist with the editorial card (artwork, title and year, photo credit, name, practice and public location,
    # a concise process introduction, selected-work price or display status, View Gallery), in the founder's order, each
    # artist ONCE across the opening row and the cards. No position numbers or Founding positions index.
    _gl = re.search(r'\n  <ol class="pa-fa-list pa-gl n-([123])" aria-label="Artists in the gallery">(.*?)\n  </ol>', _region, re.S)
    _items = re.findall(r'\n    <li class="pa-fa-item( is-textonly)?" data-pa-curated="([a-z0-9-]+):([a-z0-9]+)"[^>]*>(.*?)</li>', _gl.group(2), re.S) if _gl else []
    need(not _gl or len(re.findall(r"<li\b", _gl.group(2))) == len(_items), "L11 the gallery holds something other than artist cards")
    need(not re.search(r'pa-vgc-n\b|<span class="pa-vgc-sr">Position|data-pa-position', _region),
         "L11 the gallery shows or carries position numbers again (removed 23 Nov 2026; the founder's arrangement orders it)")
    _cards, _bad_work, _textonly = [], [], 0
    for _to, _sl, _ch, _w in _items:
        _cards.append(_sl)
        _imgs = re.findall(r"<img\b[^>]*>", _w)
        _own = re.compile(r"\.\./artists/%s/img/[a-z0-9-]+\.webp" % re.escape(_sl))
        _urls = []
        for t in _imgs:
            _src = re.search(r'\ssrc="([^"]*)"', t); _set = re.search(r'\ssrcset="([^"]*)"', t)
            _urls += [_src.group(1) if _src else ""] + ([x.strip().split(" ")[0] for x in _set.group(1).split(",")] if _set else [])
        _links = re.findall(r'href="([^"]*)"', _w)
        _textonly += bool(_to)
        if len(_imgs) != (0 if _to else 1) or not all(_own.fullmatch(u) for u in _urls) \
                or not _links or not all(re.fullmatch(r"\.\./artists/%s/(?:[a-z0-9-]+\.html)?" % re.escape(_sl), h) for h in _links):
            _bad_work.append(_sl)
    need(_gl is not None or not GALLERY_SLUGS, "L11 the gallery has published artists but no artist cards")
    need(not _gl or int(_gl.group(1)) == min(len(_items), 3), "L11 the gallery's size class does not match the number of cards")
    need(not _bad_work, "L11 an artist card is malformed, links elsewhere or shows another artist's image (%s)" % _bad_work)
    need(not re.search(r'pa-vgc-(index|plan|pos|line|key)\b|vgIdxH', vg) and "Founding positions" not in vgv
         and not re.search(r"\b(twenty-five|25) (numbered )?positions\b", vgv, re.I),
         "L11 the Artists' Gallery shows the founding positions index again (removed from public view 21 Nov 2026)")
    need("pa-vgc-count" not in vg and not re.search(r"\d+ of 25 galleries", vgv), "L11 the Artists' Gallery still shows the 25-gallery counter")
    need(OPEN or not _cards, "L15 an artist gallery is published but the gallery opening switch is off")
    # gallery membership is authoritative (founder approval 29 Nov 2026): every recorded Contemporary member who is published
    # appears exactly once (opening row, then cards; an empty opening place is held), and NO ONE ELSE; every published artist
    # is recorded either as a member or as verified not a member (no unverified artist can slip in). A page without the
    # record is the earlier page, before the first verified publication: every published artist then appears once.
    try:
        _arr = FEAT.arrangement_in(vg)
        _opening = [x["artist"] for x in _arr["opening"]]; _held = _arr["held"]; _mem = _arr["members"]; _out = _arr["outside"]
    except ValueError:
        _opening, _held, _mem, _out = [], [], None, []
        need(False, "L11 the Contemporary gallery's opening row or collection region is missing or duplicated")
    _all = _opening + _cards
    _want = sorted(GALLERY_SLUGS) if _mem is None else sorted(set(_mem) & set(GALLERY_SLUGS))
    need(len(set(_all)) == len(_all) and sorted(set(_all) | set(_held)) == _want and not set(_held) & set(_all),
         "L11 the gallery must introduce every published Contemporary member exactly once and no one else (opening %s, cards %s, held %s, members %s, galleries %s)"
         % (_opening, _cards, _held, _mem, GALLERY_SLUGS))
    if _mem is not None:
        need(not set(_mem) & set(_out) and set(GALLERY_SLUGS) <= set(_mem) | set(_out),
             "L11 every published artist must be recorded as a verified Contemporary member or as verified not a member (unverified: %s)"
             % sorted(set(GALLERY_SLUGS) - set(_mem) - set(_out)))
        _nonm = sorted(set(GALLERY_SLUGS) - set(_mem))
        need(not _nonm or not re.search(r'href="\.\./artists/(%s)/' % "|".join(map(re.escape, _nonm)), vg.split("<main", 1)[-1].split("</main>")[0]),
             "L11 the Contemporary gallery links to an artist who is not a Contemporary member")
    try:
        _vg_nf = FEAT.outside(vg)
    except ValueError:
        _vg_nf = vg
    _vgm = _vg_nf.split("<main", 1)[-1].split("</main>")[0]; _vgmv = re.sub(r"\s+", " ", visible_text(_vgm))
    need("founding-25.html" not in _vgm and "Founding 25" not in _vgmv and "Artist first" not in _vgmv, "L11 the Virtual Gallery carries Founding 25 promotion or an 'Artist first' section")
    # one unified gallery (founder refinement 26 Nov 2026): no second heading after the opening row
    need('id="vgColH"' not in vg and "Explore the Gallery" not in vgv and "Explore More Artists" not in vgv and "Artists in Focus" not in vgv and "twenty-five galleries" not in vgv,
         "L11 the gallery carries a second heading after the opening row (removed 26 Nov 2026; Artists in Focus retired)")
    _vgall = vg.split("<main", 1)[-1].split("</main>")[0]
    _shown_items = re.findall(r'<li class="pa-(?:op|fa)-item[^>]*>(.*?)</li>', _vgall, re.S)
    need(_shown_items and all(len(re.findall(r'class="pa-fa-price"', x)) == 1 for x in _shown_items),
         "L11 every gallery artwork must show exactly one public price or honest display status")
    need(not re.search(r"\bcm\b", re.sub(r"\s+", " ", visible_text(_vgall)), re.I),
         "L11 the gallery overview shows artwork dimensions (they stay in the artist's gallery)")
    _vgimgs = re.findall(r"<img\b[^>]*>", _vgm)
    # A published gallery with no works on show keeps its place with the empty state and no picture (founder decision
    # 1 Nov 2026): one picture per open gallery, except those. Every picture is a published artist's own work image.
    need(not re.search(r"<picture\b|<svg\b|background-image|url\(", _vgm) and len(_vgimgs) == len(_cards) - _textonly and
         all(re.search(r'src="\.\./artists/(%s)/img/[a-z0-9-]+\.webp"' % "|".join(map(re.escape, GALLERY_SLUGS or ["-"])), t) for t in _vgimgs),
         "L11 the Virtual Gallery shows an image other than a published artist's own work image")
    # (artwork titles in the cards' credit lines are the artists' own titles and may carry quotation marks)
    need(not re.search(r"testimonial|“|”|\bsaid\b", visible_text(re.sub(r"<figcaption\b.*?</figcaption>", " ", _vgm, flags=re.S)), re.I), "L11 the Virtual Gallery carries a quotation or testimonial")
    # search title changed by the founder for the three-gallery Phase A (24 Nov 2026), and again in the SEO and analytics
    # package (founder approval 26 Nov 2026, section 2.4), and once more (founder approval 1 Dec 2026: "Abstract" removed so the
    # page no longer competes with the abstract guide; wording from the gallery's own line); the address is unchanged
    need("<title>Irish Contemporary Art for Sale | PlotArt</title>" in vg and vg.count("Irish Contemporary Art for Sale | PlotArt") == 3,
         "L11 the Contemporary Art gallery's search title (title, og:title, twitter:title) is not the approved one")
smp = os.path.join(SITE, "sitemap.xml")
if os.path.exists(smp):
    _sm = re.findall(r"<loc>([^<]*plotart[^<]*)</loc>", open(smp, encoding="utf-8").read())
    _packages = SEO.public_packages(SITE)
    _want_sm = [SEO.canonical(p) for p in SEO.sitemap_paths(_packages, launch)] + ([MG_URL] if launch.get("mobile_gallery_indexable") is True else [])
    if launch.get("plotart_domain_sitemap") is True:
        # Domain cutover B1 (5 Dec 2026): PlotArt is listed only in https://plotart.ie/sitemap.xml. PlotNua's sitemap must
        # list no PlotArt address, and plotart.ie's sitemap, built by plotart_site_build.plotart_sitemap from these same
        # switches and the hand-listed rows, must list exactly the approved indexable pages (re-addressed to plotart.ie).
        import plotart_site_build as PSB
        need(not _sm, "L11 PlotNua's sitemap still lists a PlotArt address after the domain cutover")
        _pa_xml, _ = PSB.plotart_sitemap(SITE, "live")
        _pa_sm = re.findall(r"<loc>([^<]*)</loc>", _pa_xml)
        _pa_want = [PSB.ABS_OLD.sub(PSB.NEW, u).replace(PSB.NEW + "/gallery/", PSB.NEW + "/contemporary/")
                    for u in _want_sm]
        need(len(_pa_sm) == len(set(_pa_sm)) and sorted(_pa_sm) == sorted(_pa_want),
             "L11 plotart.ie's sitemap must list exactly the approved indexable PlotArt pages, no drafts or withdrawn works")
    else:
        need(len(_sm) == len(set(_sm)) and sorted(_sm) == sorted(_want_sm),
             "L11 sitemap must list exactly the approved indexable PlotArt pages, no drafts or withdrawn works")
    _xml = open(smp, encoding="utf-8").read()
    try:
        need(SEO.update_sitemap(_xml, _packages, launch) == _xml, "L11 generated PlotArt sitemap region is stale")
    except ValueError as e:
        need(False, "L11 " + str(e))
    _az = re.search(r'<nav class="pa-vgc-az" aria-labelledby="vgAzH">(.*?)</nav>', vg, re.S)
    _azlinks = re.findall(r'<a href="../artists/([a-z0-9-]+)/" data-pa-track="vg_artist_az">([^<]+)</a>', _az.group(1)) if _az else []
    _azwant = [(p["artist"]["slug"], html.escape(p["artist"]["display_name"], quote=True))
               for p in sorted(_packages, key=lambda p: (p["artist"]["display_name"].casefold(), p["artist"]["slug"]))]
    need(_az is None, "L11 the gallery carries an Artists A–Z list (removed: every artist appears once above, design standard 29 Nov 2026)")
# Three galleries (24 Nov 2026): the Artists' Gallery and Mobile Gallery pills became the one Galleries menu, which must sit
# straight after Discover PlotArt and be exactly the shell's (checked below, with its current link).
# Mobile Gallery is its own pill again, straight after the Galleries menu and before Living Gallery and Art for Hire, the order
# of the homepage's Beyond the Gallery tiles (founder decisions, 25 Nov 2026).
NAV_WANT = ["Discover PlotArt", "Mobile Gallery", "PlotNua ↗"]   # Host Art retired from navigation (founder, 3 Dec 2026)
if HIRE_ON:
    NAV_WANT.insert(3, "Art for Hire")                                                    # the fourth gallery tab (3B-6)
if SERVICES_ON:
    NAV_WANT.insert(len(NAV_WANT) - 1, "Services")                                        # Art Services & Providers (19 Nov 2026)
NAV_CURRENT = {"index.html": "Discover PlotArt", "gallery/index.html": None, "living-gallery.html": None, "founding-25.html": None, "invitation.html": None, "about.html": None,
               "mobile-gallery/index.html": "Mobile Gallery", "mobile-gallery/gallery.html": "Mobile Gallery", "spaces/index.html": None, "being/index.html": None, "everyday/index.html": None}
# the page each Galleries menu link is current on (the menu itself is then marked as the current section)
DD_CURRENT = {"gallery/index.html": "contemporary", "spaces/index.html": "spaces", "being/index.html": "being", "everyday/index.html": "everyday"}
NAV_CURRENT.update({p: None for p in SEO.GENERATED_PATHS + SEO.EDITORIAL_PATHS + SEO.TOOL_PATHS if p not in SEO.HOME_PATHS})   # the homepage stays 'Discover PlotArt' (Sprint 1)
NAV_CURRENT.update({"join.html": None, "curatorial-policy.html": None})
NAV_CURRENT[HIRE_PAGE] = SHELL.BUSINESS_LABEL
NAV_CURRENT[SERVICES_PAGE] = "Services"
# Design standard (founder approval 29 Nov 2026): every page carries the ONE standard header (plotart_shell.std_header):
# logo (home) · Contemporary · Spaces · Being · Everyday · Art for Hire, the PlotNua link and Artist login; L24 checks every page.
# (Host Art retired from navigation and footer, founder 3 Dec 2026 17:43.)
for name in PAGES + ([HIRE_PAGE] if HIRE_ON else []):
    p = os.path.join(PA, name)
    if os.path.exists(p):
        s = open(p, encoding="utf-8").read()
        head = re.search(r'<header class="pa-head[^"]*">.*?</header>', s, re.S)
        _depth = name.count("/")
        try:
            _want = SHELL.std_header("../" * _depth, "../" * (_depth + 1), CHROME.current_for(name), HIRE_ON)
        except ValueError as _e:          # a gallery state the shell refuses (L21 reports it)
            _want = None
            need(False, "L11 " + str(_e))
        need(head is not None and head.group(0) == _want, "L11 %s does not carry the standard PlotArt header" % name)
        _labels = [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in re.findall(r'<a class="pa-nav-[gc]"[^>]*>(.*?)</a>', head.group(0) if head else "")]
        # Art Services (founder brief 17 Dec 2026, "Improve Art Services visibility"): the one exception to "Services belongs
        # in the footer": exactly "Art Services", straight after Art for Business, and only while services_page is on.
        need(_labels == ["Contemporary", "Spaces", "Being", "Everyday"] + ([SHELL.BUSINESS_LABEL] if HIRE_ON else [])
             + ([SHELL.NAV_SERVICES[2]] if SERVICES_ON else []), "L11 %s navigation is %s" % (name, _labels))
        need(head.group(0).count('<span class="pa-nav-gallery-label">Galleries</span>') == 1
             and head.group(0).count('<span class="pn-sm-group-label">Galleries</span>') == 1,
             "L11 %s must identify the four gallery links as Galleries on desktop and phone" % name)
        hv = visible_text(head.group(0)) if head else ""
        hv_other = hv.replace(SHELL.NAV_SERVICES[2], "") if SERVICES_ON else hv
        need("Founding 25" not in hv and "About" not in hv and "Discover PlotArt" not in hv and "Mobile Gallery" not in hv and "Services" not in hv_other,
             "L11 %s header offers a destination that belongs in the footer" % name)

if not SERVICES_ON:
    for _d, _, _fs in os.walk(PA):
        for _f in _fs:
            if _f.endswith(".html"):
                _t = open(os.path.join(_d, _f), encoding="utf-8").read()
                need("services.html" not in _t and 'data-pa-track="nav_services' not in _t,
                     "L11 %s links to the paused Services page or carries its tab" % os.path.relpath(os.path.join(_d, _f), PA))

# L21 · four galleries (Everyday added 15 Dec 2026)
_gx_states = {k: launch.get(k + "_gallery_state") for k in ("spaces", "being", "everyday")}
try:
    PROV_RECORDS = json.load(open(os.path.join(SITE, "image-provenance-records.json"), encoding="utf-8")).get("records", [])
except (OSError, ValueError):
    PROV_RECORDS = []
need(all(v in SHELL.GALLERY_STATES for v in _gx_states.values()),
     "L21 Spaces and Being must stay in_preparation until Phase E (switches: %s)" % _gx_states)
# Everyday (founder brief 15 Dec 2026) is always open: never held in preparation, whatever its number of artists
need(_gx_states.get("everyday") == "open", "L21 Everyday is always open: everyday_gallery_state must be 'open' (it is never in preparation)")
_retired = [k for k in ("environment_gallery_state", "landscape_gallery_state", "places_and_spaces_gallery_state", "portraiture_gallery_state") if k in launch]
need(not _retired, "L21 retired gallery switches must not come back (%s); the switches are spaces_gallery_state and being_gallery_state" % _retired)
try:
    _gx_arts = GX.entrances(GX_ENTRANCES)
except (ValueError, OSError) as _e:
    _gx_arts = {}
    need(False, "L21 " + str(_e))
try:
    _gx_built = GX.plan(SITE, GX_ENTRANCES)
except ValueError as _e:
    _gx_built = {}
    need(False, "L21 " + str(_e))
for _rel, _doc in _gx_built.items():
    _fp = os.path.join(PA, _rel)
    need(os.path.exists(_fp) and open(_fp, encoding="utf-8").read() == _doc,
         "L21 %s is not exactly what build-plotart-galleries.py writes (run it, then re-pin)" % _rel)
# the homepage gallery panels (design standard, 29 Nov 2026): three, in order; an open gallery shows the first work of its own
# Studio-curated opening and links to its page; a gallery in preparation is a quiet text panel saying so
_gx_sec = re.search(re.escape(GX.HOME_BEGIN) + r'.*?' + re.escape(GX.HOME_END), home, re.S)
_tiles = re.findall(r'<li class="pa-gxp[^"]*" data-pa-gallery="([a-z_]+)">(.*?)</li>', _gx_sec.group(0) if _gx_sec else "", re.S)
need([k for k, _ in _tiles] == ["contemporary", "spaces", "being", "everyday"], "L21 the homepage must carry exactly the four gallery panels, in order")
_stmt = ('<h1 class="pa-gx-h1" id="homeH">A new home for Irish art.</h1>\n'
         '  <p class="pa-gx-line">%s</p>\n'
         '</div>\n' + GX.home_features() +
         '<div class="pa-wrap pa-gx-explore" aria-labelledby="exploreGalleriesH">\n') % html.escape(GX.STATEMENT_LINE, quote=True)
_explore = ('<div class="pa-wrap pa-gx-explore" aria-labelledby="exploreGalleriesH">\n'
            '  <h2 class="pa-gx-explore-title" id="exploreGalleriesH">Explore our galleries.</h2>\n'
            '  <p class="pa-gx-explore-copy">Choose a gallery below, or use the gallery links at the top of the page.</p>\n'
            '  <p class="pa-gx-browse"><a class="pa-textlink" href="artworks/" data-pa-track="home_browse_all_artworks">Browse all artworks <span aria-hidden="true">→</span></a></p>\n'
            '  <ul class="pa-gx-panels')
need(home.count(_stmt) == 1 and GX.STATEMENT_LINE == "Independently curated. Artist-led. Rooted in Ireland." and home.count("<h1") == 1
     and home.count(_explore) == 1
     and GX.STATEMENT_TEXT not in home and "Original work by artists in Ireland" not in home,
     "L21 the homepage must present its heading followed directly by gallery navigation")
need(WHY_BUY_BEGIN not in home and WHY_BUY_END not in home and "pa-wb-banner" not in home,
     "L21 Why Buy must remain gallery-only, with no homepage campaign")
for _k, _t in _tiles:
    _g = GX.GALLERY[_k]
    need(("<h2>%s.</h2>" % _g["title"]) in _t and ("<p>%s</p>" % html.escape(_g["text"], quote=True)) in _t,
         "L21 the %s panel must read '%s.' with its approved tagline" % (_k, _g["title"]))
def _gstate(_k):
    try:
        return SHELL.gallery_state(_k)
    except ValueError:
        return None                        # refused above (L21 Spaces and Being must stay in_preparation)
_open_panels = sum(bool(_gstate(_k) == "open" and GX.opening_work(SITE, _k)) for _k in GX.HREF)
_equal = _open_panels == len(GX.HREF)
# panels with an opening work share a row (all four: a 2 x 2 grid); the rest are compact text panels (Everyday, 15 Dec 2026)
_want_cls = ((" is-equal" if _equal else " has-two-open" if _open_panels == 2 else " has-three-open" if _open_panels == 3 else "")
             + (" n-%d" % len(GX.HREF) if len(GX.HREF) > 3 else ""))
need((' class="pa-gx-panels%s"' % _want_cls) in home,
     "L21 the gallery panels must use the layout for %d of %d galleries open with their openings (class%s)" % (_open_panels, len(GX.HREF), _want_cls))
for _k, _t in _tiles:
    _imgs = re.findall(r"<img\b[^>]*>", _t)
    _tv = visible_text(_t)
    _links = re.findall(r'href="([^"]+)"', _t)
    if _gstate(_k) == "open" and GX.GALLERY[_k].get("always_open") and not GX.opening_work(SITE, _k):
        # Everyday before its first opening work: a quiet text panel that says it is inviting artists, never "In preparation"
        need(not _imgs and _links == [GX.HREF[_k]] and "In preparation" not in _tv and "Now inviting artists" in _tv,
             "L21 the %s panel (always open, no opening work yet) must say it is inviting artists, show no image and enter %s" % (_k, GX.HREF[_k]))
    elif _gstate(_k) == "open":
        _w = GX.opening_work(SITE, _k)
        need(_w is not None and len(_imgs) == 1 and ('src="%s"' % _w[0]) in _imgs[0] and _links == [GX.HREF[_k]] and "In preparation" not in _tv,
             "L21 the %s panel must show the first work of its curated opening and enter %s" % (_k, GX.HREF[_k]))
    else:
        _a = _gx_arts.get(_k)
        need("In preparation" in _tv and not re.search(r"open\b|opening 20\d\d|coming soon", _tv, re.I) and _links == [GX.HREF[_k]],
             "L21 the %s panel must say In preparation, link only to its holding page and never to an artist" % _k)
        if not _a:
            need(not _imgs, "L21 the %s panel shows an image but no authorised entrance artwork is recorded" % _k)
        else:
            _rec = next((r for r in PROV_RECORDS if r.get("asset") == "plotart/" + _a["image"]), None)
            need(len(_imgs) == 1 and ('src="%s"' % _a["image"]) in _imgs[0] and os.path.exists(os.path.join(PA, _a["image"]))
                 and _rec is not None and _rec.get("class") == "ARTIST_SUPPLIED_ARTWORK" and _rec.get("subject") == "artwork"
                 and _rec.get("artist_slug") == _a["artist_slug"] and _rec.get("work_slug")
                 and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._/-]{5,}", str(_a["consent_ref"])) is not None,
                 "L21 the %s panel artwork must be an artist's published artwork with a provenance record and a per-use consent reference" % _k)
# artwork in an entrance is shown whole: the galleries stylesheet never crops (object-fit:cover) and contains the image
_gx_css = open(os.path.join(PA, "assets", "plotart-galleries.css"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "assets", "plotart-galleries.css")) else ""
_pa_css = open(os.path.join(PA, "assets", "plotart.css"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "assets", "plotart.css")) else ""
_panel_img_rule = re.search(r"\.pa-gxp-art img\{([^}]*)", _pa_css)
need("object-fit:cover" not in _gx_css.replace(" ", "") and _panel_img_rule is not None
     and "object-fit:contain" in _panel_img_rule.group(1).replace(" ", "")
     and "width:auto" in _panel_img_rule.group(1).replace(" ", "") and "height:auto" in _panel_img_rule.group(1).replace(" ", ""),
     "L21 gallery panel artwork must keep its original proportions and be shown whole (width/height auto; object-fit contain), never cropped")
# the holding pages: in preparation, nothing published in them, nothing implying they are open. An OPEN Spaces or Being page
# (Phase E, founder decision 29 Nov 2026) is checked like the Contemporary page instead: both generated regions exactly what
# its own arrangement renders from the published galleries, a verified membership record, only published images and links,
# and nothing saying it is in preparation.
for _rel in GX_PAGES:
    _fp = os.path.join(PA, _rel)
    _s = open(_fp, encoding="utf-8").read() if os.path.exists(_fp) else ""
    if _gstate(_rel.split("/")[0]) == "open":
        _mv = re.sub(r"\s+", " ", visible_text(_s.split("<main", 1)[-1].split("</main>")[0]))
        try:
            _ok = FEAT.consistent(_s, SEO.public_packages(os.path.dirname(PA)))
            _rec = FEAT.arrangement_in(_s)
        except ValueError:
            _ok, _rec = False, {"members": None}
        need(bool(_s) and _ok and _rec["members"] is not None and "In preparation" not in _mv and "pa-gh-status" not in _s,
             "L21 %s is open: its gallery must be exactly what its arrangement renders from the published galleries, with a verified "
             "membership record, and nothing saying it is in preparation" % _rel)
        _gk = _rel.split("/")[0]
        if GX.GALLERY[_gk].get("always_open"):
            # Everyday (15 Dec 2026): the growing-gallery note exactly when no artist is shown, with its one route for artists;
            # never placeholder artwork or an invented artist (only published artists' cards and images are allowed above)
            _shown = (_rec.get("opening") or []) + (_rec.get("rest") or [])
            _note = FEAT.empty_note(_gk) in _s
            need(("<!-- pa-empty:%s -->" % _gk) in _s and _note == (not _shown) and ("data-pa-gallery-empty" in _s) == (not _shown),
                 "L21 %s must show its growing-gallery note exactly when it has no artist to show" % _rel)
            need(not _note or (visible_text(FEAT.empty_note(_gk)).strip().startswith("Everyday is growing.")
                 and re.search(r'href="\.\./(?:join\.html|for-artists\.html)"', FEAT.empty_note(_gk)) is not None),
                 "L21 %s: the growing-gallery note must say it is growing and link artists to apply" % _rel)
        for _sl, _f in re.findall(r'src="\.\./artists/([a-z0-9-]+)/img/([a-z0-9-]+\.webp)"', _s):
            need(os.path.exists(os.path.join(PA, "artists", _sl, "img", _f)), "L21 %s: an image is not a published file: %s/%s" % (_rel, _sl, _f))
        for _h in re.findall(r'href="\.\./(artists/[^"#]+)"', _s):
            need(os.path.exists(os.path.join(PA, _h if not _h.endswith("/") else _h + "index.html")), "L21 %s links to a page that is not published: %s" % (_rel, _h))
        continue
    _m = _s.split("<main", 1)[-1].split("</main>")[0]
    _mv = re.sub(r"\s+", " ", visible_text(_m))
    need(bool(_s) and "In preparation" in _mv and not re.findall(r"<img\b", _m) and "artists/" not in _m and "pa-vg-collection" not in _s
         and "pa-featured-artists" not in _s and not re.search(r"Artists in Focus|Explore More Artists|Gallery open|now open|is open\b", _mv),
         "L21 %s must be a holding page: In preparation, with no artist, artwork, image or gallery section, and nothing saying it is open" % _rel)
    need('<meta name="robots" content="noindex, follow">' in _s, "L21 %s must be noindex while in preparation" % _rel)
# no gallery tabs (design standard, 29 Nov 2026): the header names the three galleries; no page repeats them as tabs
for _d, _, _fs in os.walk(PA):
    for _f in _fs:
        if _f.endswith(".html"):
            need('class="pa-gtabs"' not in open(os.path.join(_d, _f), encoding="utf-8").read(),
                 "L21 %s carries gallery tabs (the header is the navigation)" % os.path.relpath(os.path.join(_d, _f), PA))
# final curatorial identity: the approved headings and taglines, with no introduction beneath any of them (1 Dec 2026)
_GX_WORDS = {"contemporary": ("Contemporary", "Abstraction, expression and experimentation.", None),   # no introduction (founder, 26 Nov 2026)
             "spaces": ("Spaces", "The spaces we inhabit, encounter and imagine.", None),
             "being": ("Being", "Life, identity, emotion and existence.", None),
             # Everyday (founder brief 15 Dec 2026): its one-sentence introduction is the required buyer-facing description
             "everyday": ("Everyday", "Animals, objects and the character of ordinary life.",
                          "Everyday is PlotArt’s gallery for original art of animals and wildlife, still life and flowers, domestic objects, "
                          "boats and working harbours, and recognisable scenes of daily life.")}
_GX_TAGLINES = {"contemporary": "Original Irish contemporary art, with a focus on abstraction, expression and experimentation.",
                "spaces": "Original Irish landscape and seascape art, from woodland and coast to abstract views of place.",
                "being": "Original Irish figurative art and portraiture exploring people, identity and emotion.",
                "everyday": "Original Irish art celebrating animals, objects and the character of ordinary life."}
_GX_SEARCH_TITLES = {"spaces": "Irish Landscape & Seascape Art | Spaces | PlotArt",
                     "being": "Irish Figurative Art & Portraiture | Being | PlotArt",
                     "everyday": "Animal, Still Life & Boat Art in Ireland | PlotArt"}
_GX_LINKS = {"contemporary": ("../abstract-contemporary-art-ireland.html", "Browse abstract art"),
             "spaces": ("../landscape-paintings-ireland/", "Browse landscape paintings"),
             "being": ("../figurative-art-ireland/", "Browse figurative art"),
             "everyday": None}
need({k: (g["title"], g["text"], g["intro"]) for k, g in GX.GALLERY.items()} == _GX_WORDS,
     "L21 the gallery names and taglines must be exactly the founder's approved wording, with no introductions except Everyday's approved one (1 Dec 2026; 15 Dec 2026)")
need({k: g["tagline"] for k, g in GX.GALLERY.items() if "tagline" in g} == _GX_TAGLINES,
     "L21 gallery-specific taglines must match the approved copy")
need(GX.COLLECTION_LINKS == _GX_LINKS,
     "L21 the gallery collection links must be exactly the approved destinations and labels (Everyday has none)")
# each gallery page opens with the same compact heading block: heading with its full stop, tagline, then its one approved
# collection link. The link is navigation, not a curatorial introduction; arbitrary copy remains refused.
for _rel, _key, _hid in (("gallery/index.html", "contemporary", "vgH"), ("spaces/index.html", "spaces", "ghH"), ("being/index.html", "being", "ghH"), ("everyday/index.html", "everyday", "ghH")):
    _fp = os.path.join(PA, _rel)
    _s = open(_fp, encoding="utf-8").read() if os.path.exists(_fp) else ""
    _w = _GX_WORDS[_key]
    if _GX_LINKS[_key]:
        _href, _label = _GX_LINKS[_key]
        _browse = '<p class="pa-gt-intro"><a href="%s">%s →</a></p>' % (html.escape(_href, quote=True), html.escape(_label, quote=True))
    else:                                   # Everyday: its approved introduction in place of a collection link
        _browse = '<p class="pa-gt-intro">%s</p>' % html.escape(_w[2], quote=True)
    _blk = ('<div class="pa-gt"><h1 class="pa-gt-h" id="%s">%s.</h1>\n  <p class="pa-gt-tag">%s</p>\n  %s</div>'
            % (_hid, _w[0], html.escape(_GX_TAGLINES.get(_key, _w[1]), quote=True), _browse))
    need(_s.count('class="pa-gt-intro"') == 1 and _browse in _s and "Exploring artistic expression" not in _s,
         "L21 %s must carry only its approved browse link (Everyday: its approved introduction), with no other curatorial introduction" % _rel)
    need(_s.count('class="pa-gt"') == 1 and _blk in _s and _s.count("<h1") == 1,
         "L21 %s must open with the shared compact heading block: '%s.' and its tagline" % (_rel, _w[0]))
    if _key != "contemporary":
        _title = _GX_SEARCH_TITLES[_key] if _gstate(_key) == "open" else "%s | In Preparation | PlotArt" % _w[0]
        need("<title>%s</title>" % html.escape(_title, quote=False) in _s,
             "L21 %s must carry its approved search title" % _rel)
# the shared heading block has one style for all three galleries
need(re.search(r"\.pa-gt \.pa-gt-h\{", _gx_css) is not None and re.search(r"\.pa-gt \.pa-gt-tag\{", _gx_css) is not None
     and re.search(r"\.pa-gt \.pa-gt-intro\{", _gx_css) is not None, "L21 the gallery heading block (pa-gt) must be styled once, for all three galleries")
# no full stop in functional navigation: the Galleries menu, phone Menu, gallery tabs and footer use the plain names on every page
need(all(re.search(r'data-pa-track="nav_gallery_%s(?:_menu)?">%s<' % (k, S_), home) for k, S_ in (("contemporary", "Contemporary"), ("spaces", "Spaces"), ("being", "Being"), ("everyday", "Everyday"))),
     "L21 the navigation must name the galleries Contemporary, Spaces, Being and Everyday, without full stops")
_STOP = re.compile(r'data-pa-track="(?:nav_gallery_|gallery_tab_)[a-z_]+(?:_menu)?">(?:Contemporary|Spaces|Being|Everyday)\.|<li><a href="[^"]*(?:gallery|spaces|being|everyday)/">(?:Contemporary|Spaces|Being|Everyday)\.</a>')
for _d, _, _fs in os.walk(PA):
    for _f in _fs:
        if _f.endswith(".html"):
            _t = open(os.path.join(_d, _f), encoding="utf-8").read()
            need(not _STOP.search(_t), "L21 the navigation must name the galleries Contemporary, Spaces and Being, without full stops (%s)" % os.path.relpath(os.path.join(_d, _f), PA))
# the former addresses: generated redirects straight to the final address (no chains), noindex, outside the sitemap
for _rel in GX_LEGACY:
    _lg = open(os.path.join(PA, _rel), encoding="utf-8").read() if os.path.exists(os.path.join(PA, _rel)) else ""
    _to = GX.HREF[GX.LEGACY[_rel][0]]
    need(_lg == GX.legacy_redirect(_rel) and '<meta name="robots" content="noindex, follow">' in _lg and ('<link rel="canonical" href="https://plotnua.ie/plotart/%s">' % _to) in _lg
         and ('location.replace("../%s"' % _to) in _lg and ('content="0; url=../%s"' % _to) in _lg and "<main" not in _lg and "<img" not in _lg
         and _to not in [r_.split("/")[0] + "/" for r_ in GX_LEGACY],
         "L21 %s must be exactly the generated permanent redirect straight to %s (noindex, canonical, script and no-script redirect)" % (_rel, _to))
_sm = open(smp, encoding="utf-8").read() if os.path.exists(smp) else ""
need(not any("/" + _r.split("/")[0] + "/" in _sm for _r in GX_LEGACY + GX_PAGES), "L21 no redirect and no holding page may be in the sitemap while in preparation")
_OLD = re.compile(r'href="(?:\.\./)*(?:environment|landscape|places-and-spaces|portraiture)/|nav_gallery_(?:environment|landscape|places_and_spaces|portraiture)|'
                  r'gallery_tab_environment|data-pa-gallery="environment"|>Environment<|Environment\.</h|Landscape Art|Places &amp; Spaces|>Portraiture<|>Contemporary Art<|Contemporary Art\.')
for _d, _, _fs in os.walk(PA):
    for _f in _fs:
        _rp = os.path.relpath(os.path.join(_d, _f), PA).replace(os.sep, "/")
        if _f.endswith(".html") and _rp not in GX_LEGACY:
            _t = open(os.path.join(_d, _f), encoding="utf-8").read()
            need(not _OLD.search(_t), "L21 %s still uses a former gallery name or links to a former gallery address" % _rp)
# (The Galleries menu and pills were retired by the design standard, 29 Nov 2026: L24 requires the one standard header.)
# Host Art terminology (founder decision 28 Nov 2026): no page may carry the former Living Gallery navigation, footer or
# artist-pill labels (the addresses and tracking ids are unchanged; only the words).
_HOLD = re.compile("|".join(SHELL.HOST_ART_OLD))
for _d, _, _fs in os.walk(PA):
    for _f in _fs:
        if _f.endswith(".html"):
            _t = open(os.path.join(_d, _f), encoding="utf-8").read()
            need(not _HOLD.search(_t), "L21 %s carries a former Living Gallery label or a retired Host Art navigation or footer link" % os.path.relpath(os.path.join(_d, _f), PA))
# Art for Hire and Art Services on the homepage (founder briefs 18 Dec 2026, superseding the 29 Nov band after the galleries):
# two compact feature cards directly under the heading line and before "Explore our galleries", each card one link to its
# own page and following that page's switch, Art for Hire keeping its approved words and nothing promising availability.
# No Host Art promotion (retired 3 Dec 2026) and no second Art for Hire band.
need("pa-beyond" not in home and "Beyond the Gallery" not in visible_text(home) and "pa-aah" not in home and "sizePromoH" not in home and "buyerGuideH" not in home,
     "L21 the homepage carries a section the design standard removed (Beyond the Gallery, guides, calculator, More from PlotArt, Art at Home)")
_hf = re.search(r'<ul class="pa-hf-list[^"]*"[^>]*>(.*?)</ul>', home, re.S)
_hfv = re.sub(r"\s+", " ", visible_text(_hf.group(1))) if _hf else ""
_want = (["art-for-hire/"] if HIRE_ON else []) + (["services.html"] if SERVICES_ON else [])
need("pa-home-services" not in home and "pa-hsv" not in home, "L21 the homepage still carries the former Art for Hire band after the galleries")
need((not _want and _hf is None) or (_hf is not None and home.index('id="homeH"') < _hf.start() < home.index('id="exploreGalleriesH"')
     and re.findall(r'href="([^"]+)"', _hf.group(1)) == _want
     and (not HIRE_ON or "Original art. For your space." in _hfv) and (not SERVICES_ON or "From the artist’s studio to your wall." in _hfv)
     and "living-gallery" not in _hf.group(1) and "Host Art" not in _hfv),
     "L21 the homepage feature cards must sit between the heading line and Explore our galleries, one link each to Art for Hire and Art Services (as switched on), and no Host Art promotion")
need(not re.search(r"\bfree\b|available now|book (?:a|an|your)|guarantee|confirmed|no homes", _hfv, re.I),
     "L21 the homepage feature cards promise availability, a booking or free art")
_hv = re.sub(r"\s+", " ", visible_text(home))
need(not re.search(r"Real art\. Real homes\.|displayed in real homes|appointments? (?:are|is) available", _hv),
     "L21 the homepage presents a programme in development as operational")
need('Thinking about art at home? <a href="../discovery-a-home-for-art.html" data-pa-track="cross_home_for_art">A Home for Art</a>, from PlotNua.' in home,
     "L21 the homepage must keep its compact link to A Home for Art")

# L12 · the Founding 25 and the Living Gallery are separate programmes (founder decision 28 Oct 2026)
SEP = "The Founding 25 is the PlotArt Artists’ Gallery. The Living Gallery is a separate, proposed programme. Taking part in it is optional, and it is never a condition of being a Founding Artist."
def main_of(name):
    p = os.path.join(PA, name)
    if not os.path.exists(p):
        return ""
    s = open(p, encoding="utf-8").read()
    return s[s.index("<main"):s.index("</main>")] if "<main" in s else ""
f25m, lgm = main_of("founding-25.html"), main_of("living-gallery.html")
f25mv = re.sub(r"\s+", " ", visible_text(f25m))
need(SEP in f25mv, "L12 the Founding 25 page must carry the approved separation sentence")
need("Living Gallery" not in f25mv.replace(SEP, " "), "L12 the Founding 25 page mentions the Living Gallery outside the separation sentence")
need(("A Founding Artist’s founding year begins on the day their gallery is first published." if STATE == "closed" else "Your founding year begins on the day your gallery is first published.") in f25mv,
     "L12 the Founding 25 page must say when the founding year begins")
for name, m in (("founding-25.html", f25mv), ("living-gallery.html", re.sub(r"\s+", " ", visible_text(lgm))), ("index.html", re.sub(r"\s+", " ", visible_text(main_of("index.html")))),
                ("gallery/index.html", re.sub(r"\s+", " ", visible_text(main_of("gallery/index.html"))))):
    need(not re.search(r"priority (?:consideration )?for the (?:Living Gallery|programme)|Founding (?:25 )?Artists? (?:would |will )?(?:receive|get|have) (?:priority|first consideration)|Priority for the Living Gallery", m, re.I),
         "L12 %s offers Founding Artists Living Gallery priority" % name)
need('href="founding-25.html"' not in lgm and 'href="founding-25.html#apply"' not in lgm, "L12 the Living Gallery page links its artists to the Founding 25")
need('href="../discovery-a-home-for-art.html" data-pa-track="cross_home_for_art_living"' in lgm, "L12 the Living Gallery page must link to A Home for Art")
# the artist-facing Living Gallery section in the founder's wording (revised 16 Nov 2026: artists can register interest in
# their Studio's Opportunities section): warm and optional, never a priority, a guarantee, a confirmed placement or a
# public Studio address
art = re.search(r'<section class="pa-sec pa-sec--deep" id="artists">.*?</section>', lgm, re.S)
artv = re.sub(r"\s+", " ", visible_text(art.group(0))) if art else ""
for _lg_need in ("Your art. In someone’s space.", "Imagine your work becoming part of someone’s everyday life.",
                 "Taking part is entirely optional.", "agreed with you before anything proceeds.",
                 "If you’re already a PlotArt artist, you can register your interest through the Opportunities section of your Artist Studio."):
    need(_lg_need in artv, "L12 the Living Gallery artist section is not the approved wording (missing: %s)" % _lg_need)
need(art is not None and not re.search(r'href="https?://|workers\.dev|<form\b', art.group(0)), "L12 the Living Gallery artist section must not link out, expose a Studio address or carry a form")
need(not re.search(r"confirmed placement|placement is confirmed|will be placed|we will place", artv, re.I), "L12 the Living Gallery artist section implies a confirmed placement")
need(not re.search(r"priority|guarantee|apply now|applications are open|book|sign up", artv, re.I), "L12 the Living Gallery artist section implies priority, a guarantee or an operational service")
need("25 artists. A new home for Irish art." in f25mv, "L12 the Founding 25 programme headline is not the approved wording")

# L13 · the application form contract (founder authorisation 28 Oct 2026). Only in "open":
# the three confirmations are exactly the Worker's; the form asks for nothing the route
# refuses (no Living Gallery interest, publication permission, upload other than artwork images, address, phone or
# date of birth); it links the applications section of the privacy notice; it promises no
# reply date; and its confirmation says nothing is published without the artist's approval.
if STATE == "open":
    wsrc13 = open(os.path.join(ROOT, "worker", "art-space-register", "src", "index.js"), encoding="utf-8").read()
    for const, key in (("F25_ELIGIBILITY_TEXT", "eligibility"), ("F25_OWNERSHIP_TEXT", "ownership"), ("F25_PRIVACY_TEXT", "privacy")):
        m13 = re.search(r'const %s =\s*"([^"]+)";' % const, wsrc13)
        p13 = re.search(r'data-f25-sentence="%s">([^<]*)<' % key, f25)
        need(m13 is not None and p13 is not None and html.unescape(p13.group(1)) == m13.group(1), "L13 the %s confirmation differs from the Worker's %s" % (key, const))
    f25u = f25.replace('<input id="f25-images" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-f25-file>', "", 1)
    need('data-image-endpoint="%s/image"' % ENDPOINT in f25 or 'type="file"' not in f25, "L13 artwork images must go only to the approved route's /image address")
    need(not re.search(r'type="file"|name="(?:living_gallery|location_public|address|eircode|phone|dob|date_of_birth|terms)"', f25u),
         "L13 the application asks for something outside the approved form")
    need('href="../privacy.html#founding-25-applications"' in f25, "L13 the form must link the privacy notice's applications section")
    need(not re.search(r"\b(?:within|in) (?:two|three|four|\d+) (?:days|weeks)\b", f25v), "L13 the page promises a reply date")
    need("nothing is published without your approval" in f25v, "L13 the confirmation must say nothing is published without the artist's approval")
    jsp = os.path.join(PA, "assets", "f25-apply.js")
    js13 = open(jsp, encoding="utf-8").read() if os.path.exists(jsp) else ""
    need("localStorage" not in js13 and "sessionStorage" not in js13 and "document.cookie" not in js13 and "console." not in js13,
         "L13 the application script must store and log nothing")
    need(re.search(r"credentials: 'omit'", js13) is not None, "L13 the application script must send no credentials")

# L14 · published artist galleries (Phase 1, founder decision 29 Oct 2026). Every published image has an
# ARTIST_SUPPLIED_ARTWORK provenance record whose fingerprint matches; pages are noindex, carry no private-preview
# material, expose no address but hello@plotnua.ie and quote no percentage. Only gallery images under the artist's own img/ folder are used.
_recp = os.path.join(SITE, "image-provenance-records.json")
_arts = {}
if os.path.exists(_recp):
    _arts = {r["asset"]: r for r in json.load(open(_recp, encoding="utf-8")).get("records", []) if r.get("class") == "ARTIST_SUPPLIED_ARTWORK"}
import hashlib as _hl
for slug in GALLERY_SLUGS:
    base = "artists/%s/" % slug
    for f in sorted(x for x in ARTIST_FILES if x.startswith(base)):
        full = os.path.join(PA, f)
        if f.endswith("gallery.json"):
            gj = open(full, encoding="utf-8").read()
            need(not re.search(r"[A-Za-z0-9._%+-]+@(?!plotnua\.ie)[A-Za-z0-9-]+\.[A-Za-z]", gj) and "application_ref" not in gj and '"checks"' not in gj,
                 "L14 %s carries private data" % f)
            continue
        if f.endswith(".webp"):
            rec = _arts.get("plotart/" + f)
            need(rec is not None and rec.get("artist_slug") == slug and rec.get("sha256") == _hl.sha256(open(full, "rb").read()).hexdigest(),
                 "L14 %s has no matching ARTIST_SUPPLIED_ARTWORK provenance record" % f)
            continue
        doc = open(full, encoding="utf-8").read()
        main = doc.split("<main", 1)[-1].split("</main>")[0]
        vis = re.sub(r"\s+", " ", visible_text(doc))
        if SEO.indexable(f, launch):
            need(doc.count('<meta name="robots" content="index, follow">') == 1 and 'noindex' not in re.sub(r'<!--.*?-->', '', doc.split('</head>')[0], flags=re.S)
                 and re.findall(r'<link rel="canonical" href="([^"]+)"', doc) == [SEO.canonical(f)],
                 "L14 %s must have exact public index/canonical" % f)
        else:
            need('<meta name="robots" content="noindex, follow">' in doc and 'rel="canonical"' not in doc,
                 "L14 %s must stay noindex without the artist indexing switch" % f)
        need("pa-ag-check" not in doc and "Private preview" not in doc and "pa-proto" not in doc, "L14 %s carries private-preview material" % f)
        need(all(m == "hello@plotnua.ie" for m in re.findall(r"mailto:([^?\"]+)", doc)) and
             not re.search(r"[A-Za-z0-9._%+-]+@(?!plotnua\.ie)[A-Za-z0-9-]+\.[A-Za-z]", vis), "L14 %s exposes an address other than hello@plotnua.ie" % f)
        rate_text = vis
        if f in KLARNA_ARTIST_PAGES:
            rate_text = visible_text(doc.replace(KLARNA_APR_DISCLOSURE, "", 1))
        need("%" not in rate_text, "L14 %s quotes a percentage" % f)
        for src in re.findall(r'<img\b[^>]*\bsrc="([^"]+)"', main):
            need(src.startswith("img/") and (base + src) in ARTIST_FILES, "L14 %s shows an image outside its own gallery folder: %s" % (f, src))
        # (A gallery opens with at least one artwork, enforced by the publication safeguards; afterwards the artist may
        # withdraw every work and the gallery shows its empty state: founder decisions 1 Nov 2026.)
for asset in _arts:
    need(asset[len("plotart/"):] in ARTIST_FILES, "L14 provenance record for %s describes no published file" % asset)

# L17 · Art for Hire (Stage 3B-6). Switched off: nothing of it exists or is linked. Switched on: the page, its assets and the
# tab are exactly as built, the page is noindex, every card ships hidden (the live check shows it), every card is a work
# that is available in its artist's published gallery, no contact details, prices or forms are in the HTML, and the enquiry
# form is present only with its own switch (legal and privacy approval).
for d, _, fs in os.walk(PA):
    for f in fs:
        if not f.endswith(".html"):
            continue
        rel = os.path.relpath(os.path.join(d, f), PA).replace(os.sep, "/")
        doc = open(os.path.join(d, f), encoding="utf-8").read()
        tab = 'data-pa-track="nav_art_for_hire"' in doc
        if not HIRE_ON:
            need("art-for-hire/" not in doc and not tab and "pa-pills--hire" not in doc, "L17 %s links to Art for Hire or carries its tab, but art_for_hire_page is off" % rel)
        elif 'class="pa-pills' in doc:
            need(tab and "pa-pills--hire" in doc and doc.count('href="') and 'data-pa-track="nav_art_for_hire_menu"' in doc,
                 "L17 %s lacks the Art for Hire tab (pill and Menu) although art_for_hire_page is on" % rel)
_css = open(os.path.join(PA, "assets", "plotart.css"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "assets", "plotart.css")) else ""
need(("pa-hire-nav:begin" in _css) == HIRE_ON, "L17 plotart.css %s the six-pill navigation block" % ("lacks" if HIRE_ON else "already carries"))
if HIRE_ON:
    _hp = open(os.path.join(PA, HIRE_PAGE), encoding="utf-8").read() if os.path.exists(os.path.join(PA, HIRE_PAGE)) else ""
    _hv = re.sub(r"\s+", " ", visible_text(_hp))
    need(('<meta name="robots" content="index, follow">' in _hp and 'href="https://plotnua.ie/plotart/art-for-hire/"' in _hp) if BUSINESS_ON else ('<meta name="robots" content="noindex, follow">' in _hp and 'rel="canonical"' not in _hp), "L17 the Art for Hire indexing must match the business information switch")
    need(_hp.count(HIRE_BEGIN.decode()) == 1 and _hp.count(HIRE_END.decode()) == 1, "L17 the Art for Hire page needs exactly one catalogue region")
    need("Original art," in _hv and "on hire." in _hv, "L17 the approved headline is missing")
    # Art for Business redesign (founder brief, 15 Dec 2026): the business headline and artwork first (the generated artwork
    # region, the same one the content pipeline writes), then #vat (what buying or hiring art could mean), #routes, the
    # project form #enquire, and #art-for-hire with #pricing and #status inside it, in that order.
    # 18 Dec 2026 (founder): Buy, commission or hire (#routes) sits directly below the hero, above Selected Work, inside the
    # generated artwork region so the content pipeline keeps the order.
    _o = [_hp.find(x) for x in ('<h1 id="afb-h">Original Irish art for your business</h1>', 'id="routes"', 'id="selected-work"', 'id="vat"', 'id="enquire"', 'id="art-for-hire"', 'id="pricing"' if BUSINESS_ON else 'id="art-for-hire"')]
    need(min(_o) >= 0 and _o == sorted(_o) and _hp.count(OPP.BIZ_BEGIN) == 1 and _hp.count(OPP.BIZ_END) == 1 and _hp.count('id="routes"') == 1
         and _hp.find(OPP.BIZ_BEGIN) < _o[0] < _o[1] < _o[2] < _hp.find(OPP.BIZ_END) < _o[3]
         and all(('data-interest="%s"' % k) in _hp for k in ("purchase", "project", "rental")) and 'href="../artworks/"' in _hp,
         "L17 the Art for Business page is missing its headline, #routes, Selected Work, #vat, #enquire or #art-for-hire, or they are out of order (hero, then buy / commission / hire, then Selected Work)")
    _bz = _hp[_hp.find(OPP.BIZ_BEGIN):_hp.find(OPP.BIZ_END)]
    _figs = re.findall(r'<figure class="afb-(?:hart|work) .*?</figure>', _bz, re.S)
    need(len(_figs) >= 4 and all('class="afb-cap-artist"' in f and 'class="afb-cap-title"' in f for f in _figs),
         "L17 the Art for Business artwork needs at least four works, each crediting its artist and title")
    # The project form: exactly one, posting (by script, no action) to the approved relay's business-enquiry route with the
    # published privacy notice version; name, work email and brief; no other fields than those the route accepts.
    _forms = re.findall(r"<form\b[^>]*>", _hp)
    _relay = (json.load(open(os.path.join(ROOT, "atlas-tools", "release", "plotart-gallery-config.json"), encoding="utf-8")).get("enquiry_endpoint") or "")[:-len("/v1/enquiry")]
    _fm = re.search(r'<form class="afb-form" id="afb-form" data-endpoint="([^"]+)" data-notice="([^"]+)" novalidate>(.*?)</form>', _hp, re.S)
    need(len(_forms) == 1 and _fm is not None and _fm.group(1) == _relay + "/v1/business-enquiry" and _fm.group(2) == "PA-ENQ-BUSINESS-2026-12"
         and sorted(set(re.findall(r'\bname="([a-z_]+)"', _fm.group(3)))) == ["email", "fax_number", "interest", "message", "name"]
         and 'href="/privacy.html#plotart-business"' in _fm.group(3),
         "L17 the Art for Business page must carry exactly one project form, posting to the approved business-enquiry route")
    need(not re.search(r"mailto:[^\"]*\?subject", _hp), "L17 the Art for Business page still sends visitors to an email app for an enquiry")
    # VAT and tax for businesses (#vat, founder 15 Dec 2026): the hero link beside the project button; the VAT wording approved
    # in PR #221 always; the new hire-expense and hospitality wording ONLY while business_tax_wording_confirmed is true (adviser
    # review). Never a rate, saving, guarantee or eligibility claim; Section 284 always with its qualifiers.
    _tx = _hp[_hp.find('id="vat"'):_hp.find("</section>", _hp.find('id="vat"'))]
    _tv = re.sub(r"\s+", " ", visible_text(_tx))
    _conf = launch.get("business_tax_wording_confirmed") is True
    _approved = ("VAT depends on who supplies the artwork or service and on whether you buy, commission or hire.",
                 "If VAT is charged, whether you can reclaim it depends on your business’s VAT position and how the purchase is used.",
                 "VAT on costs used for exempt activities generally cannot be reclaimed.", "Businesses with mixed activities may be able to reclaim a proportion.",
                 "Keep a valid VAT invoice and ask your accountant to confirm what applies to your project.",
                 "Under the proposed Art for Hire model, the artist invoices their share of the hire and PlotArt invoices its fee separately.")
    _pending = re.search(r"(?i)wholly and exclusively|trading expense|section 284|capital[- ]allowance|sections? 81|guest experience", _tv)
    need(re.search(r'<a class="afb-tax-link" href="#vat" data-pa-track="business_vat_link">VAT and tax for businesses</a>', _bz) is not None
         and all(a in _tv for a in _approved)
         and "Tell us what you’re considering and we can outline the costs and invoices for your accountant to review." in _tv
         and "https://www.revenue.ie/en/vat/reclaiming-vat/who-can-reclaim-vat.aspx" in _tx
         and "https://www.revenue.ie/en/vat/vat-rates/search-vat-rates/W/works-of-art-works-of-art-.aspx" in _tx
         and (("Hiring as a business expense" in _tv and "Buying art for hospitality" in _tv and "wholly and exclusively" in _tv
               and "case-specific" in _tv and "has not been confirmed" in _tv) if _conf else _pending is None)
         and not re.search(r"(?i)\d+(?:\.\d+)? ?(?:%|per ?cent)|12\.5|13\.5|eight years|guarantee|you will save|will qualify|tax[- ]free|tax[- ]deductible|write[- ]off", _tv),
         "L17 the VAT and tax section, its hero link or the approved VAT wording is missing, it shows wording still awaiting adviser review, or it makes a rate, saving, guarantee or eligibility claim")
    # The approved Art for Hire statements (design standard, 27 Nov 2026): PlotArt coordinates; the artist approves; the hire
    # agreement is between the business and the artist; screen use is excluded. Without business information, the headline alone.
    for _st in (("PlotArt selects the work, agrees the terms with the artist and coordinates the placement.", "PlotArt coordinates the placement with the artist.",
                 "Each artist approves the work, price basis and actual amounts before any proposal.", "The hire agreement itself is between you and the artist",
                 "Film and television screen use can’t yet be arranged through PlotArt.") if BUSINESS_ON else ()):
        need(_st in _hv, "L17 the Art for Hire page lacks the statement: " + _st)
    _cards = re.findall(r'<li class="pa-hire-card" data-hire-work="([^"]+)" data-hire-ref="PA-([a-z0-9-]+)-\1"[^>]*>', _hp)
    need(len(_cards) == _hp.count('class="pa-hire-card"'), "L17 a card's reference does not match its work")
    need(len(re.findall(r'<li class="pa-hire-card"[^>]* hidden>', _hp)) == len(_cards), "L17 every card must ship hidden (shown only by the live check)")
    for _wid, _slug in _cards:
        _gp = os.path.join(PA, "artists", _slug, "gallery.json")
        _w = next((w for w in json.load(open(_gp, encoding="utf-8"))["works"] if w["id"] == _wid), None) if os.path.exists(_gp) else None
        need(_w is not None and _w.get("availability") == "available", "L17 card %s is not an available work in %s's published gallery" % (_wid, _slug))
    # Version 3 (founder approval, 11 Nov 2026): outside the catalogue region the page may also show the founder's own
    # painting, and only while the image register permits it on the Art for Hire surface and the file matches its record.
    # Inside the catalogue region only published artist images may appear, exactly as before.
    import hashlib as _hl
    _FOUNDER = "assets/hero/founder-01-abstract.webp"
    _rec = next((r for r in json.load(open(os.path.join(ROOT, "image-provenance-records.json"), encoding="utf-8")).get("records", [])
                 if r.get("asset") == "plotart/" + _FOUNDER), None)
    _fp = os.path.join(PA, _FOUNDER)
    _founder_ok = (_rec is not None and _rec.get("class") == "FOUNDER_ORIGINAL_ARTWORK" and "plotart-art-for-hire" in (_rec.get("permitted_surfaces") or [])
                   and os.path.exists(_fp) and _hl.sha256(open(_fp, "rb").read()).hexdigest() == _rec.get("sha256"))
    _main = _hp.split("<main", 1)[-1].split("</main>")[0]
    _inside = _main[_main.find(HIRE_BEGIN.decode()):_main.find(HIRE_END.decode())] if HIRE_BEGIN.decode() in _main else ""
    for _src in re.findall(r'<img\b[^>]*\bsrc="([^"]+)"', _inside):
        need(_src.startswith("../artists/") and _src[3:] in ARTIST_FILES, "L17 the Art for Hire catalogue shows an image that is not a published artist image: %s" % _src)
    for _src in re.findall(r'<img\b[^>]*\bsrc="([^"]+)"', _main.replace(_inside, "")):
        need((_src.startswith("../artists/") and _src[3:] in ARTIST_FILES) or (_src == "../" + _FOUNDER and _founder_ok),
             "L17 the Art for Hire page shows an image that is neither a published artist image nor the founder painting registered for Art for Hire: %s" % _src)
    _outside_business = _hp
    if BUSINESS_ON:
        try:
            _outside_business = BUSINESS.outside(_hp)
        except ValueError as e:
            need(False, "L19 " + str(e))
    if BUSINESS_ON:
        try:
            need(BUSINESS.verify_document(SITE, ROOT), "L19 rental PDF verification failed")
        except (ValueError, OSError, KeyError) as e:
            need(False, "L19 " + str(e))
    _outside_business_text = visible_text(_outside_business)
    need("€" not in _outside_business_text and "%" not in _outside_business_text and len(re.findall(r"<form\b", _hp)) <= 1, "L17 the Art for Hire page shows an unapproved price, percentage or form")
    need(all(m == "hello@plotnua.ie" for m in re.findall(r"mailto:([^?\"]+)", _hp)) and not re.search(r"[A-Za-z0-9._%+-]+@(?!plotnua\.ie)[A-Za-z0-9-]+\.[A-Za-z]", _hv),
         "L17 the Art for Hire page exposes an address other than hello@plotnua.ie")
    need(('data-enquiries="on"' in _hp) == HIRE_FORM and ('data-enquiries="off"' in _hp) != HIRE_FORM, "L17 the enquiry form state does not match art_for_hire_enquiry_form")
    _api = re.search(r'<script src="hire-live\.js" data-api="(https://[a-z0-9.-]+\.workers\.dev)" data-enquiries="(?:on|off)" defer></script>', _hp)
    _cfg = json.load(open(os.path.join(ROOT, "atlas-tools", "release", "plotart-gallery-config.json"), encoding="utf-8")).get("enquiry_endpoint") or ""
    need(_api is not None and _cfg == _api.group(1) + "/v1/enquiry", "L17 the Art for Hire page must use the approved enquiry relay")
    for _ref in re.findall(r'(?:href|src)="([^"]+)"', _hp):
        if _ref.startswith(("https://", "http://", "mailto:", "#")):
            continue
        _p = _ref.split("#")[0].split("?")[0]
        _sr = _p.lstrip("/") if _p.startswith("/") else posixpath.normpath(posixpath.join("plotart/art-for-hire", _p))
        if _p.endswith("/"):
            _sr = posixpath.join(_sr, "index.html")
        need(os.path.exists(os.path.join(ROOT, _sr)) and (not _sr.startswith("plotart/") or _sr[len("plotart/"):] in ALLOWED), "L17 the Art for Hire page has a broken or unpublished link: %s" % _ref)

# L18 · Join PlotArt (Gallery Artist Programme Phase 3, 13 Nov 2026)
GA_STATES = ("not_open", "open", "paused", "closed")
need(GA_STATE in GA_STATES, "L18 gallery_application_state is missing or not one of %s" % ", ".join(GA_STATES))
need(GA_EP == "https://plotnua-art-space-register.colin-a41.workers.dev/v1/art-space-register/gallery-application", "L18 gallery_application_endpoint is not the approved route")
# Artist Submissions (founder brief, 20 Nov 2026): Join PlotArt states the state as a submissions line.
GA_LINE = {"open": "Submissions are open.", "paused": "Submissions are paused at the moment.", "closed": "Submissions have closed."}.get(GA_STATE, "Submissions are not yet open.")
_jp, _cp = os.path.join(PA, "join.html"), os.path.join(PA, "curatorial-policy.html")
_join = open(_jp, encoding="utf-8").read() if os.path.exists(_jp) else ""
_pol = open(_cp, encoding="utf-8").read() if os.path.exists(_cp) else ""
_jv, _pv = re.sub(r"\s+", " ", visible_text(_join)), re.sub(r"\s+", " ", visible_text(_pol))
_jsp = os.path.join(PA, "assets", "pa-apply.js")
_ptr = re.search(r"<!-- pa-artist-apply-pointer:begin -->(.*?)<!-- pa-artist-apply-pointer:end -->", f25, re.S)
_galp = os.path.join(PA, "gallery", "index.html")
_gal = open(_galp, encoding="utf-8").read() if os.path.exists(_galp) else ""
_gband = re.search(r"<!-- pa-artist-apply-gallery:begin -->(.*?)<!-- pa-artist-apply-gallery:end -->", _gal, re.S)
if os.path.realpath(SITE) == os.path.realpath(ROOT):   # on the development tree, the pages must be exactly the builder's output for this state
    import subprocess
    _chk = subprocess.run([sys.executable, os.path.join(ROOT, "atlas-tools", "build-plotart-join.py"), "--check", "--switches", SWITCHES], capture_output=True, text=True)
    need(_chk.returncode == 0, "L18 the Join PlotArt pages are not the build for this state: " + (_chk.stdout + _chk.stderr).strip()[-200:])
if not GA_OPEN:
    # closed: nothing of the recruitment is published or linked
    need(not _join and not _pol and not os.path.exists(_jsp), "L18 %s: join.html, curatorial-policy.html and pa-apply.js must not be published" % GA_STATE)
    need("pa-artist-apply" not in home and _ptr is None and "pa-artist-apply" not in f25, "L18 %s: no homepage artist band and no Founding 25 pointer" % GA_STATE)
    need("pa-artist-apply" not in _gal and "join.html" not in _gal and "plotart-join.css" not in _gal, "L18 %s: no Artists' Gallery invitation" % GA_STATE)
    for _n in PAGES:
        _pp = os.path.join(PA, _n)
        if os.path.exists(_pp):
            _ss = open(_pp, encoding="utf-8").read()
            need('href="join.html' not in _ss and 'curatorial-policy.html' not in _ss, "L18 %s: %s links to an unpublished recruitment page" % (GA_STATE, _n))
else:
    need(bool(_join) and bool(_pol), "L18 open: join.html and curatorial-policy.html must both be published")
    _priv = os.path.join(SITE, "privacy.html") if os.path.exists(os.path.join(SITE, "privacy.html")) else os.path.join(ROOT, "privacy.html")
    need("PLOTNUA-PLOTART-ARTIST-APPLICATIONS-PRIVACY-V15" in open(_priv, encoding="utf-8").read(), "L18 open: the privacy notice section for artist applications (V15) must be live")
    need(_jv.count(GA_LINE) == 2, "L18 join.html must state '%s' in its hero and its Apply section" % GA_LINE)
    for _o in {"Submissions are paused at the moment.", "Submissions have closed.", "Submissions are not yet open.", "Applications are open.", "Applications are paused at the moment.", "Applications have closed.", "Applications are not yet open."} - {GA_LINE}:
        need(_o not in _jv, "L18 join.html shows another state's line: %s" % _o)
    for _t in ("The practical details", "There are no fees to submit, to join or to remain.",
               "PlotArt’s commission is 15% of the price of an original work or signed limited-edition print sold to a collector PlotArt introduced to you, once the sale is complete. It doesn’t apply to your independent sales.",
               "A collector is introduced by PlotArt when they reach you through an enquiry carrying a PlotArt reference, or tell you before the sale is agreed that they found you through PlotArt. Collectors you already knew, or who found you another way, are independent.",
               "only the sale of a particular work you were already discussing in writing within those 12 months carries commission.",
               "on the price of the work including any frame, and excluding delivery, insurance, installation and any VAT you charge.",
               "An introduction counts for 12 months under new agreements.", "Newly commissioned work is agreed between you and the collector and isn’t subject to the commission.",
               "Collectors pay you directly", "There is no exclusivity", "Submitting a portfolio doesn’t guarantee an invitation.", "invitations to join are extended at the gallery’s discretion",
               "Founding Artists keep their own agreement; artists joining now become Gallery Artists.",
               "The full terms are in the PlotArt Gallery Artist Agreement, which you read and accept in PlotArt Studio before your gallery is first published."):
        need(_t in _jv, "L18 join.html lacks the approved wording: %s" % _t)
    # the 15% appears once, inside "The practical details", in plain type: never a heading, figure or emphasis
    _terms = re.search(r'<section class="pa-jn-sec" id="terms">(.*?)</section>', _join, re.S)
    need(_join.count("15%") == 1 and _terms is not None and "15%" in _terms.group(1), "L18 the 15% must appear once, only in The practical details")
    need(not re.search(r"<(?:h1|h2|h3|strong|b|em|big)\b[^>]*>[^<]*\d+\s?%", _join) and 'class="big"' not in _join and 'class="num"' not in _join,
         "L18 no percentage may be a heading, an emphasis or a large figure")
    for _n, _v in (("join.html", _jv), ("curatorial-policy.html", _pv)):
        need(not re.search(r"(?i)deserves? to be (?:discovered|seen)|overlooked|under-?represented|undiscovered|hidden talent|finally get|get noticed", _v),
             "L18 %s implies artists are overlooked or poorly represented elsewhere" % _n)
    need('href="curatorial-policy.html"' in _join and 'href="join.html"' in _pol, "L18 the two pages must link to each other")
    for _h in ("Artistic quality", "A distinctive voice", "A developed body of work", "Commitment to your practice", "Contribution to the gallery"):
        need(_jv.count(_h) == 1 and _pv.count(_h) == 1, "L18 both pages must carry the five criteria once each: %s" % _h)
    need("never influenced by any fee, payment or commission arrangement" in _pv, "L18 the curatorial policy must say gallery order is never influenced by payment")
    for _n, _v in (("join.html", _jv), ("curatorial-policy.html", _pv), ("index.html", re.sub(r"\s+", " ", visible_text(home)))):
        need(not re.search(r"(?i)discount|waive|waiver|individual terms|variation|selection (?:board|panel|committee)|private invitation|invitation[- ]only|\b\d+ (?:places|artists only)\b|limited (?:places|number)", _v),
             "L18 %s mentions discounts, waivers, individual terms, a selection board, private invitations or a limit" % _n)
    _band = re.search(r"<!-- pa-artist-apply:begin -->(.*?)<!-- pa-artist-apply:end -->", home, re.S)
    need(_band is not None and home.count("<!-- pa-artist-apply:begin -->") == 1 and "f25InviteH" not in home, "L18 open: the homepage carries the artist band once, in place of the closed Founding 25 band")
    if _band:
        _bv = re.sub(r"\s+", " ", visible_text(_band.group(1)))
        need(re.findall(r'href="([^"]+)"', _band.group(1)) == ["join.html"] and re.sub(r"\s+([.,:])", r"\1", _bv).strip() == "Artists working in Ireland: artist submissions.",
             "L18 the homepage artist line must be the one understated line linking to Join PlotArt (design standard, 29 Nov 2026)")
        need(not re.search(r"\d|%|€|commission|fee|exclusiv|deserves", _bv, re.I), "L18 the homepage band carries figures, commercial terms or promotional wording")
    # the Artists' Gallery application link (founder decisions 16 Nov 2026; moved 21 Nov 2026, artwork first): once, as a
    # discreet link in the closing section, after the collection, linking to Join PlotArt's "A gallery of your own." section;
    # never in the introduction, which is the heading and then the artwork
    # design standard (29 Nov 2026): the gallery page carries no closing link band and no application link; Artist
    # submissions is a footer link on every page while submissions are open (L24)
    need(_gband is None and "pa-vg2-close" not in _gal, "L18 open: the gallery page carries a closing link band or application link (footer only, 29 Nov 2026)")
    need('data-pa-track="footer_join">Artist submissions</a>' in home, "L18 open: the footer must link to Artist submissions")
    need(re.search(r'<section class="pa-jn-sec" id="your-gallery">\s*<div class="pa-wrap pa-jn-grid">\s*<p class="pa-jn-k">The gallery</p>\s*<div><h2>A gallery of your own\.</h2>', _join) is not None, "L18 Join PlotArt must carry the your-gallery anchor on 'A gallery of your own.'")
    need(_ptr is not None and bool(_ptr.group(1).strip()), "L18 open: the Founding 25 page points to Join PlotArt")
    need("<form" not in _pol and "pa-apply.js" not in _pol, "L18 the curatorial policy has no form")
    need(_join.count("<form") == 1 and ('data-ap-form data-endpoint="%s" data-image-endpoint="%s/image"' % (GA_EP, GA_EP)) in _join, "L18 open: exactly one form posting only to the approved route")
    need('<script src="assets/pa-apply.js" defer></script>' in _join and os.path.exists(_jsp), "L18 open: the application script must ship with the page")
    _wsrc = open(os.path.join(ROOT, "worker", "art-space-register", "src", "index.js"), encoding="utf-8").read()
    for _const, _key in (("F25_ELIGIBILITY_TEXT", "eligibility"), ("F25_OWNERSHIP_TEXT", "ownership"), ("GA_PRIVACY_TEXT", "privacy")):
        _m = re.search(r'const %s =\s*"([^"]+)";' % _const, _wsrc)
        _p = re.search(r'data-ap-sentence="%s">([^<]*)<' % _key, _join)
        need(_m is not None and _p is not None and html.unescape(_p.group(1)) == _m.group(1), "L18 the %s confirmation differs from the Worker's %s" % (_key, _const))
    need('href="../privacy.html#plotart-artist-applications"' in _join, "L18 the form must link the privacy notice's artist applications section")
    need(not re.search(r'name="(?:living_gallery|location_public|address|eircode|phone|dob|date_of_birth|terms)"', _join), "L18 the application asks for something outside the approved form")
    need("nothing is published without your approval" in _jv, "L18 the confirmation must say nothing is published without the artist's approval")
    _js = open(_jsp, encoding="utf-8").read() if os.path.exists(_jsp) else ""
    need("localStorage" not in _js and "sessionStorage" not in _js and "document.cookie" not in _js and "console." not in _js and "credentials: 'omit'" in _js,
         "L18 the application script must store, log and send no credentials")

# L16 · Mobile Gallery (founder release authorisation, 3 Nov 2026): the concept is public, no gallery has joined.
_mgd = os.path.join(PA, "mobile-gallery", "mobile-gallery-data.js")
if os.path.exists(_mgd):
    _d = open(_mgd, encoding="utf-8").read()
    _prov = _d.split("window.MG_PROVIDERS", 1)[-1]
    need("status: 'participating'" not in _d and "evidence: null }" in _d, "L16 a Mobile Gallery provider is marked as participating")
    need(not re.search(r"\bnote:|contact:|commercial: '|€|per appointment|referral fee", _prov), "L16 the published provider data carries internal notes, contacts, terms or prices")
    need(not re.search(r"(?i)\b(?:our|official|approved|founding) partner|participating gallery'(?!\s*:)", _prov), "L16 the provider data claims a partnership")
    _js = open(os.path.join(PA, "mobile-gallery", "mobile-gallery.js"), encoding="utf-8").read()
    need("'Prospective Gallery — Participation Unconfirmed'" in _js and "Illustrative gallery profile." in _js and "Participation has not been confirmed." in _js,
         "L16 the Mobile Gallery cards or profile lose the unconfirmed-participation wording")
    need(not re.search(r"<form|fetch\(|sendBeacon|XMLHttpRequest|workers\.dev|airtable", _js + _d), "L16 Mobile Gallery collects or sends homeowner information")
    _mgi = open(os.path.join(PA, "mobile-gallery", "index.html"), encoding="utf-8").read()
    need("Developing Our Gallery Network" in _mgi and "appointments can’t yet be arranged through PlotArt" in _mgi, "L16 the Mobile Gallery page must say the network is developing and appointments can't yet be arranged")
    need("application/ld+json" not in _mgi + open(os.path.join(PA, "mobile-gallery", "gallery.html"), encoding="utf-8").read(), "L16 Mobile Gallery carries structured data")

# L19 · artist opportunity lists (16 Nov 2026): every list is exactly what the published galleries produce; only published
# artists appear; each artist page's "Open to" line matches its package; no private Opportunities answer appears anywhere.
_pk = SEO.public_packages(os.path.dirname(PA))
for _rel in OPP.PAGES:
    _fp = os.path.join(PA, _rel)
    if not os.path.exists(_fp):
        need(_rel != OPP.HUB, "L19 the artist opportunities page plotart/%s is missing" % _rel)
        continue
    _doc = open(_fp, encoding="utf-8").read()
    try:
        need(_doc == OPP.update(_doc, _rel, _pk, FEAT.choices(os.path.dirname(PA))), "L19 %s: the opportunity list differs from the published galleries" % _rel)
    except ValueError as _e:
        need(False, "L19 %s: %s" % (_rel, _e))
    need(not re.search(r"(?i)\b(?:participating artists?|confirmed (?:artists?|placements?)|now booking|book now|available now)\b", visible_text(OPP.REGION.search(_doc).group(0) if OPP.REGION.search(_doc) else "")),
         "L19 %s: the list presents interest as participation or a booking" % _rel)
_slugs = {p["artist"]["slug"] for p in _pk}
for _p in _pk:
    _a = _p["artist"]
    need(set(_a) <= {"slug", "display_name", "founding", "practice", "medium", "statement", "bio", "website", "instagram", "county", "portrait", "open_for_commissions", "open_to"}, "L19 %s: a published package carries an unexpected artist field" % _a["slug"])
    _ip = os.path.join(PA, "artists", _a["slug"], "index.html")
    if os.path.exists(_ip):
        _line = OPP.artist_line(_p)
        _h = open(_ip, encoding="utf-8").read()
        need((_line in _h) if _line else ("pa-ag-open" not in _h), "L19 artists/%s: the 'Open to' line does not match the published package" % _a["slug"])
for _rel in OPP.PAGES:
    _fp = os.path.join(PA, _rel)
    if os.path.exists(_fp) and OPP.REGION.search(open(_fp, encoding="utf-8").read()):
        for _s in re.findall(r'href="(?:\.\./)*artists/([a-z0-9-]+)/"', OPP.REGION.search(open(_fp, encoding="utf-8").read()).group(0)):
            need(_s in _slugs, "L19 %s lists an artist whose gallery is not published: %s" % (_rel, _s))

# L20 · the Contemporary gallery (one curated gallery, founder approval 26 Nov 2026): both generated regions are exactly
# what the page's own arrangement renders from the published galleries (the opening row: at most three, each the
# founder's work while eligible, never a substitute; then every other artist once, with their chosen or first eligible
# work); every image is a published derivative in that artist's gallery; every link goes to a published gallery or
# artwork page; and nothing outside the regions changes (pinned by the manifest).
_gp = os.path.join(PA, FEAT.PAGE)
if os.path.exists(_gp):
    _doc = open(_gp, encoding="utf-8").read()
    try:
        need(FEAT.consistent(_doc, _pk), "L20 gallery/index.html: the gallery differs from what its arrangement renders from the published galleries")
        _reg = FEAT.region(_doc)
        need(_doc.index(FEAT.FEAT_END) < _doc.index(VG_BEGIN.decode()), "L20 gallery/index.html: the opening row must sit above Explore the Gallery")
        need(len(re.findall(r'class="pa-op-item"', _reg)) <= FEAT.OPEN_MAX and "pa-fa-list" not in _reg and "Artists in Focus" not in _reg,
             "L20 gallery/index.html: the opening row holds more than three artists, or Artists in Focus returned")
        _both = _reg + _doc[_doc.index(VG_BEGIN.decode()):_doc.index(VG_END.decode())]
        for _s, _f in re.findall(r'src="\.\./artists/([a-z0-9-]+)/img/([a-z0-9-]+\.webp)"', _both):
            need(os.path.exists(os.path.join(PA, "artists", _s, "img", _f)), "L20 gallery/index.html: an image is not a published file: %s/%s" % (_s, _f))
        for _h in re.findall(r'href="\.\./(artists/[^"]+)"', _both):
            need(os.path.exists(os.path.join(PA, _h + ("index.html" if _h.endswith("/") else ""))), "L20 gallery/index.html: a link goes nowhere: " + _h)
        _out = re.findall(r'href="(?!\.\./artists/)[^"]*"', _reg)
        need(_out == [], "L20 gallery/index.html: the opening row links outside the artists' galleries")
    except ValueError as _e:
        need(False, "L20 gallery/index.html: %s" % _e)

# L22 · the homepage availability line (Commercial Conversion Sprint 1, founder approval 26 Nov 2026). Recomputed here
# INDEPENDENTLY of plotart_search_content: straight from every published gallery.json, without its helpers. Exactly one
# generated region, directly under the one heading; the three figures must match; the wording may not claim more than
# the data holds ("Irish", "for sale online", "buy online"); the two links go only to All Artworks and the approved
# under-€500 guide; and with nothing available there is no line at all.
if os.path.exists(os.path.join(PA, "index.html")):
    _h = home
    _b, _e = "<!-- pa-guide-collection:begin -->", "<!-- pa-guide-collection:end -->"
    need(_h.count(_b) == 1 and _h.count(_e) == 1, "L22 index.html must carry exactly one availability region")
    if _h.count(_b) == 1 and _h.count(_e) == 1:
        need(re.search(r'</ul>\s*' + re.escape(_b), _h) is not None and _h.index('<ul class="pa-gx-panels') < _h.index(_b),
             "L22 the availability line must sit directly after the gallery panels (design standard, 29 Nov 2026)")
        _reg = _h[_h.index(_b) + len(_b):_h.index(_e)]
        _works, _artists, _prices = 0, set(), []
        _adir = os.path.join(PA, "artists")
        for _gj in sorted(os.path.join(_adir, _d, "gallery.json") for _d in (os.listdir(_adir) if os.path.isdir(_adir) else []) if os.path.exists(os.path.join(_adir, _d, "gallery.json"))):
            _g = json.load(open(_gj, encoding="utf-8"))
            for _w in _g.get("works", []):
                if _w.get("availability") == "available":
                    _works += 1
                    _artists.add(_g["artist"]["slug"])
                    if _w.get("price_eur") and not _w.get("price_on_request"):
                        _prices.append(_w["price_eur"])
        _vt = re.sub(r"\s+", " ", visible_text(_reg)).strip()
        need(not re.search(r"(?i)\birish\b|for sale online|buy online|add to basket", _vt), "L22 the availability line claims more than the published data shows: " + _vt)
        if _works == 0:
            need(_vt == "", "L22 nothing is available, so the homepage must show no availability line")
        else:
            _want = "%d original %s by %d %s" % (_works, "work" if _works == 1 else "works", len(_artists), "artist" if len(_artists) == 1 else "artists")
            if _prices:
                _low = min(_prices)
                _want += ", from €" + "{:,}".format(_low)
            need(_vt.startswith(_want + " · Browse available artworks"), "L22 the availability line must read '%s · Browse available artworks →', found '%s'" % (_want, _vt))
            _links = re.findall(r'<a\b[^>]*href="([^"]+)"', _reg)
            need(_links == ["artworks/", "original-art-under-500/"]
                 and os.path.exists(os.path.join(PA, "artworks", "index.html"))
                 and os.path.exists(os.path.join(PA, "original-art-under-500", "index.html"))
                 and _reg.count('data-pa-track="home_browse_artworks"') == 1
                 and _reg.count('data-pa-track="home_browse_under_500"') == 1
                 and "Browse original art under €500" in _vt,
                 "L22 the availability line must link once to All Artworks and once to the under-€500 guide, found %s" % _links)

# L23 · the approved consent and analytics block (SEO and analytics package, founder approval 26 Nov 2026, section 1.2).
_L23_REDIRECTS = set(GX.LEGACY) | REDIRECT_FILES   # retired artist addresses (L25), 30 Nov 2026
for _d, _, _fs in os.walk(PA):
    for _f in _fs:
        if not _f.endswith(".html"):
            continue
        _rel = os.path.relpath(os.path.join(_d, _f), PA).replace(os.sep, "/")
        _doc = open(os.path.join(_d, _f), encoding="utf-8").read()
        if _rel in LEGAL_DOCS:
            need("<script" not in _doc.lower() and '<meta name="robots" content="noindex, nofollow">' in _doc and not re.search(r"(?i)googletagmanager|cookiebot|gtag\(", _doc),
                 "L23 %s is an agreement text and must carry no script and stay noindex" % _rel)
            continue
        if _rel in _L23_REDIRECTS:
            need(SHELL.ANALYTICS_HEAD not in _doc and "googletagmanager" not in _doc and "cookiebot" not in _doc.lower(),
                 "L23 %s is a redirect page and must carry no consent or analytics script" % _rel)
        else:
            need(SHELL.analytics_ok(_doc), "L23 %s must carry exactly the approved consent and analytics block, first in <head>, and no other third-party script" % _rel)
# L23 (consent architecture, founder approval 27 Nov 2026): the self-hosted consent module replaced Cookiebot. The block is
# checked against fixed expectations here, NOT against whatever plotart_shell currently says, so a changed block is refused:
#   1. Google Consent Mode defaults first, every signal denied except security_storage; advertising data redacted;
#   2. then exactly one script, the same-site module /assets/consent/site-consent.js, configured for GA4 G-PKKJ0RK6N8 with the
#      PlotArt content group and the cookie policy; no Cookiebot and no Google script in the page at all;
#   3. the module itself loads Google Analytics only from loadAnalytics(), only after an explicit Accept (or a stored Accept),
#      with advertising signals off, and removes _ga cookies when consent is absent or withdrawn.
_H = SHELL.ANALYTICS_HEAD
_pairs = dict(re.findall(r"\b(\w+_storage|ad_user_data|ad_personalization):\s*'(granted|denied)'", _H))
_srcs = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', _H)
need(_H.startswith('<script data-cookieconsent="ignore">') and "gtag('consent', 'default'" in _H
     and all(_pairs.get(k) == "denied" for k in ("ad_storage", "ad_user_data", "ad_personalization", "analytics_storage", "functionality_storage", "personalization_storage"))
     and [k for k, v in _pairs.items() if v == "granted"] == ["security_storage"] and "gtag('set', 'ads_data_redaction', true)" in _H,
     "L23 the consent defaults must come first and deny every signal except security_storage")
need(len(_srcs) == 1 and re.match(r"^/assets/consent/site-consent\.js(\?v=\d+)?$", _srcs[0]) and _H.index("gtag('consent', 'default'") < _H.index(_srcs[0])
     and 'data-ga="G-PKKJ0RK6N8"' in _H and 'data-content-group="PlotArt"' in _H and re.search(r'data-policy="[^"]*cookie-policy\.html', _H)
     and not re.search(r"(?i)cookiebot|googletagmanager|google-analytics\.com|gtag/js", _H),
     "L23 the analytics block must be the approved one: consent defaults (denied), then only the self-hosted consent module for GA4 G-PKKJ0RK6N8 (PlotArt); no Cookiebot or Google script")
_mod_path = next((x for x in (os.path.join(SITE, "assets", "consent", "site-consent.js"), os.path.join(ROOT, "assets", "consent", "site-consent.js")) if os.path.exists(x)), "")   # the site's copy, else this repository's (page-only fixtures)
_mod = re.sub(r"/\*.*?\*/", "", open(_mod_path, encoding="utf-8").read(), flags=re.S) if os.path.exists(_mod_path) else ""   # code only, without block comments
_la = re.search(r"function loadAnalytics\(\) \{(.*?)\n  \}", _mod, re.S)
_calls = re.findall(r"loadAnalytics\(\)", _mod)
need(bool(_la) and _mod.count("googletagmanager.com") == 1 and "googletagmanager.com" in _la.group(1)
     and len(_calls) == 2 and "if (statistics) loadAnalytics();" in _mod
     and "if (a === 'accept') choose(true);" in _mod and "apply(choice ? choice.statistics : null);" in _mod
     and "allow_google_signals: false" in _la.group(1) and "allow_ad_personalization_signals: false" in _la.group(1)
     and not re.search(r"(ad_storage|ad_user_data|ad_personalization):\s*'granted'", _mod)
     and "if (!choice) stopAnalytics();" in _mod and not re.search(r"(?i)cookiebot", _mod),
     "L23 the consent module must load Google Analytics only after Accept, with advertising signals off, and clear analytics cookies without consent")

# L24 · the design standard (founder approval 29 Nov 2026): one header, one footer, no second navigation
_l24 = []
for _rel in CHROME.pages(SITE):
    _t = open(os.path.join(PA, _rel), encoding="utf-8").read()
    try:
        _std = CHROME.standard(_rel, _t, SITE)
    except ValueError as _e:              # a gallery state the shell refuses (L21 reports it); the page cannot be the standard
        _std = ""
    if _std is not None and _std != _t:
        _l24.append(_rel)
    need('class="pa-pills' not in _t and "data-pa-dd" not in _t and 'class="pa-gtabs"' not in _t and "pa-vg2-close" not in _t,
         "L24 %s carries pills, a Galleries menu, gallery tabs or a closing navigation band" % _rel)
need(not _l24, "L24 %d page(s) do not carry the standard header and footer: %s (run atlas-tools/plotart-standard-chrome.py)" % (len(_l24), ", ".join(_l24[:8])))
# L25 · retired artist addresses (30 Nov 2026). Each old address holds exactly its listed redirect pages and nothing
# else (no gallery, image or package); each page is byte-for-byte the generated redirect to the new address; every new
# address is a published gallery; no published package uses a retired address.
need(not _RETIRED_OTHER, "L25 a retired artist address holds files other than its redirect pages: %s" % _RETIRED_OTHER[:5])
for _rel, _doc in sorted(REDIRECT_PAGES.items()):
    _fp = os.path.join(PA, _rel)
    need(os.path.exists(_fp) and open(_fp, encoding="utf-8").read() == _doc, "L25 %s is not the exact redirect page" % _rel)
for _old, _new in sorted(RETIRED.items()):
    need(_new in GALLERY_SLUGS and _old not in GALLERY_SLUGS, "L25 retired address %s must redirect to a published gallery (%s)" % (_old, _new))
for _f in sorted(f for f in ARTIST_FILES if f.endswith("/gallery.json")):
    need(json.load(open(os.path.join(PA, _f), encoding="utf-8"))["artist"]["slug"] not in RETIRED, "L25 %s uses a retired address" % _f)

# L26 · Original Art. For Everyone. (revised pitch, 20 Dec 2026): campaign invitation. No form, entry mechanism, prize value,
# date, confirmed sponsor, campaign artwork, PDF or funding claim; partnership conversations by email to the existing business address only;
# the master poster shown whole (the byte-identical master as fallback, its WebP derivatives as sources) with its AI label.
if OAFE_ON:
    _op = open(os.path.join(PA, OAFE_PAGE), encoding="utf-8").read()
    _ob = _op[_op.find('<main'):_op.find('</main>')] if '<main' in _op else _op
    _lotart_intro = ('<div class="oafe-title">\n'
                     '    <h1>LotArt</h1>\n'
                     '    <p>Original art giveaways and raffles, presented by PlotArt.</p>\n'
                     '    <p>New campaigns from PlotArt and our partners will be announced here.</p>\n'
                     '  </div>')
    need(_ob.count(_lotart_intro) == 1, "L26 the LotArt title and announcement have changed")
    _ot = visible_text(_ob.replace(_lotart_intro, "", 1))
    need("<form" not in _op.lower() and "<input" not in _op.lower(), "L26 the teaser page carries a form or input")
    need(not re.search(r"€|\beur\b|prize|win\b|winner|enter\b|entries|competition|giveaway|draw\b|funded|funding|backed by|\b20\d\d\b|january|february|march|april|may\b|june|july|august|september|october|november|december", _ot, re.I),
         "L26 the campaign page mentions an entry mechanism, prize, date or funding claim")
    need(not re.search(r'href="[^"]*\.pdf', _op, re.I), "L26 the teaser page links a PDF")
    _mails = re.findall(r'href="mailto:([^"?]+)', _ob)
    need(_mails == ["hello@plotnua.ie"], "L26 the teaser page must offer exactly one partnership email, to hello@plotnua.ie (found %s)" % _mails)
    _oafe_pitch = (
        "Original art enriches our lives. We want more people to experience the joy of owning it.",
        "Through Original Art. For Everyone., we are inviting an individual or business to sponsor the purchase of an original work by a practising Irish artist at their full agreed price. PlotArt would help the artwork find a home with someone who might otherwise struggle to afford original art.",
        "One artwork. Four benefits.",
        "For the patron",
        "An opportunity to champion Irish creativity, help widen access to art and lend their voice to a lasting cultural initiative.",
        "For the sponsor",
        "A meaningful way to support Irish creativity, demonstrate generosity, connect with new audiences and receive recognition for making art more accessible.",
        "For the artist",
        "A full-price sale, recognition for their creative work and the opportunity to reach new audiences.",
        "For the recipient",
        "The opportunity to own an original Irish artwork and enjoy it as part of everyday life.",
        "The people behind the initiative",
        "To be announced as the initiative develops.",
        "Patrons",
        "Sponsors",
        "Artists",
        "Recipients",
        "Be part of something new.",
        "Our ambition is to build a long-term programme of cultural partnerships. Through artist stories, social media and potential press and podcast coverage, we hope to celebrate the work, recognise the sponsor and share the story of the artwork finding its new home, with the recipient's consent.",
        "We are in the early stages of designing the initiative and welcome ideas from individuals, businesses, cultural patrons and creative partners, including new ways to share the story through poetry, spoken word and other creative approaches. A fair recipient selection process and its terms will be agreed before launch.",
        "Partner with us",
    )
    need(" ".join(_ot.split()) == " ".join(_oafe_pitch),
         "L26 the campaign page's approved wording has changed")
    _imgs = re.findall(r'(?:src|srcset)="([^"]+)"', _ob)
    need(sorted({u.split()[0] for x in _imgs for u in x.split(",")}) == ["../assets/campaign/original-art-for-everyone-1086.webp", "../assets/campaign/original-art-for-everyone-720.webp", "../assets/campaign/original-art-for-everyone.png"],
         "L26 the teaser page shows an image other than the approved poster (%s)" % _imgs)
    # PN-FDR-2026-12-03-OAFE-POSTER-CAPTION: no visible caption for this campaign graphic only; its alt text discloses it
    need(all("AI-generated campaign graphic" in a for a in re.findall(r'<img\b[^>]*\balt="([^"]*)"', _ob)) and "<img" in _ob,
         "L26 the poster's alt text must disclose the AI generation (PN-FDR-2026-12-03-OAFE-POSTER-CAPTION)")
    need(re.search(r'<h1\b', _ob) is not None, "L26 the teaser page has no heading")

# L27 · small public usability improvements (8 Dec 2026). These are shared-asset enhancements: existing static links remain
# usable without JavaScript, while the shared script adds the prominent controls consistently to every artwork page.
_l27_css = open(os.path.join(PA, "assets", "plotart.css"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "assets", "plotart.css")) else ""
_l27_js = open(os.path.join(PA, "assets", "plotart.js"), encoding="utf-8").read() if os.path.exists(os.path.join(PA, "assets", "plotart.js")) else ""
need(all(x in _l27_js for x in ('pa-lb-prev', 'pa-lb-next', "e.key === 'ArrowLeft'", "e.key === 'ArrowRight'", 'pa-lb-count'))
     and all(x in _l27_css for x in ('.pa-lb-step', '.pa-lb-prev', '.pa-lb-next', '.pa-lb-count')),
     "L27 the enlarged-image viewer must have visible previous/next controls, a position count and Left/Right keyboard navigation")
need(all(x in _l27_js for x in ('pa-aw-stage', 'pa-aw-near-nav', 'pa-aw-near--', "pageNav.querySelector('a[rel=\"' + rel + '\"]')"))
     and 'pa-aw-near-t' not in _l27_js
     and all(x in _l27_css for x in ('.pa-aw-stage', '.pa-aw-near-nav', 'inset:50% 0 auto', 'width:44px', 'height:44px')),
     "L27 artwork pages must copy their real previous/next links into compact arrow-only controls midway beside the painting")
_l27_home = open(os.path.join(PA, "index.html"), encoding="utf-8").read()
_l27_gallery = open(os.path.join(PA, "gallery", "index.html"), encoding="utf-8").read()
need('class="pa-wrap pa-klarna-top"' in _l27_home
     and 'class="pa-vg2-actions"' in _l27_gallery
     and 'id="klarna" class="pa-klarna-mini"' in _l27_gallery
     and '>Selected artworks</span></a>' in _l27_gallery
     and 'Explore the works and payment options' not in _l27_gallery
     and re.search(r"\.pa-klarna-top\s*\{[^}]*display:\s*flex", _l27_css)
     and re.search(r"\.pa-klarna-top \.pa-klarna\s*\{[^}]*width:\s*fit-content", _l27_css)
     and re.search(r"\.pa-vg2-actions\s*\{[^}]*align-items:\s*flex-end", _l27_css)
     and re.search(r"\.pa-klarna-mini\s*\{[^}]*width:\s*fit-content", _l27_css),
     "L27 Klarna must stay compact on the homepage and sit beneath All artworks in the Contemporary action column")
_l27_ig = re.findall(r"\.pa-head--std a\.pa-ig\s*\{([^}]*)", _l27_css)
need(any('width:48px' in _r.replace(' ', '') and 'height:48px' in _r.replace(' ', '') for _r in _l27_ig)
     and re.search(r"\.pa-head--std a\.pa-ig svg\s*\{[^}]*width:\s*26px;[^}]*height:\s*26px", _l27_css),
     "L27 the standard-header Instagram control must be a prominent 48 px target with a 26 px icon")

# L28 · the small badge is derived from the same narrow eligibility rule as the full Klarna artwork notice. Test all
# artwork-card renderers directly so a later publication cannot add a badge to a merely priced or available work. Public
# artist website links preserve PlotArt by opening in a new tab; internal links remain unchanged.
_l28_pkgs = SEO.public_packages(SITE)
_l28_pigsy = next((p for p in _l28_pkgs if p["artist"]["slug"] == "pigsy"), None)
_l28_eligible = [w for w in (_l28_pigsy or {}).get("works", []) if P.klarna_pilot_work(_l28_pigsy["artist"], w)]
need(_l28_pigsy is not None and {w["id"] for w in _l28_eligible} == P.KLARNA_PIGSY_WORKS,
     "L28 the public Klarna works must match the payment pilot's exact eligible works")
if _l28_eligible:
    _l28_w = _l28_eligible[0]
    _l28_im = P.main_image(_l28_w)
    need(all('class="pa-klarna-badge pa-klarna-badge--card"' in rendered for rendered in (
            P.work_tile(_l28_pigsy, _l28_w, "100vw"), C.collection_card(_l28_pigsy, _l28_w, 1),
            FEAT._credit(_l28_pigsy, _l28_w, _l28_im, "../artists/pigsy/%s.html" % _l28_w["slug"]))),
         "L28 every artwork-card renderer must mark an eligible work with the compact Klarna badge")
    _l28_other = next((w for w in _l28_pigsy["works"] if not P.klarna_pilot_work(_l28_pigsy["artist"], w)), None)
    need(_l28_other is not None and 'pa-klarna-badge--card' not in P.work_tile(_l28_pigsy, _l28_other, "100vw"),
         "L28 an artwork outside the payment pilot must not receive a Klarna badge")
need(re.search(r"\.pa-klarna-badge--card\s*\{[^}]*padding:\s*\.08rem \.4rem;[^}]*font-size:\s*\.72rem", _l27_css, re.S) is not None,
     "L28 the artwork Klarna badge must remain compact")
for _l28_pkg in _l28_pkgs:
    if not _l28_pkg["artist"].get("website"):
        continue
    _l28_page = open(os.path.join(PA, "artists", _l28_pkg["artist"]["slug"], "index.html"), encoding="utf-8").read()
    _l28_link = re.search(r'<a\b([^>]*data-pa-track="artist_website"[^>]*)>', _l28_page)
    need(_l28_link is not None and 'target="_blank"' in _l28_link.group(1) and 'rel="noopener nofollow"' in _l28_link.group(1)
         and "opens in a new tab" in _l28_page,
         "L28 %s artist website must open in a new tab" % _l28_pkg["artist"]["slug"])
if problems:
    print("PLOTART LAUNCH · FAILED (%d)" % len(problems))
    for x in problems:
        print("  " + x)
    sys.exit(1)
print("PLOTART LAUNCH · OK — L1-L28 on %d pages · applications %s · artist applications %s · Art for Hire %s (%d demonstration names checked absent)" % (len(PAGES), STATE, GA_STATE, ("ON" + (", enquiry form on" if HIRE_FORM else "")) if HIRE_ON else "off", len(demo_names)))
