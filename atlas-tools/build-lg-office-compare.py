#!/usr/bin/env python3
"""LIVING IN THE GARDEN · the garden office comparison at the end of the main content (founder instruction, 31 Dec 2026).

Plain HTML in the page: readable without JavaScript and without an Eircode. One <table>, one row per building, laid out
by pn-lg-compare.css as cards on phones and as side-by-side columns on wide screens.

Source: atlas-tools/lg-office-compare.json (the chosen buildings and the wording of each inclusion) checked against
garden-room-recommendation-universe-v1.json (the published Atlas universe). A row is refused unless:
  1 three to six rows, each from a different maker, each still listed in the page's gallery under the named maker;
  2 the Atlas price is Verified, Product-Specific or unscoped, in euro, safe for matching, equal to the row's figure;
  3 the building has no price-presentation hold;
  4 VAT agrees with Atlas (Yes = included; Unknown = not confirmed) and "From" agrees with Atlas's Starting From;
  5 the source link is Atlas's own product address;
  6 every inclusion has a known state, and an unconfirmed or partial one says why.
A figure past Atlas's priceFreshUntil is written as "Price not currently verified" (daily, by price-expiry.py --apply);
pn-lg-compare.js applies the same rule in the browser. No price is ever changed by this file: a new figure needs a new check.

ALSO WRITES (2 Jan 2027, founder instruction) the compact price summary on garden-offices-ireland.html, from the same rows and
under the same rules, so the two pages cannot disagree. Every qualification in a row is carried word for word; the full
comparison stays on Living in the Garden and the summary links to it. The daily price job may commit only the files its
workflow names, and that page is not one of them, so it runs this file with --living-garden. If a figure passes its last day,
pn-office-summary.js refuses it in the browser at once; --check then warns (it does not stop other releases) until this file
is run without that flag.

  python3 atlas-tools/build-lg-office-compare.py            write both regions
  python3 atlas-tools/build-lg-office-compare.py --living-garden   write Living in the Garden's region only (daily price job)
  python3 atlas-tools/build-lg-office-compare.py --check    exit 1 if the page differs or a rule above fails
  python3 atlas-tools/build-lg-office-compare.py --faults   planted faults, each of which must be refused
"""
import copy, datetime as dt, html, json, os, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "discovery-living-in-the-garden.html"
OFFICES = ROOT / "garden-offices-ireland.html"
CONFIG = ROOT / "atlas-tools" / "lg-office-compare.json"
UNIVERSE = ROOT / "garden-room-recommendation-universe-v1.json"
HOLDS = ROOT / "atlas-tools" / "price-presentation-holds.json"
BEGIN = "<!-- PN-LG-COMPARE v1 · BEGIN · built by atlas-tools/build-lg-office-compare.py · do not hand-edit -->"
END = "<!-- PN-LG-COMPARE v1 · END -->"
MAIN = '<main id="pn-main">\n'
SUM_BEGIN = "<!-- PN-OFFICE-SUMMARY v1 · BEGIN · built by atlas-tools/build-lg-office-compare.py · do not hand-edit -->"
SUM_END = "<!-- PN-OFFICE-SUMMARY v1 · END -->"
FULL = "discovery-living-in-the-garden.html#compare-garden-offices"
NUM = ["", "", "", "Three", "Four", "Five", "Six"]
UNVERIFIED = "Price not currently verified"
KINDS = ("kit", "shell", "finished")
STATE = {"inc": "Included", "part": "Partly included", "no": "Extra", "unk": "Not confirmed"}
COLS = [("size", "Size"), ("insulation", "Insulation"), ("price", "Advertised price"), ("vat", "VAT"), ("delivery", "Delivery"),
        ("installation", "Installation"), ("foundations", "Foundations"), ("electrics", "Electrics"), ("source", "Source and date")]
e = lambda s: html.escape(s, quote=True)


def as_of():
    if os.environ.get("PLOTNUA_PRICE_AS_OF"):
        return os.environ["PLOTNUA_PRICE_AS_OF"]
    from zoneinfo import ZoneInfo
    return dt.datetime.now(ZoneInfo("Europe/Dublin")).date().isoformat()


def load():
    page = PAGE.read_text(encoding="utf-8")
    dg = json.loads(re.search(r'id="dg-data">(.*?)</script>', page, re.S).group(1).replace("<\\/", "</"))
    return (page, json.loads(CONFIG.read_text(encoding="utf-8"))["rows"],
            {p["id"]: p for p in json.loads(UNIVERSE.read_text(encoding="utf-8"))["products"]},
            {h["productId"] for h in json.loads(HOLDS.read_text(encoding="utf-8"))["holds"]},
            {p["id"]: p["m"] for p in dg["products"]})


def problems(rows, uni, holds, listed):
    bad = []
    if not 3 <= len(rows) <= 6: bad.append("three to six rows are required")
    if len({r["gallery"] for r in rows}) != len(rows): bad.append("each row must be from a different maker")
    for r in rows:
        n, p = r["maker"], uni.get(r["productId"])
        if not p: bad.append("%s: not in the published universe" % n); continue
        if listed.get(r["productId"]) != r["gallery"]: bad.append("%s: not listed in the page's gallery under %s" % (n, r["gallery"]))
        ev = p.get("priceEvidence") or {}
        if p.get("priceStatus") != "Verified" or p.get("currency") != "EUR" or p.get("priceSafeForMatching") is not True \
                or ev.get("evidenceScope") not in ("Product-Specific", None):
            bad.append("%s: Atlas has no verified euro price for this building" % n)
        if p.get("price") != r["atlasPrice"]: bad.append("%s: Atlas price is %s, the row says %s: recheck the maker's page" % (n, p.get("price"), r["atlasPrice"]))
        if r["productId"] in holds or ev.get("presentationHold"): bad.append("%s: the price is on a presentation hold" % n)
        if {"Yes": "inc", "No": "no"}.get(p.get("vatStatus"), "unk") != r["vat"][0]: bad.append("%s: VAT disagrees with Atlas (%s)" % (n, p.get("vatStatus")))
        if (p.get("priceType") == "Starting From") != r["from"]: bad.append("%s: 'From' disagrees with Atlas (%s)" % (n, p.get("priceType")))
        if not str(p.get("productUrl") or "").startswith("https://"): bad.append("%s: no source address in Atlas" % n)
        if r["kind"] not in KINDS: bad.append("%s: unknown kind" % n)
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["checked"]) or not r.get("read"): bad.append("%s: no dated reading of the source" % n)
        for k in ("vat", "delivery", "installation", "foundations", "electrics"):
            st, note = r[k]
            if st not in STATE: bad.append("%s: %s has an unknown state" % (n, k))
            elif st in ("unk", "part") and not note: bad.append("%s: %s must say what is not confirmed" % (n, k))
    return bad


def long_date(iso):
    d = dt.date.fromisoformat(iso)
    return "%d %s" % (d.day, d.strftime("%B %Y"))


def region(rows, uni, today):
    def td(key, label, body):
        return '<td role="cell" data-l="%s" class="lgc-%s">%s</td>' % (e(label), key, body)
    def note(t): return ' <span class="lgc-n">%s</span>' % e(t) if t else ""
    out = []
    for r in rows:
        p = uni[r["productId"]]; fresh = p.get("priceFreshUntil") or ""
        ok = not (fresh and today > fresh)
        fig = ("From " if r["from"] else "") + "€{:,.0f}".format(r["atlasPrice"])
        price = ('<b class="lgc-fig">%s</b>%s' % (e(fig), note(r["priceNote"]))) if ok else '<b class="lgc-fig is-off">%s</b>' % UNVERIFIED
        host = re.sub(r"^www\.", "", re.sub(r"^https://([^/]+).*$", r"\1", p["productUrl"]))
        cells = [td("size", "Size", "<b>%s</b>%s" % (e(r["size"]), note(r["sizeNote"]))),
                 td("insulation", "Insulation", "<b>%s</b>%s" % (e(r["insulation"]), note(r["insulationNote"]))),
                 td("price", "Advertised price", price)]
        for k, label in COLS[3:8]:
            st, t = r[k]
            cells.append(td(k, label, '<b class="lgc-s is-%s">%s</b>%s' % (st, STATE[st], note(t))))
        cells.append(td("source", "Source and date",
            '<a href="%s" target="_blank" rel="noopener noreferrer" data-outbound="garden_office_comparison">%s<span aria-hidden="true"> ↗</span><span class="lgc-sr"> (%s, opens in a new tab)</span></a>'
            ' <span class="lgc-n">Checked <time datetime="%s">%s</time></span>' % (e(p["productUrl"]), e(host), e(r["maker"]), r["checked"], long_date(r["checked"]))
            + '<span class="lgc-acts" hidden><button type="button" class="lgc-save" aria-label="Save %s %s to My Plot">Save to My Plot</button>'
              '<a class="lgc-more" href="#/rooms/g/%s/%s">Full details</a></span>' % (e(r["maker"]), e(r["model"]), e(r["gallery"]), e(r["productId"]))))
        out.append('<tr role="row" class="is-%s" data-id="%s" data-maker="%s" data-model="%s" data-price="%s"%s>\n'
                   '<th role="rowheader" scope="row"><span class="lgc-kind">%s</span> <span class="lgc-model">%s</span> <span class="lgc-maker">%s</span></th>\n%s\n</tr>'
                   % (r["kind"], e(r["productId"]), e(p["organisation"]), e(p["name"]), r["atlasPrice"] if ok else "", ' data-fresh="%s"' % fresh if fresh and ok else "",
                      e(r["kindLabel"]), e(r["model"]), e(r["maker"]), "\n".join(cells)))
    heads = "".join('<th role="columnheader" scope="col">%s</th>' % h for h in ["Model and maker"] + [c[1] for c in COLS])
    return "\n".join([BEGIN,
        '<section class="lgc" id="compare-garden-offices" aria-labelledby="lgc-h">',
        '<h2 id="lgc-h">Compare insulated garden office prices</h2>',
        '<p class="lgc-lead">%s rooms big enough for a home office, about 10 to 15&nbsp;m&sup2;, each from a different maker. The advertised prices do not buy the same thing, so check the type first.</p>' % NUM[len(rows)],
        '<dl class="lgc-key">',
        '<div><dt>Kit</dt><dd>Delivered in parts. You arrange the building work, base and electrics.</dd></div>',
        '<div><dt>Shell</dt><dd>Arrives or is put up as a building. Wiring, base or decoration can be left to you.</dd></div>',
        '<div><dt>Finished room</dt><dd>Put up, lined and wired. Check the base and the connection to your house.</dd></div>',
        '</dl>',
        '<table role="table" class="lgc-t" style="--lgc-n:%d">' % len(rows),
        '<caption>Advertised prices and what each maker says they cover. &ldquo;Not confirmed&rdquo; means the maker&rsquo;s page does not say: ask before you compare totals.</caption>',
        '<thead role="rowgroup"><tr role="row">%s</tr></thead>' % heads,
        '<tbody role="rowgroup">', "\n".join(out), '</tbody>', '</table>',
        '<p class="lgc-status" role="status" aria-live="polite"></p>',
        '<p class="lgc-foot">Examples, not a ranking. Prices are the makers&rsquo; own and can change. See the <a href="garden-room-prices-ireland.html">price ranges and quote checklist</a>, or <a href="#explore-makers">browse every garden room and maker</a>.</p>',
        '</section>',
        '<script src="assets/identity/pn-lg-compare.js?v=1" defer></script>', END]) + "\n"


def summary(rows, uni, today):
    """The compact summary on the garden offices guide. Everything a row says about its price is here, word for word."""
    out = []
    for r in rows:
        fresh = uni[r["productId"]].get("priceFreshUntil") or ""
        ok = not (fresh and today > fresh)
        fig = ("From " if r["from"] else "") + "€{:,.0f}".format(r["atlasPrice"])
        vat = {"inc": "VAT included", "no": "VAT extra", "part": "VAT partly included", "unk": "VAT not confirmed"}[r["vat"][0]]
        price = ('<b class="gos-fig">%s</b> <span class="gos-n">%s</span> <span class="gos-vat is-%s">%s</span>'
                 % (e(fig), e(r["priceNote"]), r["vat"][0], vat)) if ok else '<b class="gos-fig is-off">%s</b>' % UNVERIFIED
        groups = []
        for st in ("inc", "part", "no", "unk"):
            # an asterisk wherever "Included" comes with words of the maker's own
            names = [lab.lower() + ("*" if st == "inc" and r[k][1] else "") for k, lab in COLS[4:8] if r[k][0] == st]
            if names: groups.append('<span class="gos-g"><b class="is-%s">%s:</b> %s</span>' % (st, STATE[st], e(", ".join(names))))
        notes = [("Size", r["size"], r["sizeNote"]), ("Insulation", r["insulation"], r["insulationNote"])] + \
                [(lab, STATE[r[k][0]], r[k][1]) for k, lab in COLS[3:8]]
        dl = "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (e(a), e(b.rstrip(".") + "." + (" " + c if c else ""))) for a, b, c in notes)
        out.append('<tr role="row"%s>\n<th role="rowheader" scope="row"><span class="gos-model">%s</span> <span class="gos-maker">%s</span> <span class="gos-kind">%s · %s</span></th>\n'
                   '<td role="cell" class="gos-price">%s</td>\n<td role="cell" class="gos-cover">%s\n'
                   '<details><summary>Conditions<span class="gos-sr"> for %s, %s</span></summary><dl>%s</dl><p class="gos-n">Maker’s page checked <time datetime="%s">%s</time>.</p></details></td>\n</tr>'
                   % (' data-fresh="%s"' % fresh if fresh and ok else "", re.sub(r" × (\d+(?:\.\d+)?) m\b", r" ×&nbsp;\1&nbsp;m", e(r["model"])), e(r["maker"]), e(r["kindLabel"]), e(r["size"]),
                      price, " ".join(groups), e(r["maker"]), e(r["model"]), dl, r["checked"], long_date(r["checked"])))
    return "\n".join([SUM_BEGIN,
        '<section class="section gos" id="garden-office-prices" aria-labelledby="gos-h"><div class="wrap">',
        '<div class="eyebrow">Prices at a glance</div><h2 id="gos-h">What does a garden office cost?</h2>',
        '<p class="intro">%s insulated rooms of about 10 to 15&nbsp;m&sup2;, each from a different maker. The advertised prices do not buy the same thing: a kit, a shell and a finished room leave you different work to arrange.</p>' % NUM[len(rows)],
        '<table role="table">',
        '<caption>* Included, with conditions or details from the maker. &ldquo;Not confirmed&rdquo; means the maker&rsquo;s page does not say.</caption>',
        '<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Garden office</th><th role="columnheader" scope="col">Advertised price</th><th role="columnheader" scope="col">What it covers</th></tr></thead>',
        '<tbody role="rowgroup">', "\n".join(out), '</tbody>', '</table>',
        '<div class="actions"><a class="button gos-go" href="%s">See the full price comparison</a></div>' % FULL,
        '<p class="gos-foot">Examples, not a ranking. Prices are the makers&rsquo; own and can change. Makers&rsquo; pages checked %s.</p>' % " and ".join(long_date(d) for d in sorted({r["checked"] for r in rows})),
        '</div></section>',
        '<script src="assets/identity/pn-office-summary.js?v=1" defer></script>', SUM_END])


def put_summary(page, reg):
    assert page.count(SUM_BEGIN) == 1 and page.count(SUM_END) == 1, "the guide must carry one summary region"
    a, z = page.index(SUM_BEGIN), page.index(SUM_END) + len(SUM_END)
    return page[:a] + reg + page[z:]


def summary_problems(page, rows, uni, today):
    """(what stops a release, what only needs saying)."""
    bad, warn = [], []
    if page.count(SUM_BEGIN) != 1 or page.count(SUM_END) != 1: return ["the summary region is missing or repeated"], warn
    g = page[page.index(SUM_BEGIN):page.index(SUM_END) + len(SUM_END)]
    if g != summary(rows, uni, today):
        # the one tolerated difference: figures that were current when built and have since passed their last day
        built = [d for d in {"0000-00-00"} | {uni[r["productId"]].get("priceFreshUntil") or "" for r in rows} if d < today and g == summary(rows, uni, d)]
        (warn if built else bad).append("the summary shows a figure that has passed its last day: run this file" if built
                                        else "the summary is not the builder's own output")
    if re.search(r"<form\b|<input\b|<noscript|eircode|your-plot", g, re.I): bad.append("the summary asks for something")
    title = re.search(r"<title>(.*?)</title>", page).group(1)
    n = re.search(r"\b(\d+) Rooms Compared", title)
    if not n or int(n.group(1)) != len(rows): bad.append("the title's number of rooms is not the number compared")
    main_at = page.index("<main")
    if not main_at < page.index('<section class="hero"') < page.index(SUM_BEGIN) < page.index('id="possibilities"'):
        bad.append("the summary must follow the hero")
    if FULL not in page[main_at:page.index(SUM_BEGIN)]: bad.append("the hero has no link to the full comparison")
    if PAGE.read_text(encoding="utf-8").count('id="compare-garden-offices"') != 1: bad.append("the full comparison's address has gone")
    return bad, warn


def put(page, reg):
    # 31 Dec 2026: the founder wants the gallery directly under the hero;
    # retain the full comparison after the gallery and guide, inside <main>.
    assert page.count(MAIN) == 1 and page.count('</main>') == 1
    if BEGIN in page or END in page:
        assert page.count(BEGIN) == 1 and page.count(END) == 1
        a, z = page.index(BEGIN), page.index(END) + len(END)
        assert a < z
        if page[z:z + 1] == "\n": z += 1
        page = page[:a] + page[z:]
    end = page.index('</main>', page.index(MAIN))
    return page[:end] + reg + page[end:]


def main():
    page, rows, uni, holds, listed = load()
    if "--faults" in sys.argv:
        def f(fn):
            r, u = copy.deepcopy(rows), copy.deepcopy(uni); h = set(holds); fn(r, u, h); return problems(r, u, h, listed)
        pid = rows[0]["productId"]
        cases = [("price differs from Atlas", lambda r, u, h: r[0].update(atlasPrice=1)),
                 ("Atlas price no longer verified", lambda r, u, h: u[pid].update(priceStatus="Partially Verified")),
                 ("a held price", lambda r, u, h: h.add(pid)),
                 ("VAT claimed but unknown in Atlas", lambda r, u, h: u[pid].update(vatStatus="Unknown")),
                 ("two rows from one maker", lambda r, u, h: r[1].update(gallery=r[0]["gallery"])),
                 ("too few rows", lambda r, u, h: r.__delitem__(slice(2, None))),
                 ("unexplained gap", lambda r, u, h: r[0].update(electrics=["unk", ""])),
                 ("'From' dropped", lambda r, u, h: r[0].update({"from": False})),
                 ("building withdrawn", lambda r, u, h: u.pop(pid)),
                 ("no dated reading", lambda r, u, h: r[0].update(read=""))]
        gone = [n for n, fn in cases if not f(fn)]
        # the summary on the garden offices guide (2 Jan 2027)
        t, sp = as_of(), OFFICES.read_text(encoding="utf-8")
        last = max(u.get("priceFreshUntil") or "" for u in (uni[r["productId"]] for r in rows))
        q = rows[0]["delivery"][1]
        scases = [("summary: a figure edited by hand", sp.replace("€9,133", "€8,133")),
                  ("summary: a price qualification dropped", sp.replace(e(q), "")),
                  ("summary: 'VAT not confirmed' softened", sp.replace("VAT not confirmed", "VAT included")),
                  ("summary: its comparison link removed", sp.replace(FULL, "#possibilities")),
                  ("summary: hero link removed", sp.replace(FULL, "#possibilities", 1)),
                  ("summary: title counts the wrong number", re.sub(r"\d+ Rooms Compared", "9 Rooms Compared", sp)),
                  ("summary: region removed", sp.replace(SUM_BEGIN, ""))]
        cases += [(n, None) for n, _ in scases]
        missed = [n for n, pg in scases if pg == sp or not summary_problems(pg, rows, uni, t)[0]]
        b, w = summary_problems(put_summary(sp, summary(rows, uni, last)), rows, uni, "2099-01-01")
        if b or not w: missed.append("summary: a passed price is not reported")
        sl = summary(rows, uni, "2099-01-01")
        if "€9,133" in sl or sl.count(UNVERIFIED) != len(rows): missed.append("summary: a passed price is still written")
        late = region(rows, uni, "2099-01-01")
        if "€9,133" in late or late.count(UNVERIFIED) != len(rows): missed.append("a passed price is still shown")
        missed += gone; total = len(cases) + 3
        print("LG OFFICE COMPARE FAULTS · %s — %d/%d caught" % ("FAILED: " + ", ".join(missed) if missed else "OK", total - len(missed), total))
        return 1 if missed else 0
    bad = problems(rows, uni, holds, listed)
    if bad:
        print("LG OFFICE COMPARE · REFUSED"); [print("  " + b) for b in bad]; return 1
    new = put(page, region(rows, uni, as_of()))
    guide = OFFICES.read_text(encoding="utf-8")
    if "--check" in sys.argv:
        if new != page: print("LG OFFICE COMPARE · STALE: run python3 atlas-tools/build-lg-office-compare.py"); return 1
        sb, sw = summary_problems(guide, rows, uni, as_of())
        for w in sw: print("::warning title=Garden office price summary::garden-offices-ireland.html: " + w)
        if sb: print("GARDEN OFFICE SUMMARY · REFUSED"); [print("  " + b) for b in sb]; return 1
        print("LG OFFICE COMPARE · OK — %d buildings from %d makers agree with Atlas, on both pages" % (len(rows), len(rows))); return 0
    if new != page: PAGE.write_text(new, encoding="utf-8")
    if "--living-garden" not in sys.argv:
        g2 = put_summary(guide, summary(rows, uni, as_of()))
        if g2 != guide: OFFICES.write_text(g2, encoding="utf-8")
    print("LG OFFICE COMPARE · written — %d buildings" % len(rows)); return 0


if __name__ == "__main__":
    sys.exit(main())
