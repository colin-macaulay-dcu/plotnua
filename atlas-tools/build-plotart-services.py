#!/usr/bin/env python3
"""Build/check the PlotArt "Art Services & Providers" page (plotart/services.html, founder brief 19 Nov 2026).

A plain, restrained listing of independent providers who have explicitly agreed to be listed on PlotArt. They are not
partners, PlotArt does not arrange, supervise or guarantee their work, and customers arrange quotations, services and
insurance directly with them. No logos or provider photographs (no image permissions held). Details are as supplied by
each provider (founder brief); the prices are the provider's own and are the only prices this page may show.

  python3 atlas-tools/build-plotart-services.py            build plotart/services.html
  python3 atlas-tools/build-plotart-services.py --check    write nothing; refuse if the page differs

PAUSED 19 Nov 2026 (founder: both providers asked for changes to their listings). The page is built only while the launch
switch services_page is on. Off: the page and its stylesheet must be absent from plotart/ (--check refuses otherwise),
and the build writes nothing. The source stays here: this script and atlas-tools/plotart-services/ (the stylesheet, and
the unpublished photograph-and-logo card design in preview/, whose images await the providers' permission).
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "atlas-tools"))
import json                 # noqa: E402
import shutil               # noqa: E402
import plotart_shell as S   # noqa: E402

_SW = json.load(open(ROOT / "atlas-tools" / "release" / "plotart-launch-switches.json", encoding="utf-8"))
HIRE = _SW.get("art_for_hire_page") is True
ON = _SW.get("services_page") is True        # paused 19 Nov 2026 (off)
CSS_SRC = ROOT / "atlas-tools" / "plotart-services" / "plotart-services.css"
CSS_OUT = ROOT / "plotart" / "assets" / "plotart-services.css"

PATH = "services.html"
TITLE = "Art Services & Providers | PlotArt"
DESC = ("Independent art service providers in Ireland: specialist art transport, artwork collection and delivery, "
        "installation, and professional artwork hanging. Contact each provider directly.")

# Providers, in page order. "publish": False keeps a provider's listing in the source but off the page. A provider shows
# its own photograph and logo only with written image permission ("photo"/"logo"); otherwise a plain panel ("placeholder").
# More providers: add an entry here; the grid takes any number (two across, one on narrow screens). No prices appear on this page (Hang-It asked for its pricing to be removed,
# 19 Nov 2026); the launch guard refuses any euro price here.
IMG = ROOT / "atlas-tools" / "plotart-services" / "images"
PROVIDERS = [
    # Maurice Ward, restored 22 Nov 2026 (founder brief): text-only. Listing agreed in writing 19 Nov 2026 (Nicola Carragher,
    # with the email address and website to use); the company declined the use of its photograph the same day, so no
    # Maurice Ward photograph or logo is used. "placeholder": a plain PlotArt panel in place of an image (no provider imagery).
    {"key": "mw", "publish": True, "name": "Maurice Ward Art Handling",
     "placeholder": "Art transport and installation",
     "what": "Specialist art transport, delivery, unpacking and installation.",
     "facts": [("Quotations", "Each job is quoted individually."),
               ("Insurance", "Transit insurance is arranged separately, by you.")],
     "links": [("https://mauriceward-arthandling.com/", "Website", "services_mauriceward_web", True),
               ("mailto:movingart@mauriceward.com", "Email movingart@mauriceward.com", "services_mauriceward_email", False)]},
    {"key": "hi", "publish": True, "name": "Hang-It",
     "what": "Professional artwork and picture hanging and installation.",
     # images: Hang-It's written permission, 19 Nov 2026 (image-rights-records.json ORG-HANGIT / IPO-HANGIT-20261119)
     "photo": {"dir": "hang-it", "stem": "hang-it-hung-wall", "w": 1600, "h": 900, "credit": "Photo: Hang-It",
               "alt": "A row of framed photographs hung level along a living-room wall"},
     "logo": {"dir": "hang-it", "file": "hang-it-logo.png", "w": 474, "h": 130, "alt": "Hang-It, The Hanging Specialists",
              "plaque": "dark"},
     "accent": "#EDEBE7",
     "facts": [("Area", "Mainly Dublin. Other areas may be possible by arrangement."),
               ("Quotations", "Contact Hang-It directly for a quotation."),
               ("Insurance", "Fully insured, according to Hang-It."),
               ("Please note", "Hang-It doesn’t transport artwork.")],
     "links": [("https://www.hangit.ie/", "Website", "services_hangit_web", True),
               ("https://wa.me/353876634458", "WhatsApp 087 663 4458", "services_hangit_whatsapp", "wa")]},
    # FastLane Couriers, added 22 Nov 2026 (founder brief): the owner agreed to be listed and supplied the
    # logo and the branded-van photograph for this listing (image-rights-records.json ORG-FASTLANE / IPO-FASTLANE-20261122).
    # Independent provider: no partner wording, no insurance, qualifications, guarantees or prices.
    {"key": "fl", "publish": True, "name": "FastLane Couriers",
     "what": "Same-day and priority express courier services in Dublin, with direct artwork delivery.",
     # supplied photograph 1077 px wide: copies are never enlarged, so the large size is 1077 (not 1600)
     "photo": {"dir": "fastlane", "stem": "fastlane-van", "big": 1077, "w": 1077, "h": 718, "credit": "Photo: FastLane Couriers",
               "alt": "A white FastLane Couriers van with orange and navy branding parked on a Dublin street"},
     "logo": {"dir": "fastlane", "file": "fastlane-logo.png", "w": 588, "h": 130, "alt": "FastLane Couriers",
              "plaque": "white"},
     "accent": "#E8772E",
     "facts": [("Area", "Dublin is the primary service area. Delivery elsewhere in the Republic of Ireland is arranged per booking."),
               ("Artwork handling", "Direct collection and delivery with no depot transfers. Live tracking and electronic proof of delivery are available."),
               ("Packaging", "Pack artwork securely before collection. Contact FastLane in advance about large, unusually shaped, high-value or fragile pieces."),
               ("Transit cover", "FastLane reports goods in transit insurance, subject to policy terms and limits. Confirm cover for your artwork before booking."),
               ("Quotations", "Contact FastLane Couriers directly for a quotation.")],
    # website button restored 23 Nov 2026 (founder): site operational again (withheld 22 Nov while it showed a holding page)
     "links": [("https://www.fastlanecouriers.com", "Visit Website / Request a Quote", "services_fastlane_web", True),
               ("mailto:info@fastlanecouriers.com", "Email info@fastlanecouriers.com", "services_fastlane_email", False),
               ("tel:+35319081167", "Call 01 908 1167", "services_fastlane_phone", False),
               ("https://wa.me/353851402487", "WhatsApp 085 140 2487", "services_fastlane_whatsapp", "wa")]},
    # DropBy, prepared 24 Nov 2026 (founder brief): an Irish delivery marketplace preparing to launch in Dublin; co-founder
    # confirmed interest in being listed. Text-only until DropBy supplies approved imagery (none requested from the web).
    # AT LAUNCH: delete "status", reword or drop the "Watch this space" fact, add contact/booking links, update "Area".
    # No partner wording, bookings, prices, insurance, qualifications, launch date or present-tense nationwide coverage.
    {"key": "db", "publish": True, "name": "DropBy",
     "status": "Launching Soon",
     # image (25 Nov 2026): DropBy's own promotional graphic, supplied by DropBy for PlotArt to use (image-rights-records.json
     # ORG-DROPBY / IPO-DROPBY-20261125); hosted as a 16:9 crop of the logo tile and wordmark only, declared as Logo
     "photo": {"dir": "dropby", "stem": "dropby-logo", "big": 969, "w": 969, "h": 545, "credit": "Image: DropBy", "kind": "Logo",
               "alt": "DropBy logo"},
     "what": "A new Irish same-day and next-day delivery marketplace.",
     "about": "Connecting individuals and businesses with independent couriers using bicycles, cars and vans.",
     "facts": [("Area", "Launching initially in Dublin, with plans to expand across Ireland."),
               ("Artwork deliveries", "Same-day and next-day delivery options, subject to artwork dimensions, value, "
                                      "packaging and handling requirements."),
               ("Watch this space", "An exciting new Irish delivery marketplace preparing for its official launch.")],
     "links": [("https://www.dropbycouriers.com/", "Discover DropBy", "services_dropby_web", True)]},
    # Irish Art Services agreed to a directory listing by email on 22 Nov 2026. Updated 17 Dec 2026 (founder brief): the
    # company confirmed participation and supplied a dedicated PlotArt media pack; wording below is as supplied in the brief.
    # images: the logo from the pack and its preferred photograph, Transport-2.jpg, retrieved byte-exact from the original
    # link (image-rights-records.json ORG-IRISHARTSERVICES / IPO-IRISHARTSERVICES-20261217). Photograph 1128 px wide after the
    # 3:2 crop that leaves out the registration plate: copies are never enlarged. Independent provider: no partner wording, no prices.
    {"key": "ias", "publish": True, "name": "Irish Art Services",
     "photo": {"dir": "irish-art-services", "stem": "ias-transport", "big": 1128, "w": 1128, "h": 752, "credit": "Photo: Irish Art Services",
               "alt": "A green Irish Art Services fine-art transport van parked on a gravel yard"},
     "logo": {"dir": "irish-art-services", "file": "ias-logo.png", "w": 568, "h": 130, "alt": "Irish Art Services", "plaque": "white"},
     # gallery (17 Dec 2026, founder refinement): the other three photographs the provider selected in its media pack,
     # each retrieved byte-exact from its supplied link and kept at full frame (4:3); same grant and credit as the photo.
     # Withheld before release (17 Dec 2026, founder instruction): crate.jpg (source not established: no metadata) and
     # art-storage-1.jpg (embedded "UOVO Long Island City", (c) Halkin Mason Photography: a third party's photograph).
     "gallery": [{"dir": "irish-art-services", "stem": "ias-installation", "big": 1200, "w": 1200, "h": 900, "label": "Art installation",
                  "alt": "An art handler on a stepladder installing gilt-framed portraits in a period room"}],
     "what": "Specialist fine art transport, packing and international shipping.",
     "about": "Over 26 years of experience working with artists, private collectors, galleries, museums and national cultural institutions.",
     # given particular prominence (founder brief): a highlighted panel above the facts
     "feature": ("Shared transport", "Scheduled shared transport offers a more economical alternative to dedicated transport "
                                     "for customers with flexible collection and delivery dates."),
     "facts": [("Ireland", "Nationwide collections and deliveries throughout the Republic of Ireland, with regular services "
                           "between Ireland and Northern Ireland."),
               ("International", "Scheduled shared transport between Ireland and Great Britain, including London, England, "
                                 "Scotland and Wales. Shared and dedicated transport throughout mainland Europe, subject to "
                                 "scheduling and availability. International fine art shipping, including the USA and Canada, "
                                 "by arrangement."),
               ("Packing and protection", "Professional protective wrapping, specialist packing and bespoke crating where required."),
               # installation (17 Dec 2026, founder refinement): confirmed by the provider's own Services page
               # (irishartservices.com/services/, "Installation") and by its media-pack selection of an installation photograph
               ("Installation", "Artwork installation and de-installation by the company's own art handlers, including "
                                "installations at height."),
               ("Insurance", "Transit insurance can be arranged separately upon request, based on the declared value of the artwork."),
               ("Quotations", "Provide artwork dimensions, photographs, declared value, collection and delivery locations, and "
                              "details of framing, glazing or particular fragility.")],
     "links": [("https://www.irishartservices.com", "Visit Website / Request a Quote", "services_irishartservices_web", True),
               ("mailto:info@irishartservices.com", "Email info@irishartservices.com", "services_irishartservices_email", False),
               # both numbers supplied by the provider (founder refinement, 17 Dec 2026); the landline is also on its website
               ("tel:+353868170151", "Call 086 817 0151 (mobile)", "services_irishartservices_phone", False),
               ("tel:+3536384951", "Call 063 84951 (landline)", "services_irishartservices_landline", False)]},
    # N.I. Couriers, added 25 Nov 2026 (founder brief): the owner authorised the listing by email the same day
    # (held privately, PN-EVID-RIGHTS-IPO-NICOURIERS-20261125) — Atlas Organisation ORG-NICOURIERS (recIy6hMan7ytOVz8). Text-only: no image
    # permission yet. Website, telephone, coverage and imagery requested; add them when supplied. Overnight parcel
    # services are discontinued — never advertise them. No insurance, art-handling experience, nationwide availability or prices.
    {"key": "ni", "publish": True, "name": "N.I. Couriers",
     "placeholder": "Dedicated same-day delivery",
     # logo (25 Nov 2026): the NiC logo from N.I. Couriers' email; the founder confirmed the owner told him to go ahead
     # with it (image-rights-records.json ORG-NICOURIERS / IPO-NICOURIERS-20261125); no photograph yet
     "logo": {"dir": "nicouriers", "file": "nicouriers-logo.png", "w": 461, "h": 130, "alt": "N.I. Couriers", "plaque": "white"},
     "what": "Dedicated same-day, direct-drive and time-critical delivery services.",
     "facts": [("Area", "Based in County Antrim, Northern Ireland. Contact N.I. Couriers directly to discuss delivery "
                        "destinations and geographical coverage."),
               ("Delivery services", "Dedicated same-day, direct-drive transport for time-critical deliveries."),
               ("Artwork deliveries", "Contact N.I. Couriers directly to discuss artwork transport and individual "
                                      "handling requirements."),
               ("Quotations", "Contact N.I. Couriers directly for a quotation.")],
     "links": [("mailto:michael@nicouriers.com", "Email michael@nicouriers.com", "services_nicouriers_email", False)]},
    # CPR Transport authorised listing and use of website logo on 20 December 2026.
    {"key": "cpr", "publish": True, "name": "CPR Transport Ltd",
     "what": "Dublin-based collection and delivery services for individual artworks and larger loads.",
     "logo": {"dir": "cprtransport", "file": "cprtransport-logo.png", "w": 369, "h": 133,
              "alt": "CPR Transport", "plaque": "white"},
     "facts": [("Area", "Dublin and nationwide delivery by arrangement."),
               ("Delivery services", "Direct deliveries, timed collections and a range of vans and larger transport vehicles."),
               ("Artwork deliveries", "Individual artworks are welcome subject to handling and packaging requirements. Confirm your collection and delivery details directly."),
               ("Quotations", "Contact CPR Transport directly for a quotation.")],
     "links": [("https://www.cprtransport.ie/", "Visit Website / Request a Quote", "services_cprtransport_web", True),
               ("mailto:info@cprtransport.ie", "Email info@cprtransport.ie", "services_cprtransport_email", False),
               ("tel:+353860203788", "Call 086 020 3788", "services_cprtransport_phone", False)]},
]


def assets():
    """(source, published path) for every image a published provider shows."""
    out = []
    for p in PROVIDERS:
        if not p["publish"]:
            continue
        if "photo" in p:
            ph = p["photo"]
            big = ph.get("big", 1600)
            for suf in ("-%d.jpg" % big, "-%d.webp" % big, "-800.webp"):
                out.append((IMG / ph["dir"] / (ph["stem"] + suf), "assets/services/" + ph["stem"] + suf))
        for g in p.get("gallery", ()):
            for suf in ("-%d.jpg" % g["big"], "-%d.webp" % g["big"], "-800.webp"):
                out.append((IMG / g["dir"] / (g["stem"] + suf), "assets/services/" + g["stem"] + suf))
        if "logo" in p:
            out.append((IMG / p["logo"]["dir"] / p["logo"]["file"], "assets/services/" + p["logo"]["file"]))
    return out


def card(p):
    e = lambda t: t.replace("&", "&amp;")
    hid = "sv" + p["key"].upper()
    media = ""
    if "photo" in p:
        ph = p["photo"]; base = "assets/services/" + ph["stem"]
        media = ('\n    <figure class="pa-sv-media"><picture>'
                 '<source type="image/webp" srcset="%(b)s-800.webp 800w, %(b)s-%(big)d.webp %(big)dw" sizes="(max-width:900px) 100vw, 46vw">'
                 '<img src="%(b)s-%(big)d.jpg" width="%(w)d" height="%(h)d" alt="%(alt)s" data-kind="%(kind)s" loading="lazy" decoding="async"></picture>'
                 '<figcaption>%(credit)s</figcaption></figure>') % dict(b=base, big=ph.get("big", 1600), w=ph["w"], h=ph["h"], alt=ph["alt"],
                                                                      credit=ph["credit"], kind=ph.get("kind", "Photograph"))
    elif "placeholder" in p:
        # a provider without image permission: a quiet anthracite panel with the kind of service in the PlotArt serif;
        # decorative (the provider's name is the card heading), never a photograph, logo or stock image
        media = ('\n    <div class="pa-sv-media pa-sv-media--plain" aria-hidden="true"><span>%s</span></div>' % p["placeholder"])
    logo = ""
    if "logo" in p:
        lg = p["logo"]
        logo = ('\n    <span class="pa-sv-logo pa-sv-logo--%s"><img src="assets/services/%s" width="%d" height="%d" alt="%s logo" data-kind="Logo"></span>'
                % (lg["plaque"], lg["file"], lg["w"], lg["h"], lg["alt"]))
    facts = "\n".join('      <dt>%s</dt><dd>%s</dd>' % (e(k), e(v)) for k, v in p["facts"])
    links = []
    for href, label, track, ext in p["links"]:
        attrs = ' rel="noopener" target="_blank"' if ext else ""
        sr = '<span class="pa-sr"> (opens WhatsApp)</span>' if ext == "wa" else ('<span class="pa-sr"> (opens in a new tab)</span>' if ext else "")
        arrow = ' <span aria-hidden="true">↗</span>' if ext is True else ""
        links.append('      <a class="pa-btn pa-btn--ghost" href="%s"%s data-pa-track="%s">%s%s%s</a>' % (href, attrs, track, label, arrow, sr))
    cls = "pa-sv-card pa-sv-card--%s%s" % (p["key"], " pa-sv-card--media" if media else "")
    style = ' style="--sv-accent:%s"' % p["accent"] if p.get("accent") else ""
    # optional, for a provider not yet operating (24 Nov 2026, DropBy): a small status label above the name, and a short
    # description paragraph; both are omitted for every other provider, so their markup is unchanged
    status = '\n    <p class="pa-sv-status">%s</p>' % e(p["status"]) if p.get("status") else ""
    about = '\n    <p class="pa-sv-about">%s</p>' % e(p["about"]) if p.get("about") else ""
    return ('  <article class="%s"%s aria-labelledby="%s">%s\n    <div class="pa-sv-body">%s%s\n    <h2 id="%s">%s</h2>\n'
            '    <p class="pa-sv-what">%s</p>%s\n    <dl class="pa-sv-facts">\n%s\n    </dl>\n    <p class="pa-sv-contact">\n%s\n    </p>\n    </div>\n  </article>'
            % (cls, style, hid, media, logo, status, hid, e(p["name"]), e(p["what"]), about, facts, "\n".join(links)))


LISTED = [p for p in PROVIDERS if p["publish"]]
# Coverage groups describe the routes visitors can enquire about, rather than a provider's office address.
# Services redesign (founder brief 18 Dec 2026): two public categories. International shipping is part of Art Transport &
# Delivery (its own area, so the geographical choice remains; the old #sv-shipping link opens that area). Framing has no
# confirmed provider, so it is not public; its entry is kept for later. Each area: (slug, label, provider keys, note); the
# anchor of an area is sv-<category>-<slug>. Coverage describes the routes visitors can enquire about, not office addresses.
# Each note says, from the providers' own listings, what is confirmed for that area and what a visitor must confirm with the
# provider, so no area implies coverage a provider has not stated (founder brief 18 Dec 2026).
GROUPS = [
    ("transport", "Art Transport &amp; Delivery",
     "Independent couriers and fine-art handlers for collection, delivery, packing and shipping, at home and abroad.", [
        ("ireland", "Republic of Ireland", ("mw", "ias", "fl", "cpr"),
         "Irish Art Services lists nationwide collection and delivery throughout the Republic of Ireland. FastLane Couriers "
         "serves Dublin first and arranges other destinations per booking. CPR Transport offers nationwide deliveries by arrangement. Maurice Ward Art Handling’s listing does not state "
         "an area, so confirm your route when you ask for a quote."),
        ("dublin", "Dublin", ("fl", "db", "ias", "cpr"),
         "FastLane Couriers’ primary service area is Dublin. DropBy is launching first in Dublin. Irish Art Services lists "
         "nationwide collection and delivery throughout the Republic of Ireland. CPR Transport is based in Dublin."),
        ("northern-ireland", "Northern Ireland and cross-border", ("ni", "ias"),
         "Irish Art Services lists regular services between Ireland and Northern Ireland. N.I. Couriers is based in County "
         "Antrim and has not confirmed cross-border routes, so ask about your destination."),
        ("shipping", "UK, Europe and international", ("mw", "ias"),
         "Irish Art Services lists scheduled services to Great Britain and mainland Europe, and international shipping by "
         "arrangement. Maurice Ward Art Handling’s listing does not state its routes, so ask about yours."),
    ], True),
    ("hanging", "Art Hanging &amp; Installation",
     "Help hanging a single work or installing a collection, at home or at work.", [
        ("dublin", "Dublin and nearby areas by arrangement", ("hi",),
         "Hang-It works mainly in Dublin. Other areas may be possible by arrangement."),
        ("elsewhere", "Elsewhere in Ireland, by enquiry", ("mw", "ias"),
         "Maurice Ward Art Handling and Irish Art Services both list artwork installation, but neither listing states an "
         "installation area. Confirm that your location is covered before you book."),
    ], True),
    ("framing", "Framing", "Bespoke and conservation framing providers will appear here as listings are confirmed.", [], False),
]
PUBLIC_GROUPS = [g for g in GROUPS if g[4]]



def row(p, prefix, repeat_of=None, cat=None):
    """repeat_of: the id of this provider's first full listing in the same category (Services redesign, 18 Dec 2026). With
    every area shown, a repeat collapses to one line pointing to that listing; with one area chosen, it shows in full."""
    e = lambda t: t.replace("&", "&amp;")
    hid = f"sv-{prefix}-{p['key']}"
    media = ""
    if "photo" in p:
        ph = p["photo"]; base = "assets/services/" + ph["stem"]
        media = ('<figure class="pa-sv2-media"><picture>'
                 '<source type="image/webp" srcset="%(b)s-800.webp 800w, %(b)s-%(big)d.webp %(big)dw" sizes="(max-width:820px) 100vw, 360px">'
                 '<img src="%(b)s-%(big)d.jpg" width="%(w)d" height="%(h)d" alt="%(alt)s" data-kind="%(kind)s" loading="lazy" decoding="async"></picture>'
                 '<figcaption>%(credit)s</figcaption></figure>') % dict(b=base, big=ph.get("big", 1600), w=ph["w"], h=ph["h"], alt=ph["alt"],
                                                                      credit=ph["credit"], kind=ph.get("kind", "Photograph"))
    logo = ""
    if "logo" in p:
        lg = p["logo"]
        logo = ('<span class="pa-sv2-logo pa-sv2-logo--%s"><img src="assets/services/%s" width="%d" height="%d" alt="%s logo" data-kind="Logo"></span>'
                % (lg["plaque"], lg["file"], lg["w"], lg["h"], lg["alt"]))
    # optional (17 Dec 2026, Irish Art Services): further supplied photographs. Desktop: the main photograph with the others
    # in a row beneath it; narrow screens: one compact sideways-scrolling strip (CSS scroll-snap, no script). Every figure
    # carries the provider's exact credit; a visible shared credit line sits under the gallery. Omitted for every other
    # provider, so their markup is unchanged.
    if media and p.get("gallery"):
        credit = p["photo"]["credit"]
        items = "".join(
            '<figure class="pa-sv2-gallery-item"><picture>'
            '<source type="image/webp" srcset="%(b)s-800.webp 800w, %(b)s-%(big)d.webp %(big)dw" sizes="(max-width:820px) 60vw, 120px">'
            '<img src="%(b)s-%(big)d.jpg" width="%(w)d" height="%(h)d" alt="%(alt)s" data-kind="Photograph" loading="lazy" decoding="async"></picture>'
            '<figcaption><span class="pa-sv2-gallery-label">%(label)s</span><span class="pa-sr"> · %(credit)s</span></figcaption></figure>'
            % dict(b="assets/services/" + g["stem"], big=g["big"], w=g["w"], h=g["h"], alt=g["alt"], label=e(g["label"]), credit=credit)
            for g in p["gallery"])
        media = ('<div class="pa-sv2-gallery" role="group" aria-label="%s photographs"><div class="pa-sv2-gallery-track">%s%s</div>'
                 '<p class="pa-sv2-gallery-credit">Photos: %s</p></div>'
                 % (e(p["name"]), media.replace('<figure class="pa-sv2-media">', '<figure class="pa-sv2-media pa-sv2-gallery-main">', 1),
                    items, e(credit.split(": ", 1)[1])))
    lead = media or (logo and '<div class="pa-sv2-media pa-sv2-media--logo">%s</div>' % logo)
    if media:
        media_logo = logo
    else:
        media_logo = ""
    facts = "".join('<div><dt>%s</dt><dd>%s</dd></div>' % (e(k), e(v)) for k, v in p["facts"])
    # optional (17 Dec 2026, Irish Art Services): one service given particular prominence, in a highlighted panel above the
    # facts; omitted for every other provider, so their markup is unchanged
    if p.get("feature"):
        facts = '<div class="pa-sv2-feature"><dt>%s</dt><dd>%s</dd></div>' % (e(p["feature"][0]), e(p["feature"][1])) + facts
    links = []
    for href, label, track, ext in p["links"]:
        attrs = ' rel="noopener" target="_blank"' if ext else ""
        sr = '<span class="pa-sr"> (opens WhatsApp)</span>' if ext == "wa" else ('<span class="pa-sr"> (opens in a new tab)</span>' if ext else "")
        arrow = ' <span aria-hidden="true">↗</span>' if ext is True else ""
        links.append('<a href="%s"%s data-pa-track="%s">%s%s%s</a>' % (href, attrs, track, label, arrow, sr))
    status = '<p class="pa-sv2-status">%s</p>' % e(p["status"]) if p.get("status") else ""
    about = ' %s' % e(p["about"]) if p.get("about") else ""
    name = '%s<h4 id="%s">%s</h4>' % (status, hid, e(p["name"]))
    if not lead:   # no image or logo permission: the name stands in the left column (no placeholder panel)
        lead, name = '<div class="pa-sv2-name">%s</div>' % name, ""
    first_id = ' id="sv-%s-%s"' % (cat, p["key"]) if cat and not repeat_of else ""
    repeat = ('\n    <p class="pa-sv2-repeat"><strong>%s</strong> also serves this area. <a href="#%s">See the full listing</a></p>'
              % (e(p["name"]), repeat_of)) if repeat_of else ""
    return ('  <article class="pa-sv2-row%s"%s aria-labelledby="%s">%s\n    %s\n    <div class="pa-sv2-body">%s%s\n'
            '    <p class="pa-sv2-what">%s%s</p>\n    <dl class="pa-sv2-facts">%s</dl>\n    <p class="pa-sv2-contact">%s</p>\n    </div>\n  </article>'
            % (" is-repeat" if repeat_of else "", first_id, hid, repeat, lead, media_logo, name, e(p["what"]), about, facts, "".join(links)))


DIRECTORY_BACK = '<a class="pa-sv2-back" href="#services">← All art services</a>'


def group(g):
    key, heading, description, areas, _public = g
    seen, sections, chips = {}, [], ['<a class="pa-sv2-chip is-all" href="#sv-%s">All areas</a>' % key]
    for slug, area, keys, note in areas:
        area_id = f"sv-{key}-{slug}"
        rows = []
        for k in keys:
            for p in LISTED:
                if p["key"] == k:
                    rows.append(row(p, area_id, repeat_of=seen.get(k), cat=key))
                    seen.setdefault(k, f"sv-{key}-{k}")
        if rows:
            chips.append(f'<a class="pa-sv2-chip" href="#{area_id}">{area}</a>')
            sections.append(
                f'<section class="pa-sv2-area" id="{area_id}" aria-labelledby="{area_id}-h">'
                f'<h3 id="{area_id}-h">{area}</h3><p class="pa-sv2-area-note">{note}</p>' + "\n".join(rows) + '</section>'
            )
    return (f'<section class="pa-sv2-sec pa-sv2-directory" id="sv-{key}" aria-labelledby="sv-{key}-title"><div class="pa-wrap">'
            + DIRECTORY_BACK +
            f'<div class="pa-sv2-head"><h2 id="sv-{key}-title">{heading}</h2><p>{description}</p></div>'
            f'<nav class="pa-sv2-areas" aria-label="Choose an area">' + "".join(chips) + '</nav>'
            + "\n".join(sections) + '</div></section>')


# The two feature cards (founder approval 18 Dec 2026): text-only pending written wider-use grants.
# Existing supplier photographs remain in their individual listings; do not extend their grant by implication.
FEATURES = [
    ("transport", "Art Transport &amp; Delivery",
     ("Local collection and delivery", "Nationwide transport", "Northern Ireland and cross-border",
      "International shipping", "Shared artwork transport", "Specialist packing and crating"),
     "Explore transport and delivery"),
    ("hanging", "Art Hanging &amp; Installation",
     ("Professional artwork hanging", "Residential and commercial installation", "Specialist artwork installation"),
     "Explore hanging and installation"),
    ("framing", "Framing Options",
     ("Optional artist-led framing", "Already framed or supplied unframed", "Bespoke framing by enquiry"),
     "Explore framing options"),
]


def feature(f):
    key, heading, items, cta = f
    return ('<a class="pa-sv3-card pa-sv3-card--text" href="#sv-%s" data-pa-track="services_choose_%s">'
            '<span class="pa-sv3-text"><h2>%s</h2><span class="pa-sv3-list">%s</span>'
            '<span class="pa-sv3-cta">%s <span aria-hidden="true">→</span></span></span></a>'
            % (key, key, heading, "".join('<span>%s</span>' % i for i in items), cta))


SERVICE_LINKS = "".join(feature(f) for f in FEATURES)

BODY = """
<div class="pa-services">
<section class="pa-sv2-hero pa-sv3-hero" id="services" aria-labelledby="svH"><div class="pa-wrap">
  <p class="pa-sv3-eyebrow">Art Services &amp; Providers</p>
  <h1 id="svH">From the artist’s studio to your wall.</h1>
  <p class="pa-lede">Discover independent specialists in artwork transport, delivery and installation, plus optional framing offered by artists.</p>
  <nav class="pa-sv3-cards" aria-label="Browse art services">%s</nav>
  <p class="pa-sv2-quote-link"><a href="#sv-quote">Before you ask for a quote</a></p>
</div></section>

%s

<section class="pa-sv2-sec pa-sv2-directory" id="sv-framing" aria-labelledby="sv-framing-title"><div class="pa-wrap"><a class="pa-sv2-back" href="#services">← All art services</a>
  <div class="pa-sv2-head"><h2 id="sv-framing-title">Framing Options</h2><p>Some artists offer optional framing for their own artworks. Availability varies by artwork.</p></div>
  <dl class="pa-sv2-facts">
    <div><dt>Already framed or unframed</dt><dd>Where an artist has supplied this information, it appears in the artwork details.</dd></div>
    <div><dt>Optional or bespoke framing</dt><dd>Look for “Framing available — enquire for options” on the artwork page. Use its existing enquiry option to discuss styles, materials, cost and timing directly with the artist.</dd></div>
    <div><dt>Arranged with the artist</dt><dd>Framing is entirely voluntary. PlotArt does not supply or arrange frames; the artist confirms any additional charge separately from the artwork purchase.</dd></div>
  </dl>
  <p class="pa-sv2-contact"><a href="index.html">Explore our galleries →</a></p>
</div></section>

<section class="pa-sv2-sec pa-sv2-directory" id="sv-quote" aria-labelledby="sv-quote-title"><div class="pa-wrap">
  %s
  <div class="pa-sv2-head">
    <h2 id="sv-quote-title">Before you ask for a quote.</h2>
    <p>Share these details so the provider can tell you what they can do and price the job.</p>
  </div>
  <dl class="pa-sv2-facts">
    <div><dt>The artwork</dt><dd>Give the dimensions, weight if known, and whether the work is framed, glazed or already packed.</dd></div>
    <div><dt>Transport</dt><dd>Give the collection and delivery Eircodes or postcodes, preferred dates and any access restrictions. Ask who will pack the work and how transit insurance is arranged.</dd></div>
    <div><dt>Hanging</dt><dd>Share a photo of the wall, the wall type if known, and any fittings already on the artwork. Mention high walls or restricted access.</dd></div>
  </dl>
</div></section>

<section class="pa-sv2-foot"><div class="pa-wrap">
  <p>These independent providers have agreed to be listed on PlotArt. Please contact them directly to discuss services, quotations and insurance. PlotArt does not arrange or guarantee their work.</p>
  <p>Details are as supplied by each provider and may change, so please confirm them directly. Listing a provider isn’t a recommendation for any particular job, and other providers may be listed in future.</p>
</div></section>
</div>
""" % (SERVICE_LINKS, "\n\n".join(group(g) for g in PUBLIC_GROUPS), DIRECTORY_BACK)
assert all(any(p["key"] in keys for g in PUBLIC_GROUPS for _, _, keys, _note in g[3]) for p in LISTED)


FINE = ("Artworks in PlotArt galleries are offered by their artists: PlotArt introduces buyers; the artist is the seller. "
        "Providers listed on this page are independent businesses, not PlotArt partners, and PlotArt doesn't guarantee their services.")


def render():
    return S.artist_page(PATH, TITLE, DESC, BODY, current="services", hire_nav=HIRE, fine=FINE, styles=("assets/plotart-services.css",), services_nav=True)[1]


def write_site(base):
    """Write the page, its stylesheet and its provider images into the site at `base` (a checkout or a preview copy)."""
    (base / "plotart" / PATH).write_text(render(), encoding="utf-8")
    shutil.copyfile(CSS_SRC, base / "plotart" / "assets" / "plotart-services.css")
    (base / "plotart" / "assets" / "services").mkdir(parents=True, exist_ok=True)
    for src, rel in assets():
        shutil.copyfile(src, base / "plotart" / rel)


def main():
    page = ROOT / "plotart" / PATH
    imgdir = ROOT / "plotart" / "assets" / "services"
    if "--preview" in sys.argv:              # a review copy of the site, never the checkout; ignores the switch
        dest = Path(sys.argv[sys.argv.index("--preview") + 1]).resolve()
        if dest == ROOT or ROOT in dest.parents:
            raise SystemExit("SERVICES · --preview must write outside the repository")
        write_site(dest)
        print("SERVICES · preview written to %s (not the public site)" % dest)
        return
    if not ON:
        if page.exists() or CSS_OUT.exists() or imgdir.exists():
            raise SystemExit("SERVICES · paused (services_page off), but plotart/%s, its stylesheet or its images are still in the public site" % PATH)
        print("SERVICES · paused (services_page off): page, stylesheet and images absent from plotart/; nothing written")
        return
    want = render()
    if "--check" in sys.argv:
        if not CSS_OUT.exists() or CSS_OUT.read_bytes() != CSS_SRC.read_bytes():
            raise SystemExit("SERVICES · plotart/assets/plotart-services.css differs from its source")
        for src, rel in assets():
            if not (ROOT / "plotart" / rel).exists() or (ROOT / "plotart" / rel).read_bytes() != src.read_bytes():
                raise SystemExit("SERVICES · plotart/%s differs from its source copy" % rel)
        extra = sorted(set(f.name for f in imgdir.iterdir()) - set(Path(r).name for _, r in assets())) if imgdir.exists() else []
        if extra:
            raise SystemExit("SERVICES · images no listing uses: %s" % ", ".join(extra))
        if not page.exists() or page.read_text(encoding="utf-8") != want:
            raise SystemExit("SERVICES · plotart/%s differs from its reviewed source (rebuild and review)" % PATH)
        print("SERVICES · OK — plotart/%s matches its source; nothing written" % PATH)
        return
    write_site(ROOT)
    print("SERVICES · built plotart/%s" % PATH)


if __name__ == "__main__":
    main()
