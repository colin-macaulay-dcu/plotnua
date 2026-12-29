#!/usr/bin/env python3
"""
PLOTNUA · THE BORROWED GARDEN NOTICEBOARD · governed builder (MVP, founder decision 4 Nov 2026). NOT RELEASED.

Writes borrowed-garden-board.html (noindex, follow) from the approved-listings snapshot
(atlas-tools/garden-board/approved-listings.json: public fields only, written by the content pipeline from PlotArt
Studio's /api/pipeline/garden). The page is built on The Borrowed Garden Discovery's own shell (head, global header,
related Discoveries, footer) so it reads as part of that Discovery; the Discovery file itself is never written.

Every listing is checked again here, as the intake Worker and the Studio check it: closed lists for kind, county, type
of space and availability; a general area with no digits; 20-400 characters of text with no e-mail address, link,
telephone number, Eircode, house number or markup; dates only; only the allowed public fields. All text is escaped.
No monetisation field is accepted: the snapshot cannot carry a tier, a featured date or an account, and listings are
shown newest first, by date only.

The Discovery links to the two noticeboard views and a separate information page.
Contact between participants is NOT switched on: listings carry a reference and the page says contact opens later.

  python3 atlas-tools/build-garden-board.py                build into the repository
  python3 atlas-tools/build-garden-board.py --check        verify, write nothing
  python3 atlas-tools/build-garden-board.py --data F --root DIR [--endpoint URL] [--preview]
                                                           build into another tree (local previews and tests only)
"""
import html, json, pathlib, re, sys
from datetime import date

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import pn_header as H  # noqa: E402  the one global header, rendered for this page
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
ROOT = pathlib.Path(arg("--root") or HERE.parent)
DATA = pathlib.Path(arg("--data") or HERE / "garden-board" / "approved-listings.json")
CONFIG = json.loads((HERE / "garden-board" / "config.json").read_text(encoding="utf-8"))
ENDPOINT = arg("--endpoint") or CONFIG.get("endpoint")
CHECK, PREVIEW = "--check" in sys.argv, "--preview" in sys.argv
SHELL, PAGE = HERE.parent / "discovery-the-borrowed-garden.html", ROOT / "borrowed-garden-board.html"

KINDS = {"have": "I have space", "want": "I want space"}
SPACE = {"raised_beds": "Raised beds", "vegetable_patch": "A vegetable patch", "lawn": "Part of a lawn",
         "greenhouse": "A greenhouse or polytunnel", "orchard": "Fruit trees or an orchard corner", "flexible": "Open to suggestions"}
AVAIL = {"now": "Available now", "this_season": "This growing season", "next_season": "Next growing season", "flexible": "Flexible"}
COUNTIES = ["Antrim", "Armagh", "Carlow", "Cavan", "Clare", "Cork", "Derry", "Donegal", "Down", "Dublin", "Fermanagh", "Galway", "Kerry",
            "Kildare", "Kilkenny", "Laois", "Leitrim", "Limerick", "Longford", "Louth", "Mayo", "Meath", "Monaghan", "Offaly", "Roscommon", "Sligo",
            "Tipperary", "Tyrone", "Waterford", "Westmeath", "Wexford", "Wicklow"]
RULES = {"link": re.compile(r"(https?://|www\.|\b[a-z0-9-]{2,}\.(?:com|ie|net|org|co|uk|io|eu|info|biz|app|dev|ly|me)\b)", re.I),
         "email": re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]+"), "phone": re.compile(r"\d(?:[\s().\-]?\d){6,}"), "markup": re.compile(r"[<>]"),
         "eircode": re.compile(r"\b[ACDEFHKNPRTVWXY][0-9]{2}[0-9W]?\s?[0-9ACDEFHKNPRTVWXY]{4}\b", re.I),
         "house": re.compile(r"\b\d+[a-z]?\s+[a-z]+(?:\s+[a-z]+)?\s+(?:road|rd|street|st|avenue|ave|park|drive|lane|close|crescent|grove|court|way|terrace|place|view|heights|gardens|square)\b", re.I)}
FIELDS = {"ref", "kind", "county", "area", "space_type", "availability", "text", "photo", "posted", "expires"}
REF = re.compile(r"^PN-G-\d{6}-[0-9A-F]{4}$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PHOTO = re.compile(r"^assets/garden-board/photos/[a-z0-9-]+\.(?:webp|jpg)$")
ENDPOINT_RE = re.compile(r"^https://[a-z0-9.-]+\.workers\.dev/v1/garden-listings$|^https://[a-z0-9.-]+\.plotnua\.ie/v1/garden-listings$|^http://(127\.0\.0\.1|localhost):\d{2,5}/v1/garden-listings$")
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
E = lambda s: html.escape(str(s), quote=True)
CONSENT = ("I am over 18. I agree that PlotNua may show this listing on The Borrowed Garden noticeboard, without my name or "
           "contact details, and keep my e-mail address privately so PlotNua can contact me about it.")


def die(m):
    sys.exit("REFUSED: " + m)


def bad_text(t, lo, hi):
    if not (lo <= len(t) <= hi): return "length"
    for k, rx in RULES.items():
        if rx.search(t): return k
    return None


def validate(listings):
    seen = set()
    for i, l in enumerate(listings):
        if not isinstance(l, dict) or set(l) - FIELDS or not {"ref", "kind", "county", "area", "space_type", "availability", "text", "posted", "expires"} <= set(l):
            die("listing %d: only the public fields are allowed, and all of them are required" % i)
        if not REF.match(l["ref"]) or l["ref"] in seen: die("listing %d: bad or repeated reference" % i)
        seen.add(l["ref"])
        if l["kind"] not in KINDS or l["county"] not in COUNTIES or l["space_type"] not in SPACE or l["availability"] not in AVAIL:
            die("listing %s: a value is not on its closed list" % l["ref"])
        if re.search(r"\d", l["area"]) or bad_text(l["area"], 2, 40): die("listing %s: the area must be general (no numbers or contact details)" % l["ref"])
        why = bad_text(l["text"], 20, 400)
        if why: die("listing %s: the text fails the %s rule" % (l["ref"], why))
        if not DAY.match(l["posted"]) or not DAY.match(l["expires"]): die("listing %s: dates must be YYYY-MM-DD" % l["ref"])
        if l.get("photo"):
            if not PHOTO.match(l["photo"]) or not (ROOT / l["photo"]).exists(): die("listing %s: the photograph must be an approved file in assets/garden-board/photos/" % l["ref"])
    order = [l["posted"] for l in listings]
    if order != sorted(order, reverse=True): die("listings must be newest first, by date posted only")


def nice(d):
    y, m, dd = (int(x) for x in d.split("-"))
    return "%d %s %d" % (dd, MONTHS[m - 1], y)


def card(l):
    kind = l["kind"]
    return ('<li class="gb-card is-%s" data-kind="%s" data-county="%s" data-area="%s">'
            '<p class="gb-kind"><span class="gb-dot" aria-hidden="true"></span>%s</p>'
            '<h3 class="gb-where">%s<span>Co. %s</span></h3>'
            '<p class="gb-text">%s</p>'
            '<ul class="gb-facts" role="list"><li>%s</li><li>%s</li></ul>'
            '<p class="gb-meta"><span>%s</span><span>Posted %s</span><span>Listed until %s</span></p></li>'
            % (kind, kind, E(l["county"]), E(l["area"]), E(KINDS[kind]), E(l["area"]), E(l["county"]), E(l["text"]),
               E(SPACE[l["space_type"]]), E(AVAIL[l["availability"]]), E(l["ref"]), nice(l["posted"]), nice(l["expires"])))


def form():
    if not ENDPOINT:
        return ('<details class="gb-post" id="post"><summary class="gb-h2">Post a listing</summary>'
                '<p class="gb-closed">The noticeboard isn&rsquo;t taking listings yet. Please come back soon.</p></details>')
    if not ENDPOINT_RE.match(ENDPOINT): die("the intake endpoint must be the noticeboard Worker's /v1/garden-listings address")
    opt = lambda d: "".join('<option value="%s">%s</option>' % (E(k), E(v)) for k, v in d.items())
    counties = "".join("<option>%s</option>" % c for c in COUNTIES)
    return ('<details class="gb-post" id="post"><summary class="gb-h2">Post a listing</summary>'
            '<p class="gb-sub">Free. PlotNua reads every listing before it appears, and never shows your name or contact details.</p>'
            '<form id="gbForm" method="post" action="%s">'
            '<fieldset class="gb-side"><legend class="gb-l">Which side are you on?</legend>'
            '<label class="gb-pick is-have"><input type="radio" name="kind" value="have" required><span><b>I have space</b>A garden, or part of one, someone could grow in.</span></label>'
            '<label class="gb-pick is-want"><input type="radio" name="kind" value="want"><span><b>I want space</b>Somewhere nearby to grow.</span></label></fieldset>'
            '<div class="gb-two"><div><label class="gb-l" for="gbCounty">County</label><select id="gbCounty" name="county" required><option value="">Choose&hellip;</option>%s</select></div>'
            '<div><label class="gb-l" for="gbArea">General area</label><input id="gbArea" name="area" maxlength="40" required placeholder="A town or neighbourhood, e.g. Raheny" autocomplete="off"></div></div>'
            '<div class="gb-two"><div><label class="gb-l" for="gbType">Type of space</label><select id="gbType" name="space_type" required><option value="">Choose&hellip;</option>%s</select></div>'
            '<div><label class="gb-l" for="gbWhen">When</label><select id="gbWhen" name="availability" required><option value="">Choose&hellip;</option>%s</select></div></div>'
            '<label class="gb-l" for="gbText">A short description</label>'
            '<textarea id="gbText" name="description" minlength="20" maxlength="400" required placeholder="Describe your garden, or tell us a little about yourself and what you hope to grow." aria-describedby="gbCount gbNo"></textarea>'
            '<div class="gb-count" id="gbCount" aria-live="polite">0 / 400</div>'
            '<p class="gb-no" id="gbNo">Please leave out names, addresses, Eircodes, phone numbers and e-mail addresses.</p>'
            '<label class="gb-l" for="gbEmail">Your e-mail address (private)</label>'
            '<input id="gbEmail" name="email" type="email" maxlength="120" required autocomplete="email" aria-describedby="gbEmailNote">'
            '<p class="gb-no" id="gbEmailNote">Never shown on the noticeboard. PlotNua uses it only about this listing. <a href="privacy.html#borrowed-garden-noticeboard">How listings are handled</a></p>'
            '<label class="gb-tick"><input type="checkbox" name="consent" value="1" required> %s</label>'
            '<div class="gb-hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>'
            '<input type="hidden" name="t" value="">'
            '<button class="gb-btn" type="submit">Send for review</button>'
            '<p class="gb-result" id="gbResult" role="status" aria-live="polite" hidden></p>'
            '</form><p class="gb-no"><a href="terms.html#borrowed-garden-noticeboard">Noticeboard terms</a></p></details>' % (E(ENDPOINT), counties, opt(SPACE), opt(AVAIL), E(CONSENT)))


EXAMPLES = {
    "have": (
        ("Two raised beds", "South Dublin", "Two sunny beds beside the lawn are free this spring. There is a tap nearby and side-gate access by arrangement. I’d be happy for someone to grow vegetables and herbs here.",
         "assets/img/faeb58a1d6a8ed1a-960w.webp"),
        ("A corner of the lawn", "Co. Kildare", "I have a sunny patch that could take a small vegetable bed. Evenings or weekends suit for access. We could start with one growing season.", ""),
    ),
    "want": (
        ("A first vegetable patch", "North Dublin", "I’m a beginner with a few pots on my balcony. I’d love a small patch for beans, lettuce and herbs within cycling distance. I can bring my own tools and visit at weekends.", ""),
        ("Room to grow for the season", "Co. Wicklow", "I’ve grown vegetables for a few years and now live in a flat. I’m looking for a bed or two for potatoes and greens. I can visit a couple of evenings a week.", ""),
    ),
}


def examples():
    cards = []
    for kind, notices in EXAMPLES.items():
        for title, area, description, photo in notices:
            image = ('<img class="bg-example-photo" src="%s" loading="lazy" decoding="async" width="960" height="524" '
                     'alt="AI illustration of raised vegetable beds beside a lawn.">' % E(photo)) if photo else ""
            cards.append(
                '<li class="gb-card is-%s" data-example-kind="%s">%s'
                '<p class="gb-kind">Example only</p><h3 class="gb-where">%s<span>%s</span></h3>'
                '<p class="gb-text">%s</p></li>' % (kind, kind, image, E(title), E(area), E(description))
            )
    return ('<section class="bg-examples" aria-labelledby="gbExampleTitle">'
            '<h2 class="gb-h2" id="gbExampleTitle">Example notices</h2>'
            '<p>Fictional examples to help you write your own notice.</p>'
            '<ul class="gb-list" role="list">%s</ul></section>' % "".join(cards))


def add_cards():
    return """<ul class="bg-card-grid" role="list" aria-label="Add a notice">
      <li class="bg-slot" data-slot="have"><a href="#post-have">
        <span class="bg-card-type">Space to share <span aria-hidden="true">+</span></span>
        <span class="bg-card-fields"><span>General area</span><span>Type of space</span><span>Availability</span></span>
        <strong>Offer a growing space &rarr;</strong>
      </a></li>
      <li class="bg-slot" data-slot="want"><a href="#post-want">
        <span class="bg-card-type">Looking for space <span aria-hidden="true">+</span></span>
        <span class="bg-card-fields"><span>General area</span><span>Space you need</span><span>Availability</span></span>
        <strong>Post what you’re looking for &rarr;</strong>
      </a></li>
    </ul>"""


def body(listings):
    counties = sorted({l["county"] for l in listings})
    cards = "".join(card(l) for l in listings)
    preview = '<p class="gb-preview">Private preview &middot; not public</p>' if PREVIEW else ""
    return ('<main class="gb bg-notice" id="pn-main">\n'
            '<header class="bg-notice-heading">%s\n'
            '  <a class="bg-sub-back" href="discovery-the-borrowed-garden.html">← The Borrowed Garden</a>'
            '  <h1 id="gbTitle">Garden noticeboard</h1>\n'
            '</header>\n'
            '<nav class="bg-board-links" aria-label="The Borrowed Garden pages">\n'
            '  <a href="borrowed-garden-board.html?view=have" data-board-side="have">Space to share</a>\n'
            '  <a href="borrowed-garden-board.html?view=want" data-board-side="want">Looking for space</a>\n'
            '  <a href="borrowed-garden-information.html">Information</a>\n'
            '</nav>\n'
            '<div class="gb-body">\n'
            '  <section id="gb-results" aria-labelledby="gbResultsTitle">\n'
            '  <div class="gb-results-head"><h2 class="gb-h2" id="gbResultsTitle">Live notices</h2></div>\n'
            '  <div class="gb-filters" role="group" aria-label="Filter the noticeboard"%s>\n'
            '    <div><label class="gb-l" for="gbFCounty">County</label><select id="gbFCounty"><option value="">All counties</option>%s</select></div>\n'
            '    <div><label class="gb-l" for="gbFArea">Area</label><select id="gbFArea" disabled><option value="">All areas</option></select></div>\n'
            '  </div>\n'
            '  <p class="gb-showing" id="gbShowing" aria-live="polite"></p>\n'
            '  <ul class="gb-list" id="gbList" role="list">%s</ul>\n'
            '  <p class="gb-empty" id="gbEmpty">No live notices yet.</p>\n'
            '  </section>\n'
            '  %s\n'
            '  %s\n'
            '  %s\n'
            '</div>\n</main>\n' % (preview, "" if listings else " hidden", "".join("<option>%s</option>" % E(c) for c in counties),
                                     cards, examples(), add_cards(), form()))


PAGE_CSS = """<style>
/* ==== The Borrowed Garden noticeboard (MVP, 4 Nov 2026) · page-local, on the Discovery's identity and pn-bg-editorial ==== */
body.pn-id.pn-pd .gb{ padding-bottom:clamp(56px,7vw,112px); }
body.pn-id.pn-pd .gb-preview{ display:inline-block; margin:0 0 18px; padding:6px 10px; border:1px solid #CF8566; color:#F0C2A9; font:700 11px/1 var(--p4-sans); letter-spacing:.16em; text-transform:uppercase; }
#post{ scroll-margin-top:90px; }
body.pn-id.pn-pd .gb-body{ padding-top:0; }
#gb-results{ scroll-margin-top:100px; }
.gb-filters[hidden]{ display:none; }
.bg-examples{ margin-top:32px; }
.gb-results-head{ display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:8px 18px; margin-bottom:14px; }
body.pn-id.pn-pd .gb-results-head a{ color:#CFE0B4; }
body.pn-id.pn-pd .gb-limits summary{ cursor:pointer; font-weight:700; color:var(--p4-ivory); }
body.pn-id.pn-pd .gb-limits[open] summary{ margin-bottom:10px; }
body.pn-id.pn-pd .gb-limits p + p{ margin-top:10px; }
@media (max-width:1023px){ .gb-list{ grid-template-columns:1fr 1fr; } }
.gb-filters{ display:grid; grid-template-columns:1fr 1fr; gap:14px 18px; align-items:end; padding:18px; border:1px solid var(--bg-line,#37422D); border-radius:4px; background:var(--bg-field,#1F241B); }
body.pn-id.pn-pd .gb-l{ display:block; margin:0 0 6px; font:700 12px/1.2 var(--p4-sans); letter-spacing:.16em; text-transform:uppercase; color:var(--bg-amber-2,#CFE0B4); }
body.pn-id.pn-pd .gb select, body.pn-id.pn-pd .gb input[type="text"], body.pn-id.pn-pd .gb input:not([type]), body.pn-id.pn-pd .gb input[type="email"], body.pn-id.pn-pd .gb textarea{
  width:100%; box-sizing:border-box; min-height:46px; padding:10px 12px; background:#151815; color:var(--p4-ivory); border:1px solid #4A4B4F; border-radius:3px; font:400 16px/1.4 var(--p4-sans); }
body.pn-id.pn-pd .gb select:disabled{ opacity:.5; }
body.pn-id.pn-pd .gb-showing{ margin:18px 0 0; font:500 14px/1.4 var(--p4-sans); color:var(--p4-stone); }
.gb-list{ list-style:none; padding:0; margin:14px 0 0; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
body.pn-id.pn-pd .gb-card{ position:relative; display:flex; flex-direction:column; padding:20px 20px 18px; border:1px solid var(--bg-line,#37422D); border-top:3px solid #A3BE7E; border-radius:4px; background:var(--bg-field,#1F241B); }
body.pn-id.pn-pd .gb-card.is-want{ border-top-color:#D2AE6E; background:#24211C; border-color:#3F382C; }
body.pn-id.pn-pd .gb-card[hidden]{ display:none; }
body.pn-id.pn-pd .gb-kind{ margin:0; font:700 12px/1.2 var(--p4-sans); letter-spacing:.18em; text-transform:uppercase; color:#CFE0B4; display:flex; align-items:center; gap:8px; }
body.pn-id.pn-pd .is-want .gb-kind{ color:#E8CF9E; }
.gb-dot{ width:9px; height:9px; border-radius:0 8px 0 8px; background:#A3BE7E; } .is-want .gb-dot{ border-radius:50%; background:#D2AE6E; }
body.pn-id.pn-pd .gb-where{ margin:12px 0 0; font-family:var(--p4-serif); font-weight:400; font-size:clamp(24px,2vw,30px); line-height:1.1; color:var(--p4-ivory); }
body.pn-id.pn-pd .gb-where span{ display:block; margin-top:4px; font:500 14px/1.3 var(--p4-sans); color:var(--p4-stone); }
body.pn-id.pn-pd .gb-text{ margin:12px 0 0; font:400 16px/1.55 var(--p4-sans); color:#E4DED3; flex:1; }
.gb-facts{ list-style:none; padding:0; margin:14px 0 0; display:flex; flex-wrap:wrap; gap:6px; }
body.pn-id.pn-pd .gb-facts li{ font:600 12.5px/1 var(--p4-sans); color:var(--p4-ivory); padding:7px 9px; border:1px solid #4A4B4F; border-radius:999px; }
body.pn-id.pn-pd .gb-meta{ margin:14px 0 0; padding-top:12px; border-top:1px solid rgba(242,235,224,.1); display:flex; flex-wrap:wrap; gap:4px 14px; font:500 12.5px/1.4 var(--p4-sans); color:var(--p4-stone); }
body.pn-id.pn-pd .gb-meta span:first-child{ font-family:ui-monospace,monospace; color:var(--p4-ivory); }
body.pn-id.pn-pd .gb-empty{ margin:18px 0 0; padding:22px; border:1px dashed #4A4B4F; border-radius:4px; color:var(--p4-stone); }
body.pn-id.pn-pd .gb-empty a{ color:#E8A88A; }
body.pn-id.pn-pd .gb-limits{ margin:clamp(28px,3vw,40px) 0 0; padding:18px 20px; border-left:3px solid #A3BE7E; background:rgba(163,190,126,.06); }
body.pn-id.pn-pd .gb-limits p{ margin:0; font:400 15.5px/1.6 var(--p4-sans); color:var(--p4-stone); max-width:78ch; }
body.pn-id.pn-pd .gb-limits a{ color:#E8A88A; }
body.pn-id.pn-pd .gb-post{ margin:clamp(40px,5vw,72px) 0 0; padding:clamp(22px,3vw,36px); border:1px solid #4A4B4F; border-top:2px solid #CF8566; border-radius:4px; max-width:760px; }
body.pn-id.pn-pd .gb-h2{ margin:0; font-family:var(--p4-serif); font-weight:400; font-size:clamp(30px,3vw,42px); line-height:1.1; color:var(--p4-ivory); }
body.pn-id.pn-pd .gb-sub, body.pn-id.pn-pd .gb-closed{ margin:10px 0 22px; color:var(--p4-stone); font:400 16px/1.55 var(--p4-sans); }
.gb-side{ border:0; padding:0; margin:0 0 18px; display:grid; grid-template-columns:1fr 1fr; gap:12px; }
body.pn-id.pn-pd .gb-pick{ display:flex; gap:10px; padding:14px; border:1px solid #4A4B4F; border-radius:4px; cursor:pointer; color:var(--p4-stone); font:400 14.5px/1.45 var(--p4-sans); }
body.pn-id.pn-pd .gb-pick b{ display:block; color:var(--p4-ivory); font-size:16px; margin-bottom:2px; }
body.pn-id.pn-pd .gb-pick.is-have:has(input:checked){ border-color:#A3BE7E; background:rgba(163,190,126,.08); }
body.pn-id.pn-pd .gb-pick.is-want:has(input:checked){ border-color:#D2AE6E; background:rgba(210,174,110,.08); }
.gb-two{ display:grid; grid-template-columns:1fr 1fr; gap:14px; margin:0 0 16px; }
body.pn-id.pn-pd .gb textarea{ min-height:120px; resize:vertical; }
body.pn-id.pn-pd .gb-count{ text-align:right; font:500 12.5px/1 var(--p4-sans); color:var(--p4-stone); margin:6px 0 0; }
body.pn-id.pn-pd .gb-no{ margin:6px 0 16px; font:400 13.5px/1.5 var(--p4-sans); color:var(--p4-stone); }
body.pn-id.pn-pd .gb-tick{ display:flex; gap:10px; align-items:flex-start; margin:4px 0 18px; font:400 14.5px/1.5 var(--p4-sans); color:var(--p4-stone); }
body.pn-id.pn-pd .gb-tick input{ margin-top:4px; }
.gb-hp{ position:absolute; left:-10000px; width:1px; height:1px; overflow:hidden; }
body.pn-id.pn-pd .gb-btn{ min-height:52px; padding:0 26px; border:0; border-radius:999px; background:var(--p4-terra,#CF8566); color:var(--p4-anth,#1B1C1E); font:700 16px/1 var(--p4-sans); cursor:pointer; }
body.pn-id.pn-pd .gb-btn:disabled{ opacity:.6; cursor:wait; }
body.pn-id.pn-pd .gb-result{ margin:16px 0 0; padding:12px 14px; border-radius:3px; background:rgba(163,190,126,.12); color:var(--p4-ivory); }
body.pn-id.pn-pd .gb-result.is-bad{ background:rgba(207,133,102,.14); }
@media (max-width:719px){
  .gb-list, .gb-two, .gb-side{ grid-template-columns:1fr; }
  .gb-filters{ grid-template-columns:1fr; padding:14px; gap:12px; }
  body.pn-id.pn-pd .gb-card{ padding:18px 16px 16px; }
}
</style>
"""

PAGE_JS = """<script>
/* The Borrowed Garden noticeboard: filter by side, county and area (no network), and the listing form. */
(function () {
  var list = document.getElementById('gbList'); if (!list) return;
  var cards = [].slice.call(list.querySelectorAll('.gb-card'));
  var links = document.querySelectorAll('[data-board-side]');
  var slots = document.querySelectorAll('[data-slot]');
  var examples = document.querySelectorAll('[data-example-kind]');
  var fc = document.getElementById('gbFCounty'), fa = document.getElementById('gbFArea');
  var showing = document.getElementById('gbShowing'), empty = document.getElementById('gbEmpty');
  var post = document.getElementById('post');
  var view = new URLSearchParams(location.search).get('view');
  var kind = view === 'have' || view === 'want' ? view : 'all';
  var oldViews = { '#space-to-share': 'have', '#looking-for-space': 'want' };
  if (Object.hasOwn(oldViews, location.hash)) kind = oldViews[location.hash];
  if (/^#(?:board-information|short-answer|bg-[a-z-]+|explore-providers)$/.test(location.hash)) {
    location.replace('borrowed-garden-information.html' + location.hash);
    return;
  }
  var currentCards = cards.filter(function (card) { return kind === 'all' || card.dataset.kind === kind; });
  var counties = [...new Set(currentCards.map(function (card) { return card.dataset.county; }))].sort();
  fc.replaceChildren(new Option('All counties', ''), ...counties.map(function (county) { return new Option(county); }));
  fc.closest('.gb-filters').hidden = !currentCards.length;
  var title = kind === 'have' ? 'Space to share' : kind === 'want' ? 'Looking for space' : 'Garden noticeboard';
  document.getElementById('gbTitle').textContent = title;
  document.title = title + ' | The Borrowed Garden | PlotNua';
  links.forEach(function (link) {
    if (link.dataset.boardSide === kind) link.setAttribute('aria-current', 'page');
  });
  slots.forEach(function (slot) { slot.hidden = kind !== 'all' && slot.dataset.slot !== kind; });
  examples.forEach(function (example) { example.hidden = kind !== 'all' && example.dataset.exampleKind !== kind; });
  function openForm() {
    var hash = location.hash;
    if (hash !== '#post' && hash !== '#post-have' && hash !== '#post-want') return;
    post.open = true;
    var selected = hash === '#post-have' ? 'have' : hash === '#post-want' ? 'want' : kind;
    var input = post.querySelector('[name="kind"][value="' + selected + '"]');
    if (input) input.checked = true;
    if (hash !== '#post') post.scrollIntoView();
  }
  function areas() {
    var c = fc.value, seen = {}, opts = ['<option value="">All areas</option>'];
    currentCards.forEach(function (x) { if (c && x.dataset.county === c && !seen[x.dataset.area]) { seen[x.dataset.area] = 1; } });
    Object.keys(seen).sort().forEach(function (a) { var o = document.createElement('option'); o.textContent = a; opts.push(o.outerHTML); });
    fa.innerHTML = opts.join(''); fa.disabled = !c;
  }
  function apply() {
    var c = fc.value, a = fa.value, n = 0;
    cards.forEach(function (x) {
      var ok = (kind === 'all' || x.dataset.kind === kind) && (!c || x.dataset.county === c) && (!a || x.dataset.area === a);
      x.hidden = !ok; if (ok) n++;
    });
    empty.hidden = n !== 0;
    empty.textContent = currentCards.length ? 'No notices match these filters.' : 'No live notices yet.';
    showing.textContent = currentCards.length ? 'Showing ' + n + ' of ' + currentCards.length + ' notice' + (currentCards.length === 1 ? '' : 's') + '.' : '';
  }
  window.addEventListener('hashchange', openForm);
  document.querySelector('.bg-card-grid').addEventListener('click', function (event) {
    var link = event.target.closest('a');
    if (link && link.hash === location.hash) openForm();
  });
  fc.addEventListener('change', function () { areas(); apply(); });
  fa.addEventListener('change', apply);
  apply();
  openForm();
  var f = document.getElementById('gbForm'); if (!f) return;
  var t = f.querySelector('[name="t"]'); t.value = String(Date.now());
  var ta = document.getElementById('gbText'), cnt = document.getElementById('gbCount');
  ta.addEventListener('input', function () { cnt.textContent = ta.value.length + ' / 400'; });
  var res = document.getElementById('gbResult'), btn = f.querySelector('.gb-btn');
  f.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var body = {}; new FormData(f).forEach(function (v, k) { body[k] = v; });
    btn.disabled = true; res.hidden = true;
    fetch(f.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        res.hidden = false; res.classList.toggle('is-bad', !j.ok);
        res.textContent = j.ok ? 'Thank you. PlotNua will read your listing before it appears. Your reference is ' + j.reference + '. To change or remove it, e-mail hello@plotnua.ie with this reference.'
                               : (j.error || 'Your listing could not be sent. Please try again later.');
        if (j.ok) { f.reset(); t.value = String(Date.now()); cnt.textContent = '0 / 400'; }
      })
      .catch(function () { res.hidden = false; res.classList.add('is-bad'); res.textContent = 'Your listing could not be sent. Please try again later.'; })
      .then(function () { btn.disabled = false; });
  });
})();
</script>
"""


def page(shell, listings):
    t = shell
    reps = [(r"<title>[^<]*</title>", "<title>The Borrowed Garden noticeboard | PlotNua</title>"),
            (r'<meta name="description" content="[^"]*">', '<meta name="description" content="A free noticeboard for garden space in Ireland: people with ground to share, and people looking for somewhere to grow.">'),
            (r'<meta name="robots" content="[^"]*">', '<meta name="robots" content="noindex, follow">'),
            (r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="https://plotnua.ie/borrowed-garden-board.html">')]
    for rx, new in reps:
        n = len(re.findall(rx, t))
        if n == 0 and "robots" in rx:
            t = t.replace("</head>", '<meta name="robots" content="noindex, follow">\n</head>', 1); continue
        if n != 1: die("Discovery shell: %s found %d times" % (rx, n))
        t = re.sub(rx, lambda m: new, t, count=1)
    t = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", t, flags=re.S)
    t = re.sub(r'<meta property="og:[^"]*" content="[^"]*">\n?|<meta name="twitter:[^"]*" content="[^"]*">\n?', "", t)
    i = t.index('<header class="d-hero bg-hero')
    j = t.index('<footer>', i)
    t = t[:i] + body(listings) + "\n" + t[j:]
    t = re.sub(r'^<link rel="(?:stylesheet" href="assets/identity/pn-compare|preload" as="image)[^\n]+\n', '', t, flags=re.M)
    t = re.sub(r'^<script src="assets/identity/pn-compare[^\n]+\n', '', t, flags=re.M)
    t = t.replace("</head>", PAGE_CSS + "</head>", 1)
    k = t.rindex("</body>"); t = t[:k] + PAGE_JS + t[k:]
    banner = not H.has_own_banner(t[t.index("<body"):])
    for k, new in (("BAR", H.bar("borrowed-garden-board.html", H.RAIL_BEGIN in t, banner)), ("ROW", H.row("borrowed-garden-board.html"))):
        rx = re.compile(re.escape("<!-- PLOTNUA HEADER v2 · %s · BEGIN" % k) + r".*?" + re.escape("<!-- PLOTNUA HEADER v2 · %s · END -->" % k) + r"\n", re.S)
        if len(rx.findall(t)) != 1: die("Discovery shell: header %s block not found exactly once" % k)
        t = rx.sub(lambda m: new, t, count=1)
    t = t.replace("<!DOCTYPE html>\n", "<!DOCTYPE html>\n<!-- PLOTNUA BORROWED GARDEN NOTICEBOARD · generated by atlas-tools/build-garden-board.py from the approved listings — do not hand-edit -->\n", 1)
    return t


def main():
    d = json.loads(DATA.read_text(encoding="utf-8"))
    listings = d.get("listings")
    if not isinstance(listings, list): die("the snapshot has no listings list")
    validate(listings)
    new_page = page(SHELL.read_text(encoding="utf-8"), listings)
    if CHECK:
        ok = PAGE.exists() and PAGE.read_text(encoding="utf-8") == new_page
        print("GARDEN NOTICEBOARD · " + ("OK (%d approved listings; page noindex)" % len(listings) if ok else "NOT BUILT or out of date"))
        sys.exit(0 if ok else 1)
    PAGE.write_text(new_page, encoding="utf-8")
    print("built: %d approved listings; %s written" % (len(listings), PAGE))


if __name__ == "__main__":
    main()
