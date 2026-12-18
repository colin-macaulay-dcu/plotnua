"""PlotArt page shell for artist gallery pages (Phase 3, 29 Oct 2026).

The production content pipeline (atlas-tools/plotart-gallery-publish.py, on main) renders artist gallery pages
WITHOUT the full PlotArt builder. This module reproduces exactly the launch page shell that build-plotart.py's
page() writes for a gallery page (Virtual Gallery pill current, artist fine print, founder-controlled indexing);
prove-plotart-galleries.py requires the two to be byte-identical, so they cannot drift apart.
"""
import html
import re
import plotart_seo as SEO

E = lambda s: html.escape(str(s), quote=True)

# Analytics (SEO and analytics package, founder approval 26 Nov 2026, section 1.2): the one approved head block, identical
# to PlotNua's except content_group. Consent Mode v2 defaults (Basic: everything denied until the visitor allows statistics;
# exempt from Cookiebot's blocking so it runs first), then the existing Cookiebot banner (domain group b8abbc45..., auto-
# blocking), then the existing GA4 property G-PKKJ0RK6N8, which Cookiebot holds back until consent. It is the first script
# in <head> of every PlotArt page, directly after the viewport meta (charset stays within the first 1024 bytes). Every
# PlotArt builder writes it from here; atlas-tools/plotart-analytics-head.py applies the same block to hand-built and
# already-published pages; prove-plotart-launch.py L23 and prove-plotart-wall-size.py check it is exactly this and nothing else.
COOKIEBOT_CBID = "b8abbc45-15b0-4d27-8f95-83ebd240a305"
GA4_ID = "G-PKKJ0RK6N8"
# Consent migration (prepared 27 Nov 2026, not released): PlotArt pages on plotnua.ie use the shared consent module with
# plotnua.ie's own consent record; Cookiebot and the static Google tag are gone (see seo_pn_consent.py).
import seo_pn_consent as _consent
ANALYTICS_HEAD = _consent.PLOTART_HEAD
_VIEWPORT = re.compile(r'<head>\n<meta charset="utf-8">\n<meta name="viewport" content="[^"]*">\n')


def with_analytics(doc):
    """doc with the approved analytics block directly after its viewport meta (unchanged if it is already there).
    Refuses a page whose head does not open with charset + viewport, or that holds any other copy of the block."""
    m = _VIEWPORT.search(doc)
    if not m or doc.count("<head>") != 1:
        raise ValueError("the page's <head> does not open with the charset and viewport metas")
    if doc[m.end():m.end() + len(ANALYTICS_HEAD)] == ANALYTICS_HEAD and doc.count(ANALYTICS_HEAD) == 1:
        return doc
    if "googletagmanager.com" in doc or "consent.cookiebot.com" in doc or "dataLayer" in doc:
        raise ValueError("the page already carries another analytics or consent script")
    return doc[:m.end()] + ANALYTICS_HEAD + doc[m.end():]


def analytics_ok(doc):
    """True when the approved block is present exactly once, first in <head> after charset and viewport, and the page loads
    no other third-party script (every other <script src> is same-site)."""
    m = _VIEWPORT.search(doc)
    if not m or doc[m.end():m.end() + len(ANALYTICS_HEAD)] != ANALYTICS_HEAD or doc.count(ANALYTICS_HEAD) != 1:
        return False
    rest = doc[:m.end()] + doc[m.end() + len(ANALYTICS_HEAD):]
    return not re.search(r'<script\b[^>]*\bsrc="(?:https?:)?//', rest) and "dataLayer" not in rest and "gtag(" not in rest
ARTIST_FINE = ("Artworks in this gallery are offered by the artist. PlotArt introduces buyers to artists. The artist is the "
               "seller and arranges delivery. Photographs of artworks are supplied by the artist and credited where taken by someone else.")
# Art for Hire (Stage 3B-4): the fourth gallery tab. OFF until the founder releases the Art for Hire page; with it off every
# page this module writes is byte-identical to before. (atlas-tools/plotart-hire-nav.py, the old pill patch, is retired.)
# Art for Business (15 Dec 2026): the page at art-for-hire/ is now "Art for Business" (buy, commission, hire). The address,
# incoming links, the #pricing anchors and the nav_art_for_hire tracking names are kept.
HIRE_NAV = False
BUSINESS_LABEL = "Art for Business"
HIRE_PILL = ("hire", "art-for-hire/", BUSINESS_LABEL, "nav_art_for_hire")
# Services (founder brief 19 Nov 2026): the "Art Services & Providers" page, the last PlotArt tab before PlotNua ↗, on every
# PlotArt page. atlas-tools/plotart-services-nav.py adds the same tab to hand-built and already-published pages.
SERVICES_PILL = ("services", "services.html", "Services", "nav_services")
# Withdrawn 19 Nov 2026 (founder: both providers asked for changes): the tab appears only while the launch switch
# services_page is on, so no publication can restore it by accident.
SERVICES_NAV = SEO.switches().get("services_page") is True


# The existing PlotArt Studio (Cloudflare Access one-time code sign-in). Linked from the footer and the For artists page
# (founder decision 17 Nov 2026); the address itself is public, the Studio stays behind its sign-in.
STUDIO = "https://plotart-studio.colin-a41.workers.dev/"
# Artist Login (founder brief 17 Nov 2026): one off-white pill at the right-hand end of every PlotArt header, outside the
# gallery pills and outside the phone Menu (so it stays visible on phones and is never listed twice). It only links to the
# existing Studio; signing in stays with the Studio's Cloudflare Access one-time code.
LOGIN = '<a class="pa-login" href="%s" data-pa-track="nav_artist_login">Artist Login</a>' % STUDIO
FOOT_ARTISTS = '<li><a href="%s" data-pa-track="footer_artist_studio">Artist Studio</a></li><li><a href="{R}for-artists.html" data-pa-track="footer_for_artists">For artists</a></li>' % STUDIO


# Three galleries (founder approval of Phase A, 24 Nov 2026; final curatorial identity agreed by the founder 25 Nov 2026):
#   Contemporary (artistic expression) at gallery/, the existing Artists' Gallery (same address, same collection);
#   Spaces (the spaces we inhabit, encounter and imagine) at spaces/; Being (our existence) at being/.
# Spaces and Being are shown "In preparation" until the founder opens them (launch switches spaces_gallery_state /
# being_gallery_state). Functional labels carry no full stop; the full stop is the editorial treatment of the homepage
# entrances and the gallery headings only (build-plotart-galleries.py). Former addresses environment/, landscape/,
# places-and-spaces/ and portraiture/ are generated redirect pages. atlas-tools/plotart-galleries-nav.py applies exactly this markup to hand-built and
# already-published pages; prove-plotart-launch.py L11 and L21 check it.
# Everyday (founder brief 15 Dec 2026): the fourth permanent gallery, at everyday/ (plotart.ie/everyday/). It is ALWAYS OPEN,
# like Contemporary: its launch switch everyday_gallery_state may only be "open", and an empty Everyday shows its
# growing-gallery note (plotart_featured.EMPTY_NOTES), never "In preparation".
GALLERIES = (("contemporary", "gallery/", "Contemporary", "nav_gallery_contemporary"),
             ("spaces", "spaces/", "Spaces", "nav_gallery_spaces"),
             ("being", "being/", "Being", "nav_gallery_being"),
             ("everyday", "everyday/", "Everyday", "nav_gallery_everyday"))
GALLERY_STATES = ("in_preparation", "open")   # Phase E (founder decision 29 Nov 2026): Spaces opens; guard L21 checks each state
ALWAYS_OPEN = ("contemporary", "everyday")
FOOT_GALLERIES = ('<li><a href="{R}gallery/">Contemporary</a></li><li><a href="{R}spaces/">Spaces</a></li>'
                  '<li><a href="{R}being/">Being</a></li><li><a href="{R}everyday/">Everyday</a></li><li><a href="{R}mobile-gallery/">Mobile Gallery</a></li>')
PREP_NOTE = '<span class="pa-dd-note">In preparation</span>'


def gallery_state(key):
    """'open' for Contemporary; for a new gallery, its launch switch (anything but 'in_preparation' is refused here).
    Everyday is always open: its switch must say "open" (any other value is refused, so it can never show as waiting)."""
    if key == "contemporary":
        return "open"
    st = SEO.switches().get(key + "_gallery_state")
    if key in ALWAYS_OPEN and st != "open":
        raise ValueError("%s_gallery_state must be 'open': %s is always open, not %r" % (key, key, st))
    if st not in GALLERY_STATES:
        raise ValueError("%s_gallery_state must be one of %s, not %r" % (key, GALLERY_STATES, st))
    return st


def galleries_menu(R, current, mg_href=None):
    """The header's Galleries menu: the galleries. current: a gallery key marks that page's link (aria-current); "vg" (an
    artist's gallery or artwork page, all of which are in Contemporary today) marks only the menu itself as the current section.
    Mobile Gallery is no longer in this menu: it is its own pill again, straight after this menu (founder decisions 25 Nov 2026;
    mobile_gallery_pill). mg_href is accepted for compatibility and ignored."""
    keys = {g[0] for g in GALLERIES}
    links = []
    for key, href, label, track in GALLERIES:
        links.append('<a class="pa-dd-link" href="%s%s"%s data-pa-track="%s">%s%s</a>' % (
            R, href, ' aria-current="page"' if key == current else "", track, label,
            PREP_NOTE if gallery_state(key) == "in_preparation" else ""))
    return ('<details class="pa-dd%s" data-pa-dd><summary class="pa-pill pa-pill--dd">Galleries</summary>'
            '<div class="pa-dd-panel">%s</div></details>') % (" is-current" if current in keys | {"vg"} else "", "".join(links))


def mobile_gallery_pill(href, current=False):
    """Mobile Gallery's own pill in the primary navigation, straight after the Galleries menu and before Living Gallery and
    Art for Hire, the order of the homepage's Beyond the Gallery tiles (founder decision, 25 Nov 2026)."""
    return '<a class="pa-pill" href="%s"%s data-pa-track="nav_mobile_gallery">Mobile Gallery</a>' % (href, ' aria-current="page"' if current else "")


# Host Art (founder decision 28 Nov 2026): labels no PlotArt page may carry again. The launch guard (L21) refuses any page
# with one, so a later Studio publication or generator change cannot bring the old terminology back.
HOST_ART_OLD = (r'data-pa-track="nav_living_gallery(?:_menu)?">Living Gallery</a>',
                r'<li><a href="[^"]*living-gallery\.html">Living Gallery</a></li>',
                # Host Art retired from navigation and footer (founder, 3 Dec 2026 17:43): never back under either name
                r'data-pa-track="nav_living_gallery(?:_menu)?"',
                r'<li><a href="[^"]*living-gallery\.html">[^<]*</a></li>',
                r'data-pa-track="artist_opportunity_link">(?:Living Gallery|Hotels and workplaces)</a>')


def menu_items(nav):
    """The phone Menu links, in header order, from the header navigation (pills and Galleries menu links alike)."""
    import re as _re
    items = []
    for a in _re.findall(r'<a\b[^>]*>.*?</a>', nav, _re.S):
        a2 = _re.sub(r'class="[^"]*"', 'class="%s"' % ('pn-sm-link is-out' if 'pa-pill--out' in a else 'pn-sm-link'), a, 1)
        items.append(_re.sub(r'\sdata-pa-track="([^"]*)"', r' data-pa-track="\1_menu"', a2))
    return items


def gallery_tabs(R, current):
    """The tabs shared by the gallery pages (Phase A): the same galleries, the current one marked."""
    tabs = "".join('<li><a class="pa-gtab" href="%s%s"%s data-pa-track="gallery_tab_%s">%s%s</a></li>' % (
        R, href, ' aria-current="page"' if key == current else "", key, label,
        PREP_NOTE.replace("pa-dd-note", "pa-gtab-note") if gallery_state(key) == "in_preparation" else "")
        for key, href, label, _t in GALLERIES)
    return ('<nav class="pa-gtabs" aria-label="PlotArt galleries"><div class="pa-wrap"><ul class="pa-gtabs-list">%s</ul></div></nav>' % tabs)


# ---------------------------------------------------------------------------------------------------------------------
# PlotArt design standard (founder approval 29 Nov 2026, "PlotArt — Final simplification approval"):
#   the header provides navigation, the page provides content, the footer provides supporting links.
# ONE header and ONE footer for every public PlotArt page. This module writes them; atlas-tools/plotart-standard-chrome.py
# applies exactly the same markup to hand-built and already-published pages, and the launch guard (L24) refuses any PlotArt
# page whose header or footer differs from std_header()/std_footer(). No other navigation is added: no Galleries menu,
# no gallery tabs, no pills; Mobile Gallery (View art at home), Services, guides and the Studio are footer links.
NAV_GALLERY_KEYS = {"contemporary": "contemporary", "vg": "contemporary", "spaces": "spaces", "being": "being", "everyday": "everyday",
                    "gallery:contemporary": "contemporary", "gallery:spaces": "spaces", "gallery:being": "being", "gallery:everyday": "everyday"}
# Host Art / the Living Gallery retired as a PlotArt service (founder, 3 Dec 2026 17:26 and 17:43): no navigation item.
NAV_COMMERCIAL = (("hire", "art-for-hire/", BUSINESS_LABEL, "nav_art_for_hire"),)   # Art for Business, 15 Dec 2026
# Art Services (founder brief 17 Dec 2026, "Improve Art Services visibility"): the independent providers directory, straight
# after Art for Business in the principal navigation and the phone Menu, labelled "Art Services" (not the generic "Services").
# Shown only while the launch switch services_page is on, like the footer link, so no publication can show it by accident.
NAV_SERVICES = ("services", "services.html", "Art Services", "nav_art_services")
# Original Art. For Everyone. (founder brief, 3 Dec 2026): one discreet campaign link after the gallery and commercial links,
# shown only while the campaign teaser page is switched on (launch switch oafe_page).
CAMPAIGN_LINK = ("oafe", "original-art-for-everyone/", "Original Art. For Everyone.", "nav_original_art_for_everyone")
PLOTNUA_PILL = ('<a class="pa-pill pa-pill--out" href="%sindex.html" data-pa-track="cross_plotnua_home"><span class="pa-pn" style="display:inline-flex;align-items:baseline;white-space:nowrap">'
                '<img class="pa-pn-p" src="/assets/brand/plotnua-icon-transparent.svg" alt="" width="18" height="18" style="display:block;flex:none;max-width:none;width:1.22em;height:1.22em;margin:-0.27em -0.2em 0 -0.29em;position:relative;top:0.215em">'
                '<span class="pa-sr">P</span>lotNua</span> <span aria-hidden="true">↗</span></a>')
STD_LOGIN = '<a class="pa-ulogin" href="%s" data-pa-track="nav_artist_login">Artist login</a>' % STUDIO
_MENU_ICON = ('<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" focusable="false">'
              '<path class="pn-menu-l1" d="M3.5 6h13"/><path class="pn-menu-l2" d="M3.5 10h13"/><path class="pn-menu-l3" d="M3.5 14h13"/></svg>')


def std_nav_current(current):
    """The principal-navigation key a page's 'current' marks: a gallery key, 'lg' (Host Art), 'hire' or None."""
    return NAV_GALLERY_KEYS.get(current, current if current in ("lg", "hire", "services", "oafe") else None)


def std_header(R, T, current=None, hire_nav=None):
    """The one PlotArt header. R: relative path to plotart/; T: to the site root. current: see std_nav_current."""
    hire_nav = HIRE_NAV if hire_nav is None else hire_nav
    cur = std_nav_current(current)
    gallery_links, gallery_menu = [], []
    for key, href, label, track in GALLERIES:
        ac = (' aria-current="page"' if current == key else ' aria-current="true"') if key == cur else ""
        gallery_links.append('<a class="pa-nav-g" href="%s%s"%s data-pa-track="%s">%s</a>' % (R, href, ac, track, label))
        gallery_menu.append('<a class="pn-sm-link" href="%s%s"%s data-pa-track="%s_menu">%s%s</a>' % (
            R, href, ac, track, label, PREP_NOTE if gallery_state(key) == "in_preparation" else ""))
    # The four named galleries are one distinct part of PlotArt, not four unrelated site links. The visible group label makes
    # that hierarchy explicit; the permanent gallery accents in plotart.css reinforce it without asking colour to carry the
    # meaning on its own. The phone Menu repeats the same hierarchy in text.
    links = ['<span class="pa-nav-gallery-group"><span class="pa-nav-gallery-label">Galleries</span>%s</span>' % "".join(gallery_links)]
    menu = ['<span class="pn-sm-group-label">Galleries</span>'] + gallery_menu + ['<span class="pn-sm-group-label pn-sm-group-label--more">More from PlotArt</span>']
    for key, href, label, track in NAV_COMMERCIAL:
        if key == "hire" and not hire_nav:
            continue
        ac = ' aria-current="page"' if key == cur else ""
        links.append('<a class="pa-nav-c" href="%s%s"%s data-pa-track="%s">%s</a>' % (R, href, ac, track, label))
        menu.append('<a class="pn-sm-link" href="%s%s"%s data-pa-track="%s_menu">%s</a>' % (R, href, ac, track, label))
    if SEO.switches().get("services_page") is True:
        key, href, label, track = NAV_SERVICES
        ac = ' aria-current="page"' if key == cur else ""
        links.append('<a class="pa-nav-c" href="%s%s"%s data-pa-track="%s">%s</a>' % (R, href, ac, track, label))
        menu.append('<a class="pn-sm-link" href="%s%s"%s data-pa-track="%s_menu">%s</a>' % (R, href, ac, track, label))
    if SEO.switches().get("oafe_page") is True:
        key, href, label, track = CAMPAIGN_LINK
        ac = ' aria-current="page"' if key == cur else ""
        links.append('<a class="pa-nav-x" href="%s%s"%s data-pa-track="%s">%s</a>' % (R, href, ac, track, label))
        menu.append('<a class="pn-sm-link" href="%s%s"%s data-pa-track="%s_menu">%s</a>' % (R, href, ac, track, label))
    pill = PLOTNUA_PILL % T
    menu.append(pill.replace('class="pa-pill pa-pill--out"', 'class="pn-sm-link is-out"').replace('"cross_plotnua_home"', '"cross_plotnua_home_menu"'))
    menu.append(STD_LOGIN.replace('class="pa-ulogin"', 'class="pn-sm-link"').replace('"nav_artist_login"', '"nav_artist_login_menu"'))
    return ('<header class="pa-head pa-head--std">\n  <div class="pa-wrap">\n'
            '    <a class="pa-brand" href="%sindex.html" aria-label="PlotArt home" data-pa-track="nav_logo_home"><img class="pa-logo" src="/assets/brand/plotart-logo-stacked.svg" width="63" height="62" alt=""></a>\n'
            '    <nav class="pa-nav" aria-label="PlotArt">%s</nav>\n'
            '    <div class="pa-util">%s%s</div>\n' + '    ' + HEAD_IG + '\n' +
            '    <details class="pn-sm" data-pn-menu><summary class="pn-sm-btn">%s<span>Menu</span></summary><div class="pn-sm-panel">%s</div></details>\n'
            '  </div>\n</header>') % (R, "".join(links), pill, STD_LOGIN, _MENU_ICON, "".join(menu))


def std_footer_columns(R, T):
    sw = SEO.switches()
    L = lambda href, label, track=None: '<li><a href="%s"%s>%s</a></li>' % (href, ' data-pa-track="%s"' % track if track else "", label)
    galleries = [L(R + h, l) for _k, h, l, _t in GALLERIES] + [L(R + "artworks/", "All artworks", "footer_all_artworks")]
    buying = [L(R + "buy-original-art-ireland.html", "Buying original art"), L(R + "art-size-calculator.html", "Art size calculator"),
              L(R + "mobile-gallery/", "View art at home", "footer_view_at_home"), L(R + "large-artworks/", "Large artworks"),
              L(R + "abstract-contemporary-art-ireland.html", "Abstract and contemporary art"), L(R + "choose-art-for-living-room.html", "Art for a living room")]
    services = ([L(R + "art-for-hire/", BUSINESS_LABEL)] if sw.get("art_for_hire_page") is True else []) + [
        L(R + "commissions/", "Commissions"), L(R + "art-for-offices/", "Art for offices")] + (
        [L(R + "services.html", "Art Services &amp; Providers", "footer_art_services")] if sw.get("services_page") is True else [])
    artists = ([L(R + "join.html", "Artist submissions", "footer_join")] if sw.get("gallery_application_state") == "open" else []) + [
        L(R + "for-artists.html", "How PlotArt works with artists", "footer_for_artists"), L(STUDIO, "Artist Studio", "footer_artist_studio"),
        L(R + "about.html", "About PlotArt")]
    plotnua = [L(T + "discovery-a-home-for-art.html", "A Home for Art", "cross_home_for_art"), L(T + "discoveries.html", "Discovery Library", "cross_discoveries"),
               L(T + "contact.html", "Contact"), L(T + "privacy.html", "Privacy"), L(T + "terms.html#legal-information", "Terms and legal information")]
    return (("Galleries", galleries), ("Buying art", buying), ("Services", services), ("For artists", artists), ("PlotNua", plotnua))


# PlotArt's official Instagram (founder, 29 Nov 2026): a quiet icon in the header (visible on every width, outside the mobile menu)
# and a secondary text link in the footer. PlotNua's own @plot.nua links live on PlotNua pages only.
IG_URL = "https://www.instagram.com/plotart.ie/"
IG_ICON = ('<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" '
           'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/>'
           '<circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none"/></svg>')
HEAD_IG = ('<a class="pa-ig" href="%s" target="_blank" rel="noopener" aria-label="PlotArt on Instagram (opens in a new tab)" '
           'data-pa-track="nav_instagram">%s</a>' % (IG_URL, IG_ICON))
FOOT_SOCIAL = ('<p class="pa-foot-social"><a href="%s" target="_blank" rel="noopener" data-pa-track="footer_instagram">%s'
               '<span>Follow PlotArt on Instagram</span><span class="pa-sr"> (opens in a new tab)</span></a></p>' % (IG_URL, IG_ICON))


def std_footer(R, T, fine):
    """The one PlotArt footer: brand line, five columns of supporting links, then the page's own fine print."""
    cols = "".join('\n    <div><h2>%s</h2><ul>%s</ul></div>' % (h, "".join(ls)) for h, ls in std_footer_columns(R, T))
    return ('<footer class="pa-foot pa-foot--std">\n  <div class="pa-wrap">\n'
            '    <div class="pa-foot-brand"><img src="/assets/brand/plotart-logo-stacked.svg" width="44" height="43" alt=""><p>Independently curated. Artist-led. Rooted in Ireland.</p>'
            '<p>Part of <a href="%sindex.html" data-pa-track="cross_plotnua_footer">PlotNua</a>, the Irish home-discovery platform.</p>' + FOOT_SOCIAL + '</div>%s\n'
            '%s  </div>\n</footer>') % (T, cols, '    <p class="fine">%s</p>\n' % fine if fine else "")


def artist_page(path, title, desc, body, scripts=("plotart.js",), current="vg", hire_nav=None, fine=ARTIST_FINE, styles=(), services_nav=None, body_class="", head_extra=""):
    hire_nav = HIRE_NAV if hire_nav is None else hire_nav
    services_nav = SERVICES_NAV if services_nav is None else services_nav
    depth = path.count("/")
    R = "../" * depth
    T = "../" * (depth + 1)
    header = std_header(R, T, current, hire_nav)
    sc = "".join('<script src="%sassets/%s" defer></script>' % (R, s) for s in scripts)
    robots = SEO.head(path, title, desc)
    return path, """<!DOCTYPE html>
<html lang="en-IE" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{analytics}<title>{title}</title>
<meta name="description" content="{desc}">
{robots}
<meta name="theme-color" content="#27282A">
<link rel="icon" href="/assets/brand/plotart-favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/brand/plotart-apple-touch-180.png">
<link rel="preload" href="/plotart/assets/fonts/hanken-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/plotart/assets/fonts/instrument-serif-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/plotart/assets/fonts/plotart-fonts.css?v=1">
<link rel="stylesheet" href="{R}assets/plotart.css">{styles}
<link rel="stylesheet" href="/assets/identity/pn-section-menu.css?v=1">{head_extra}
<script>document.documentElement.classList.remove('no-js');</script>
</head>
<body class="pa{body_class}">
<a class="pa-skip" href="#main">Skip to content</a>
{header}
<main id="main">
{body}
</main>
{footer}
{sc}
<script src="/assets/identity/pn-menu.js?v=1" defer></script>
</body>
</html>
""".format(analytics=ANALYTICS_HEAD, title=E(title), desc=E(desc), robots=robots, R=R, T=T, header=header, body=body, footer=std_footer(R, T, fine), sc=sc,
           styles="".join('\n<link rel="stylesheet" href="%s">' % s for s in styles),
           body_class=(" " + body_class) if body_class else "", head_extra=head_extra)
