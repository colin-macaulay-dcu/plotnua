#!/usr/bin/env python3
"""PlotArt · Art for Hire page builder (Stage 3B-4, development 10 Nov 2026). NOT RUN ON THE PUBLIC SITE.

Writes ROOT/plotart/art-for-hire/ (index.html, art-for-hire.css, hire-live.js) from:
  * the Studio's hire catalogue (GET /api/pipeline/hire-catalogue: listed works only, approved public fields only), and
  * each artist's EXISTING published gallery (ROOT/plotart/artists/<slug>/gallery.json) for the image, title, medium and
    size. Images are the files already published in plotart/artists/<slug>/img/: nothing is copied or re-cropped.

  python3 atlas-tools/plotart-hire-page.py ROOT --catalogue FILE --api https://<relay> [--enquiries-form]

Refuses (writes nothing) if a catalogue row names a work that is not in that artist's approved, published gallery and
available there, or carries any private field. Every card is written HIDDEN: the page script shows a card only while the
live check confirms it (fails closed). With no listed works the page shows its empty state and nothing else.
--enquiries-form is for the founder's release after legal and privacy approval; without it no enquiry form exists."""
import argparse
import hashlib
import html
import json
import os
import re
import shutil
import sys
from urllib.parse import quote

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import plotart_shell as SHELL  # noqa: E402
import plotart_business_rental as BUSINESS
import plotart_hire_scenes as SCENES  # noqa: E402
import plotart_opportunities as OPP  # noqa: E402  (artist opportunity lists, 16 Nov 2026)
import plotart_featured as FEAT  # noqa: E402  (representative artworks, 26 Nov 2026)
import plotart_seo as SEO  # noqa: E402
import plotart_gallery as G  # noqa: E402  (the 32 counties)

E = lambda s: html.escape(str(s), quote=True)
PUBLIC_HIRE = os.path.join(HERE, "..", "worker", "plotart-studio", "public-hire")
GALLERY_TITLES = {"contemporary": "Contemporary", "spaces": "Spaces", "being": "Being", "everyday": "Everyday"}
PROVINCES = (("Connacht", ("Galway", "Leitrim", "Mayo", "Roscommon", "Sligo")),
             ("Leinster", ("Carlow", "Dublin", "Kildare", "Kilkenny", "Laois", "Longford", "Louth", "Meath", "Offaly", "Westmeath", "Wexford", "Wicklow")),
             ("Munster", ("Clare", "Cork", "Kerry", "Limerick", "Tipperary", "Waterford")),
             ("Ulster", ("Antrim", "Armagh", "Cavan", "Derry", "Donegal", "Down", "Fermanagh", "Monaghan", "Tyrone")))
FORBIDDEN = {"handling_note", "artist_email", "email", "replacement_value", "price_eur", "fee", "private"}
# Art for Business (15 Dec 2026): the page at art-for-hire/ leads with buying, commissioning and hire for businesses. The
# address, the #pricing and other anchors, the hire mailto subjects and every data-pa-track name stay as they were.
TITLE = "Art for Business: Original Irish Art for Hotels, Workplaces and Interiors | PlotArt"
DESC = ("Original work by Irish artists for hotels, workplaces and interiors projects. Buy, commission or register interest in "
        "hire, and tell us about your project.")
FINE = ("Works offered for hire are listed by their artists and checked by PlotArt. PlotArt introduces hirers to artists: it doesn't take "
        "artwork rent or deposits, arrange transport or insure work. Any PlotArt fee is separately agreed and invoiced. Photographs of artworks are supplied by the artist and credited where taken by someone else.")


class Refused(Exception):
    pass


def size_line(w):
    dims = [w.get("h_cm"), w.get("w_cm")] + ([w["d_cm"]] if w.get("d_cm") else [])
    return " × ".join("%g" % v for v in dims) + " cm" if all(dims[:2]) else None


def card(item, artist, w):
    img = next(i for i in w["images"] if i["role"] == "main")
    base = "../artists/%s/img/" % artist["slug"]
    ds = img["derivatives"]
    mid = next((d for d in ds if d["long_edge"] >= 1200), ds[-1])
    srcset = ", ".join("%s%s %dw" % (base, d["file"], d["pixels"][0]) for d in ds)
    rows = [("Medium", w.get("medium"))]
    if size_line(w):
        rows.append(("Size", size_line(w)))
    county = (item.get("hire") or {}).get("county")
    if county:
        rows.append(("Location", county if county.lower().startswith(("co. ", "county ")) else "Co. " + county))
    rows.append(("Availability", None))
    dl = "".join('<dt>%s</dt><dd>%s</dd>' % (k, E(v)) if v is not None else '<dt>%s</dt><dd data-hire-availability>Checking…</dd>' % k for k, v in rows if v or k == "Availability")
    ref = "PA-%s-%s" % (artist["slug"], w["id"])
    fx = facets(item, artist)
    # Links (11 Nov 2026): the title opens the work's page in the artist's gallery, the artist line opens the gallery itself.
    # data-hire-artist-slug / data-hire-slug let the artist's gallery mark this work while the live check lists it (plotart.js).
    gal = "../artists/%s/" % artist["slug"]
    return ('<li class="pa-hire-card" data-hire-work="%s" data-hire-ref="%s" data-hire-title="%s" data-hire-artist="%s" data-hire-artist-slug="%s" data-hire-slug="%s"%s hidden>\n'
            '  <figure class="pa-hire-art"><a href="%s%s.html" tabindex="-1" aria-hidden="true"><img src="%s%s" srcset="%s" sizes="(max-width:639px) 92vw, (max-width:1100px) 44vw, 30vw" width="%d" height="%d" alt="%s" loading="lazy" decoding="async"></a></figure>\n'
            '  <p class="pa-hire-artist"><a href="%s">%s</a></p>\n  <p class="pa-hire-rel" data-hire-rel hidden></p>\n  <h3><a href="%s%s.html">%s</a></h3>\n  <dl class="pa-hire-dl">%s</dl>\n'
            '  <p class="pa-hire-more"><a href="%s">See more by %s<span class="pa-sr"> in the Artists’ Gallery</span></a></p>\n'
            '  <button type="button" class="pa-btn pa-btn--ghost" data-hire-enquire aria-describedby="pa-hire-closed">Enquire about hire<span class="pa-sr"> of %s by %s</span></button>\n</li>') % (
        E(w["id"]), E(ref), E(w["title"]), E(artist["display_name"]), E(artist["slug"]), E(w["slug"]), fx["attrs"],
        gal, E(w["slug"]), base, E(mid["file"]), E(srcset), mid["pixels"][0], mid["pixels"][1], E(img.get("alt") or w["title"]),
        gal, E(artist["display_name"]), gal, E(w["slug"]), E(w["title"]), dl, gal, E(artist["display_name"]), E(w["title"]), E(artist["display_name"]))


def open_galleries():
    """Galleries a visitor can filter by: Contemporary, and Spaces or Being only once its own launch switch says open."""
    sw = SHELL.SEO.switches()
    return [g for g in GALLERY_TITLES if g == "contemporary" or sw.get("%s_gallery_state" % g) == "open"]


def facets(item, artist):
    """Public facts for the filters (Phase C, 25 Nov 2026), all already public:
    - in: the county the artist shows publicly on their gallery (published package), else the county the work is listed in;
    - delivers: the counties the artist delivers to, present only when public delivery is switched on in the Studio;
    - galleries: the galleries the work is in, limited to galleries open to visitors."""
    loc = artist.get("location") or {}
    where = loc.get("county") if loc.get("county") in G.COUNTIES else None
    if not where:
        c = re.sub(r"^(co\.|county)\s+", "", str((item.get("hire") or {}).get("county") or ""), flags=re.I).strip().title()
        where = c if c in G.COUNTIES else None
    fa = item.get("facets") or {}
    delivers = [c for c in fa.get("delivers", []) if c in G.COUNTIES and c != where]
    gals = [g for g in fa.get("galleries", []) if g in open_galleries()]
    attrs = "".join(' %s="%s"' % (k, E(v)) for k, v in (("data-hire-in", where), ("data-hire-delivers", "|".join(delivers)), ("data-hire-galleries", "|".join(gals))) if v)
    return {"in": where, "delivers": delivers, "galleries": gals, "attrs": attrs}


def filters(rows):
    """The filter bar (Phase C): built only from what the listed cards carry. Hidden until the live check shows works."""
    fx = [facets(it, a) for it, a, w in rows]
    places = {f["in"] for f in fx if f["in"]} | {c for f in fx for c in f["delivers"]}
    gals = [g for g in GALLERY_TITLES if any(g in f["galleries"] for f in fx)]
    where = "".join('<optgroup label="%s">%s</optgroup>' % (p, "".join('<option value="%s">Co. %s</option>' % (c, c) for c in cs if c in places))
                    for p, cs in PROVINCES if any(c in places for c in cs))
    sel = lambda k, lab, opts: ('<div class="pa-hire-fl"><label for="hfl-%s">%s</label><select id="hfl-%s" data-hire-filter="%s">%s</select></div>' % (k, lab, k, k, opts))
    parts = [sel("where", "Where", '<option value="">Anywhere</option>' + where) if places else "",
             sel("gallery", "Gallery", '<option value="">All galleries</option>' + "".join('<option value="%s">%s</option>' % (g, GALLERY_TITLES[g]) for g in gals)) if len(gals) > 1 else "",
             sel("when", "Availability", '<option value="">Any time</option><option value="now">Available now</option>')]
    return ('<form class="pa-hire-filters" data-hire-filters aria-label="Filter works for hire" hidden>%s<p class="pa-hire-count" data-hire-count aria-live="polite"></p></form>\n'
            '  <p class="pa-hire-note" data-hire-nomatch hidden>No works match these choices. <button type="button" class="pa-hire-clear" data-hire-clear>Show all works</button></p>' % "".join(parts))


def resolve(root, catalogue):
    items = catalogue.get("items")
    if not isinstance(items, list):
        raise Refused("catalogue has no items list")
    out, seen = [], set()
    for it in items:
        bad = FORBIDDEN & set(it) | FORBIDDEN & set(it.get("hire") or {})
        if bad:
            raise Refused("catalogue row %s carries private fields: %s" % (it.get("artwork_id"), ", ".join(sorted(bad))))
        slug, wid = it.get("artist_slug"), it.get("artwork_id")
        gp = os.path.join(root, "plotart", "artists", str(slug), "gallery.json")
        if not slug or not wid or not os.path.isfile(gp):
            raise Refused("catalogue row %s: no published gallery for %r" % (wid, slug))
        pkg = json.load(open(gp, encoding="utf-8"))
        if (pkg.get("publication") or {}).get("state") != "approved" or pkg["artist"]["slug"] != slug:
            raise Refused("catalogue row %s: gallery for %s is not an approved publication" % (wid, slug))
        w = next((x for x in pkg["works"] if x["id"] == wid), None)
        if not w or w.get("availability") != "available":
            raise Refused("catalogue row %s: not an available work in %s's published gallery" % (wid, slug))
        if wid in seen:
            raise Refused("catalogue row %s appears twice" % wid)
        fa = it.get("facets")
        if fa is not None:     # Phase C filters (25 Nov 2026): public facets only, from the Studio's catalogue
            if (not isinstance(fa, dict) or not set(fa) <= {"delivers", "galleries"}
                    or not isinstance(fa.get("delivers", []), list) or any(c not in G.COUNTIES for c in fa.get("delivers", []))
                    or not isinstance(fa.get("galleries", []), list) or any(g not in GALLERY_TITLES for g in fa.get("galleries", []))):
                raise Refused("catalogue row %s: facets must be public delivery counties and gallery names only" % wid)
        seen.add(wid)
        out.append((it, pkg["artist"], w))
    return out


# Art for Business (15 Dec 2026). One project brief to hello@plotnua.ie, prefilled with the questions we need answered.
_BRIEF_PROMPTS = "Location of the space:\nWall dimensions (width x height, cm):\nBudget:\nTiming:\n"
PROJECT_BRIEF = ("mailto:hello@plotnua.ie?subject=" + quote("Art for Business: project brief", safe="") + "&body="
                 + quote("Tell us about your project.\n\n" + _BRIEF_PROMPTS + "Buy, commission or hire (if you know):\n", safe=""))
SHORTLIST = ("mailto:hello@plotnua.ie?subject=" + quote("Art for Business: shortlist request", safe="") + "&body="
             + quote("Please send a shortlist of available works for this space.\n\n" + _BRIEF_PROMPTS, safe=""))
# VAT and invoices (15 Dec 2026, founder brief). General information only: no rates, savings or corporation-tax claims until
# PlotArt's invoicing and the treatment of purchase, commission and hire are professionally confirmed (internal reference:
# the PlotArt corporate art tax research). The hire wording follows the proposed model (plotart_business_rental.TERMS): the
# artist's share and PlotArt's fee are invoiced separately.
VAT_BREAKDOWN = ("mailto:hello@plotnua.ie?subject=" + quote("Art for Business: VAT breakdown request", safe="") + "&body=" + quote(
    "Please send a VAT breakdown for our project.\n\nBuy, commission or hire:\nArtwork(s), if known:\nLocation of the space:\n\n"
    "For each charge, please confirm who will invoice us (the supplier), whether VAT applies, the VAT amount and the total payable:\n"
    "- the artwork price, commission fee or hire charge (under the proposed hire model, the artist invoices their share)\n"
    "- any separate PlotArt fee (invoiced separately by PlotArt)\n"
    "- delivery or installation, where applicable\n\nTotal payable, including VAT:\n", safe=""))
REVENUE_RECLAIM = "https://www.revenue.ie/en/vat/reclaiming-vat/who-can-reclaim-vat.aspx"
REVENUE_WORKS_OF_ART = "https://www.revenue.ie/en/vat/vat-rates/search-vat-rates/W/works-of-art-works-of-art-.aspx"


def vat_section():
    """VAT and invoices for business customers: an open section straight after the three routes (#vat)."""
    ext = lambda href, label, track: ('<li><a href="%s" target="_blank" rel="noopener" data-pa-track="%s">%s<span aria-hidden="true"> ↗</span>'
                                      '<span class="pa-sr"> (opens in a new tab)</span></a></li>' % (href, track, label))
    return """<section class="afb-vat" id="vat" aria-labelledby="afb-vat-h"><div class="pa-wrap">
  <div class="afx-head"><div><p class="afb-kicker">For business customers</p><h2 class="afx-h2" id="afb-vat-h">VAT and invoices for business customers</h2></div>
    <p class="afx-acts afb-vat-act"><a class="afx-btn" href="%(req)s" data-pa-track="business_vat_breakdown">Request a VAT breakdown</a></p></div>
  <div class="afb-vat-grid">
    <div class="afb-vat-q"><h3>Will I be charged VAT?</h3><p>VAT depends on who supplies the artwork or service and on whether you buy, commission or hire. When requesting a quote, ask who will invoice you, whether VAT applies to each charge and what the total will be, including any separately quoted delivery or installation.</p>
      <p class="afb-vat-hire">Under the proposed Art for Hire model, the artist invoices their share of the hire and PlotArt invoices its fee separately.</p></div>
    <div class="afb-vat-q"><h3>Can my business reclaim VAT?</h3><p>If VAT is charged, whether you can reclaim it depends on your business’s VAT position and how the purchase is used. VAT on costs used for exempt activities generally cannot be reclaimed. Businesses with mixed activities may be able to reclaim a proportion. Keep a valid VAT invoice and ask your accountant to confirm what applies to your project.</p></div>
  </div>
  <div class="afb-vat-more"><p>From Revenue</p><ul>%(r1)s%(r2)s</ul></div>
</div></section>""" % {"req": E(VAT_BREAKDOWN), "r1": ext(REVENUE_RECLAIM, "Who can reclaim VAT", "business_vat_revenue_reclaim"),
                        "r2": ext(REVENUE_WORKS_OF_ART, "VAT on works of art", "business_vat_revenue_works_of_art")}


HERO_CREDIT = "Original artwork by Colin MacAulay, founder of PlotArt. Not for sale or hire through PlotArt."   # image-provenance-records.json


ENQUIRY_NOTICE = "PA-ENQ-BUSINESS-2026-12"   # worker/plotart-studio/src/commercial-inbound.js BUSINESS_NOTICE; privacy notice V20 (#plotart-business)


# VAT and tax for businesses (founder, 15 Dec 2026). The VAT wording approved in PR #221 is published as it stands. The new
# hire-expense and hospitality-purchase wording (founder brief, 15 Dec 2026, from the PlotArt corporate art tax research) is
# held for adviser review: it appears only once the launch switch business_tax_wording_confirmed is true. Until then the
# section shows the approved VAT content alone. No rates, savings, guarantees or eligibility claims either way (guard L17).
VAT_CHARGED = ("VAT depends on who supplies the artwork or service and on whether you buy, commission or hire. When requesting a quote, ask "
               "who will invoice you, whether VAT applies to each charge and what the total will be, including any separately quoted delivery or installation.")
VAT_RECLAIM = ("If VAT is charged, whether you can reclaim it depends on your business’s VAT position and how the purchase is used. VAT on costs "
               "used for exempt activities generally cannot be reclaimed. Businesses with mixed activities may be able to reclaim a proportion.")
VAT_KEEP = "Keep a valid VAT invoice and ask your accountant to confirm what applies to your project."
HIRE_INVOICES = "Under the proposed Art for Hire model, the artist invoices their share of the hire and PlotArt invoices its fee separately."
# PENDING ADVISER REVIEW (not published until business_tax_wording_confirmed):
PENDING_HIRE_EXPENSE = ("Genuine artwork hire may qualify as a trading expense where it is incurred wholly and exclusively for the purposes of the trade.",
                        "Under PlotArt’s proposed hire model the artist invoices their share and PlotArt invoices its fee separately, so both invoices go to your accountant. Hire bookings are not open yet.")
PENDING_HOSPITALITY = ("For hotels, restaurants and bars, artwork chosen to contribute to the guest experience may raise a capital-allowances question under Section 284 of the Taxes Consolidation Act 1997.",
                       "Eligibility is case-specific, and the treatment of artwork bought through PlotArt has not been confirmed.")
PENDING_SOURCES = "; Taxes Consolidation Act 1997, sections 81 (trading deductions) and 284 (wear and tear allowances)"


def tax_section():
    """#vat, straight after the selected work: VAT and tax for businesses."""
    confirmed = SHELL.SEO.switches().get("business_tax_wording_confirmed") is True
    ext = lambda href, label, track: ('<a href="%s" target="_blank" rel="noopener" data-pa-track="%s">%s<span class="pa-sr"> (opens in a new tab)</span></a>' % (href, track, label))
    panel = lambda pid, colour, h, p1, p2: ('<article class="afb-tax-panel afb-panel--%s" id="%s"><h3>%s</h3><p>%s</p><p class="afb-tax-why">%s</p></article>' % (colour, pid, h, p1, p2))
    if confirmed:
        head = "What buying or hiring art could mean for your business"
        panels = (panel("vat-reclaim", "citrus", "Reclaiming VAT", VAT_RECLAIM, VAT_KEEP)
                  + panel("hire-expense", "cobalt", "Hiring as a business expense", *PENDING_HIRE_EXPENSE)
                  + panel("hospitality", "pink", "Buying art for hospitality", *PENDING_HOSPITALITY))
        detail = ('<details class="afb-more" id="vat-detail"><summary>VAT and invoices: more detail</summary><div>'
                  '<h3>Will I be charged VAT?</h3><p>%s</p><p>%s</p>%s</div></details>' % (VAT_CHARGED, HIRE_INVOICES, "%(req)s"))
        sources = PENDING_SOURCES
    else:
        head = "VAT and invoices for business customers"
        panels = (panel("vat-charged", "citrus", "Will I be charged VAT?", VAT_CHARGED, HIRE_INVOICES)
                  + panel("vat-reclaim", "cobalt", "Can my business reclaim VAT?", VAT_RECLAIM, VAT_KEEP))
        detail, sources = "%(req)s", ""
    req = ('<p class="afb-acts"><a class="afx-link" href="#enquire" data-afb-enquire data-brief="Please send a VAT breakdown: for each charge (the artwork, commission or hire charge, '
           'any separate PlotArt fee, and delivery or installation), who will invoice us, whether VAT applies, the VAT amount and the total payable." '
           'data-pa-track="business_vat_breakdown">Request a VAT breakdown</a></p>')
    return ("""<section class="afb-tax afb-tax--%(state)s" id="vat" aria-labelledby="afb-tax-h"><div class="pa-wrap">
  <h2 class="afb-h2" id="afb-tax-h">%(head)s</h2>
  <div class="afb-tax-grid">%(panels)s</div>
  <div class="afb-tax-take"><p>Tell us what you’re considering and we can outline the costs and invoices for your accountant to review.</p>
    <p class="afb-acts"><a class="afb-btn afb-btn--light" href="#enquire" data-afb-enquire data-brief="Please outline the costs and invoices for what we are considering, for our accountant to review." data-pa-track="business_tax_outline">Outline the costs and invoices</a></p></div>
  %(detail)s
  <p class="afb-tax-note">General information, not tax or accounting advice; your accountant can confirm what applies to your business. Sources: Revenue, %(r1)s and %(r2)s%(sources)s.</p>
</div></section>""" % {"state": "full" if confirmed else "vat", "head": head, "panels": panels, "detail": detail, "sources": sources,
                       "r1": ext(REVENUE_RECLAIM, "Who can reclaim VAT", "business_vat_revenue_reclaim"),
                       "r2": ext(REVENUE_WORKS_OF_ART, "VAT on works of art", "business_vat_revenue_works_of_art")}).replace("%(req)s", req)


# Art Services (founder brief 17 Dec 2026, "Improve Art Services visibility"): one visible line under the buy, commission and
# hire routes pointing to the independent providers directory. The providers are independent; PlotArt does not provide,
# arrange, guarantee or insure their services, so the line only says where they are listed.
ROUTES_SERVICES_NOTE = ('<p class="afb-routes-note">Moving, shipping or installing artwork? Independent providers of specialist artwork transport, international shipping and professional installation are listed in <a href="../services.html" data-pa-track="business_art_services">Art Services &amp; Providers</a>. Contact them directly.</p>')


def routes(hire_open):
    """Buy, commission, hire: one sentence each, each opening the project form with its option selected. Hire is
    registration of interest while bookings and the hire catalogue are closed."""
    hire = ("Rent original work for an agreed period, from artists who have approved it for hire." if hire_open else
            "Rent original work for an agreed period. Bookings are not open yet, so for now you can register interest.")
    hire_label = "Enquire about hire" if hire_open else "Register interest in hire"
    row = lambda key, n, title, said, label, track, panel: (
        '<li class="afb-route2 afb-route2--%s"><span class="afb-n">%s</span><h3>%s</h3><p>%s</p>'
        '<p class="afb-acts"><a class="afb-btn afb-btn--small" href="#enquire" data-afb-enquire data-interest="%s" data-pa-track="%s">%s</a></p></li>'
        % (panel, n, title, said, key, track, label))
    return """<section class="afb-routes2" id="routes" aria-labelledby="afb-routes-h"><div class="pa-wrap">
  <h2 class="afb-h2" id="afb-routes-h">Buy, commission or hire</h2>
  <ol class="afb-route2-list">%s%s%s</ol>
  %s
</div></section>""" % (
        row("purchase", "01", "Buy original art", "Choose from available work, or ask us for a shortlist for a particular space.", "Enquire about buying", "business_buy", "pink"),
        row("project", "02", "Commission a piece", "Original work made to your brief by a PlotArt artist.", "Enquire about a commission", "business_commission", "citrus"),
        row("rental", "03", "Art for Hire", hire, hire_label, "business_hire_interest", "cobalt"), ROUTES_SERVICES_NOTE)


def enquiry_form(api):
    """The project enquiry (founder brief, 15 Dec 2026): name, work email and a short brief, with optional Buy / Commission /
    Hire / Not sure. Sent by business-enquiry.js to the enquiry relay's /v1/business-enquiry route (commercial-inbound.js),
    which records it in Studio Commercial and emails hello@plotnua.ie. No cookies; a hidden field keeps out spam."""
    opt = lambda v, label: '<label class="afb-chip"><input type="radio" name="interest" value="%s"><span>%s</span></label>' % (v, label)
    return """<section class="afb-enquire" id="enquire" aria-labelledby="afb-enquire-h"><div class="pa-wrap afb-enquire-grid">
  <div class="afb-enquire-intro"><h2 class="afb-h2" id="afb-enquire-h">Tell us about your project</h2>
    <p>A few lines is plenty: the space, roughly what you have in mind, your budget and your timing. We’ll reply by email, usually within two working days.</p></div>
  <form class="afb-form" id="afb-form" data-endpoint="%(ep)s" data-notice="%(notice)s" novalidate>
    <div class="afb-field"><label for="afb-name">Your name</label><input id="afb-name" name="name" type="text" autocomplete="name" maxlength="120" required></div>
    <div class="afb-field"><label for="afb-email">Work email</label><input id="afb-email" name="email" type="email" autocomplete="email" maxlength="200" required></div>
    <fieldset class="afb-field afb-interest"><legend>What are you thinking of? <span class="afb-opt">Optional</span></legend>
      <div class="afb-chips">%(chips)s</div></fieldset>
    <div class="afb-field"><label for="afb-brief">Your project</label><textarea id="afb-brief" name="message" rows="5" minlength="10" maxlength="2000" required placeholder="For example: a hotel lobby in Galway, two large walls, a budget of around…, needed by spring."></textarea></div>
    <div class="afb-hp" aria-hidden="true"><label for="afb-fax">Leave this empty</label><input id="afb-fax" name="fax_number" type="text" tabindex="-1" autocomplete="off"></div>
    <p class="afb-privacy">We use your details only to reply to your enquiry. See the <a href="/privacy.html#plotart-business">privacy notice</a>.</p>
    <p class="afb-acts"><button class="afb-btn" type="submit" data-pa-track="business_enquiry_submit">Send your enquiry</button></p>
    <div class="afb-status" data-afb-status role="status" aria-live="polite" tabindex="-1" hidden></div>
  </form>
</div></section>""" % {"ep": E(api.rstrip("/") + "/v1/business-enquiry"), "notice": ENQUIRY_NOTICE,
                        "chips": opt("purchase", "Buy") + opt("project", "Commission") + opt("rental", "Hire") + opt("unsure", "Not sure")}


def body(cards, api, form, bar=""):
    # Art for Business redesign (founder brief, 15 Dec 2026): artwork first (hero and selected work: a generated region kept
    # current by the content pipeline, plotart_opportunities.business_art), then what buying or hiring art could mean for a
    # business (#vat), buy / commission / hire, the project form (#enquire), and Art for Hire (#art-for-hire) with its
    # proposed pricing (#pricing), status, terms and the artists open to hire, the detail behind labelled expanders.
    business_on = SHELL.SEO.switches().get("business_rental_information") is True
    hire_open = bool(form)
    return """
%(biz)s
%(tax)s
%(routes)s
%(enquire)s
<div class="afb-hire" id="art-for-hire">
<section class="afb-hire-top" aria-labelledby="afb-hire-h"><div class="pa-wrap">
  <p class="afb-kicker">Art for Hire</p><h2 class="afb-h2" id="afb-hire-h">Original art, on hire.</h2>
  <p class="afb-hire-lede">%(intro)s</p>
  <p class="afb-hire-now">%(now)s</p>
  <p class="afb-acts"><a class="afb-btn afb-btn--small" href="#enquire" data-afb-enquire data-interest="rental" data-pa-track="hire_request_selection">%(hire_label)s</a></p>
</div></section>
%(opportunities)s

<section class="pa-hire-gal afh3-works" id="afh3-works" aria-labelledby="pa-hire-gal-h" data-hire-section%(works_hidden)s><div class="pa-wrap">
  <div class="afh3-works-h"><h2 id="pa-hire-gal-h">Available to hire</h2><p>Every work is offered by its artist and checked by PlotArt.</p></div>
  <p class="pa-hire-note" data-hire-status role="status" hidden></p>
  <noscript><p class="pa-hire-note">Please turn on JavaScript to see which works are available for hire right now.</p></noscript>
  <p class="pa-hire-note" id="pa-hire-closed" data-hire-closed tabindex="-1" hidden>Hire enquiries are not yet open.</p>
  %(region)s
</div></section>
<div class="afb-details"><div class="pa-wrap"><h2 class="afb-h3">Art for Hire: the detail</h2><p class="afb-details-lede">Everything below is PlotArt’s proposed model. It is not yet in use.</p></div>
<details class="afb-x" id="hire-pricing"><summary><span class="pa-wrap">Proposed pricing and how hire would work</span></summary>
%(business)s
</details>
<details class="afb-x" id="hire-status"><summary><span class="pa-wrap">Where Art for Hire stands</span></summary>
%(status)s
</details>
<details class="afb-x" id="hire-terms"><summary><span class="pa-wrap">Insurance, delivery, payments and agreements</span></summary>
%(terms)s
<div class="pa-wrap">%(artist_line)s</div>
</details>
</div>
</div>
<div class="afb-sticky" data-afb-sticky hidden><a class="afb-btn" href="#enquire" data-afb-enquire data-pa-track="business_project_brief_sticky">Tell us about your project</a></div>
<script src="hire-live.js" data-api="%(api)s" data-enquiries="%(enq)s" defer></script>
<script src="business-enquiry.js" defer></script>
""" % {"biz": OPP.BIZ_BEGIN + OPP.BIZ_END, "tax": tax_section(), "routes": routes(hire_open), "enquire": enquiry_form(api),
       "region": region(cards, bar), "opportunities": OPP.BEGIN + OPP.END, "works_hidden": "" if cards else " hidden",
       "hire_label": "Enquire about hire" if hire_open else "Register interest in hire",
       "intro": ("Rent original Irish art for your workplace, hotel or project. PlotArt selects the work, agrees the terms with the artist and coordinates the placement."
                 if business_on else "Hire original Irish art for an interior, a staged home or a project. PlotArt selects the work and coordinates it with the artist."),
       "now": ("Art for Hire is open for enquiries about listed works." if hire_open else
               "Art for Hire is being prepared. Bookings and the hire catalogue are not open yet: you can register interest today."),
       "business": ("\n" + BUSINESS.REGION + "\n") if business_on else "", "terms": BUSINESS.TERMS if business_on else ARTISTS_ONLY,
       "artist_line": BUSINESS.ARTIST_LINE if business_on else "", "api": E(api), "enq": "on" if form else "off",
       "status": status(bool(cards), form, business_on)}


# Growth package (27 Nov 2026): where Art for Hire stands, said plainly. Every statement has a source in the repository:
#  - artists open to hire: the artist opportunity list (plotart_opportunities, "art_for_hire"), which is interest only;
#  - register interest: the hello@plotnua.ie selection request (plotart_business_rental.SELECTION);
#  - works listed for hire: none can be while HIRE_TERMS_ENABLED is "false" in worker/plotart-studio/wrangler.toml (hire.js:
#    artist acceptance of PA-AFH, the artist's own offer and founder approval are all required); said from the catalogue;
#  - enquiries: art_for_hire_enquiry_form (launch switches) is false;
#  - the rental terms: plotart-business-rental-terms.md (PA-BHR-2026-11 v1.1) describes them as the "proposed business rental
#    model", "not an executed contract", "not been independently reviewed by a solicitor or insurer", and "Each work requires
#    the artist's express approval".
# No price or percentage appears here: the only figures stay inside the approved business region (guard L17).
# Art for Business (15 Dec 2026): this section now opens the Art for Hire part of the page (#art-for-hire), carrying the
# hire introduction; its actions read "Register interest in hire" while bookings are closed.
def status(listed, form, business_on):
    works = ("Works their artists have approved for hire are shown under “Available to hire” below." if listed else
             "No work is listed for hire yet. Each artist must approve each work, and its terms, before it can be offered.")
    enquiries = ("You can enquire about a listed work on this page." if form else
                 "Hire bookings are not open yet. To register interest, use the project form on this page.")
    bookings = "" if form else "<dt>Bookings</dt><dd>Hire bookings are not open yet.</dd>"
    intro = ("Rent original Irish art for your workplace, hotel or project. PlotArt selects the work, agrees the terms with the artist and coordinates the placement."
             if business_on else "Hire original Irish art for an interior, a staged home or a project. PlotArt selects the work and coordinates it with the artist.")
    now = ("Art for Hire is open for enquiries about listed works. Anything marked proposed is not yet in use." if form else
           "Art for Hire is being prepared. Bookings and the hire catalogue are not open yet: you can register interest today. Anything marked proposed is not yet in use.")
    terms = ('<dt>The rental terms</dt><dd>The monthly rate, the six-month initial term, the artist’s and PlotArt’s shares, and the '
             'arrangements for insurance, transport and sales described below are PlotArt’s proposed model. They are not yet in use.</dd>'
             '<dt>The agreement</dt><dd>The agreement template has not yet been independently reviewed by a solicitor or an insurer. '
             'Nothing is agreed until each side signs the completed details.</dd>') if business_on else ""
    return """<section class="afx-sec" id="status" aria-labelledby="afx-status-h"><div class="pa-wrap">
  <h2 class="pa-sr" id="afx-status-h">Where Art for Hire stands</h2>
  <div class="afx-offers">
    <article class="afx-offer afx-offer--main">
      <h3>Available now</h3><p class="afx-for">Open to businesses and artists today.</p>
      <dl><dt>Meet the artists</dt><dd>Browse the PlotArt artists who have said they would welcome conversations about hiring out their work.</dd>
      <dt>Register interest</dt><dd>Tell us about your space in the project form: location, wall sizes, number of works, budget and dates. We’ll come back with a first selection, or a few questions.</dd>
      <dt>See sizes and prices</dt><dd>Every available work is in <a href="../artworks/">All Artworks</a>, with the artist’s own measurements and asking price.</dd>%(guide)s</dl>
      <p class="afx-acts"><a class="afx-btn" href="#enquire" data-afb-enquire data-interest="rental" data-pa-track="hire_request_selection">Register interest in hire</a></p>
    </article>
    <article class="afx-offer">
      <h3>Proposed</h3><p class="afx-for">Not yet in place.</p>
      <dl>%(terms)s<dt>Works for hire</dt><dd>%(works)s</dd>%(bookings)s<dt>Enquiries</dt><dd>%(enquiries)s</dd></dl>
    </article>
  </div>
  <p class="afx-note">Nothing on this page means that an artist has agreed to rental terms. Terms would apply only to a specific work, once its artist has approved it and a written agreement is signed.</p>
</div></section>""" % {"guide": ('<dt>For artists</dt><dd>Read the proposed artist guide and agreement template (PDF, below).</dd>' if business_on else ""),
                        "sel": BUSINESS.SELECTION, "terms": terms, "works": works, "enquiries": enquiries, "bookings": bookings, "intro": intro, "now": now}


# Sizes and spaces (growth package, 27 Nov 2026): no longer published (design standard, founder approval 29 Nov 2026); the
# pricing section links to the art size calculator instead. Kept for reference only.
SIZES = """<section class="afx-sec" id="sizes" aria-labelledby="afx-sizes-h"><div class="pa-wrap">
  <div class="afx-head"><h2 class="afx-h2" id="afx-sizes-h">Sizes for working spaces.</h2><p class="afx-lede">Offices, hotels, restaurants and clinics each ask something different of a work of art.</p></div>
  <div class="afx-offers">
    <article class="afx-offer">
      <h3>Where it hangs</h3>
      <dl><dt>Receptions and lobbies</dt><dd>A large work holds a wall that people see from across the room. See <a href="../large-artworks/">large artworks of 100 cm or more</a>.</dd>
      <dt>Meeting and consulting rooms</dt><dd>Works seen from a table or a chair can be smaller, and quieter.</dd>
      <dt>Corridors, restaurants and hotel rooms</dt><dd>A run or a group of smaller works can carry a long wall or a series of rooms.</dd></dl>
    </article>
    <article class="afx-offer">
      <h3>What to check</h3>
      <dl><dt>Measurements</dt><dd>Every size on PlotArt is the artist’s own, in centimetres. Compare a work with your wall in the free <a href="../art-size-calculator.html">art size calculator</a>.</dd>
      <dt>Light, heat and footfall</dt><dd>Keep works out of direct sun and away from heaters, kitchens and busy doorways. Works on paper are usually framed behind glass.</dd>
      <dt>Weight and fixings</dt><dd>Ask the artist about a work’s weight, frame and hanging, and check what the wall will take.</dd></dl>
    </article>
  </div>
</div></section>"""


# Without business rental information: the artists' section alone (the same wording as before the redesign).
ARTISTS_ONLY = """<section class="afh3-artists" id="for-artists" aria-labelledby="afh3-artists-h"><div class="pa-wrap">
  <h2 id="afh3-artists-h">Offer your work for hire</h2>
  <p>For PlotArt artists. Taking part is optional. Once Art for Hire opens to artists, you’ll be able to choose works to offer from your PlotArt Studio account. Nothing is listed without your consent.</p>
</div></section>"""


# The generated catalogue region (Stage 3B-6). Everything outside it is fixed by the page's code release and pinned in
# the launch manifest; scheduled hire publishing may change only this region (plotart-content-boundary.py --hire).
BEGIN, END = "<!-- pa-hire-catalogue:begin -->", "<!-- pa-hire-catalogue:end -->"


def region(cards, bar=""):
    gallery = ('%s\n  <ul class="pa-hire-grid" aria-label="Works available for hire">\n%s\n</ul>' % (bar, "\n".join(cards))) if cards else ""
    # 22 Nov 2026 (founder brief): no public empty state. With no approved works the whole "Available to hire" section ships
    # hidden; hire-live.js shows it only while the live check is showing at least one approved work. The artists' mini
    # gallery above is the page's discovery area.
    return "%s\n  %s\n  %s" % (BEGIN, gallery, END)


def build(root, catalogue, api, form=False, update=False):
    rows = resolve(root, catalogue)
    cards = [card(it, a, w) for it, a, w in rows]
    bar = filters(rows) if rows else ""
    if update:      # scheduled publishing: the catalogue region only; the page itself is the approved code release
        ip = os.path.join(root, "plotart", "art-for-hire", "index.html")
        if not os.path.isfile(ip):
            raise Refused("--update needs the released Art for Hire page; adding the page is a code release")
        page = open(ip, encoding="utf-8").read()
        if page.count(BEGIN) != 1 or page.count(END) != 1:
            raise Refused("the released page has no single catalogue region")
        a, b = page.index(BEGIN), page.index(END) + len(END)
        open(ip, "w", encoding="utf-8").write(page[:a] + region(cards, bar) + page[b:])
        return len(cards)
    css_name = "art-for-hire.css?v=" + hashlib.sha256(open(os.path.join(PUBLIC_HIRE, "art-for-hire.css"), "rb").read()).hexdigest()[:12]
    path, page = SHELL.artist_page("art-for-hire/index.html", TITLE, DESC, body(cards, api, form, bar), scripts=("plotart.js",),
                                   current="hire", hire_nav=True, fine=FINE, styles=(css_name, "../assets/plotart-opportunities.css"))
    # the artist opportunity list (16 Nov 2026): its own region, separate from the works catalogue; published artists only
    page = OPP.update(page, "art-for-hire/index.html", SEO.public_packages(root), FEAT.choices(root))
    out = os.path.join(root, "plotart", "art-for-hire")
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page)
    for f in ("art-for-hire.css", "hire-live.js", "business-enquiry.js"):
        shutil.copyfile(os.path.join(PUBLIC_HIRE, f), os.path.join(out, f))
    return len(cards)


def authorised(root, preview, form):
    """The page is built into the site only when the founder has switched it on (launch switches); a private preview
    copy (--preview) may be built anywhere except the repository itself."""
    repo = os.path.abspath(os.path.join(HERE, ".."))
    if preview:
        if os.path.abspath(root) == repo:
            raise Refused("--preview never writes into the repository; build the preview in a copy")
        return
    sw = os.path.join(root, "atlas-tools", "release", "plotart-launch-switches.json")
    launch = json.load(open(sw, encoding="utf-8")) if os.path.isfile(sw) else {}
    if launch.get("art_for_hire_page") is not True:
        raise Refused("the Art for Hire page is not switched on (art_for_hire_page in plotart-launch-switches.json needs the founder's release approval)")
    if form and launch.get("art_for_hire_enquiry_form") is not True:
        raise Refused("the enquiry form is not switched on (art_for_hire_enquiry_form needs the founder's approval after legal and privacy review)")


def relay_base(root):
    cfg = json.load(open(os.path.join(root, "atlas-tools", "release", "plotart-gallery-config.json"), encoding="utf-8"))
    ep = cfg.get("enquiry_endpoint") or ""
    if not re.fullmatch(r"https://[a-z0-9.-]+\.workers\.dev/v1/enquiry", ep):
        raise Refused("no approved enquiry relay in plotart-gallery-config.json")
    return ep[:-len("/v1/enquiry")]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("--catalogue", required=True)
    ap.add_argument("--api", help="relay base address (default: the approved relay in plotart-gallery-config.json)")
    ap.add_argument("--enquiries-form", action="store_true")
    ap.add_argument("--update", action="store_true", help="rewrite only the catalogue region of the released page")
    ap.add_argument("--preview", action="store_true", help="a private local preview copy, never the repository")
    a = ap.parse_args()
    try:
        authorised(a.root, a.preview, a.enquiries_form)
        api = a.api if (a.preview and a.api) else relay_base(a.root) if not a.preview else (a.api or "https://relay.invalid")
        if a.api and not a.preview and a.api != api:
            raise Refused("--api may differ from the approved relay only in a preview")
        n = build(a.root, json.load(open(a.catalogue, encoding="utf-8")), api, a.enquiries_form, a.update)
    except Refused as e:
        sys.exit("REFUSED (nothing written): %s" % e)
    print("Art for Hire page %s: %d listed work(s); enquiry form %s" % ("catalogue region updated" if a.update else "written", n, "built" if a.enquiries_form else "not built"))
