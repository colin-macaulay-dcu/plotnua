#!/usr/bin/env python3
"""PLOTART CONTENT-ONLY BOUNDARY (founder approval in principle, 29 Oct 2026)

    python3 atlas-tools/release/plotart-content-boundary.py BASE REL [--instant]

Decides whether the commits BASE..REL are a CONTENT-ONLY gallery release: the only kind the founder's
admin "Publish" button (or, with --instant, the automatic availability/removal path) may push. Prints
"CONTENT BOUNDARY · OK" and exits 0 only when EVERY changed path is one of:

  plotart/artists/<slug>/index.html | <artwork>.html | img/<name>-<size>.webp   (added, changed or removed)
  plotart/gallery/index.html            only inside the generated collection region
                                        (<!-- pa-vg-collection:begin --> ... <!-- pa-vg-collection:end -->)
                                        and the Featured Artists region (17 Nov 2026, moved from the homepage;
                                        <!-- pa-featured-artists:begin --> ... end), the latter exactly as its selection
                                        renders from the published galleries (plotart_featured).
  plotart/<buyer guide or artworks/index.html>   only inside its generated collection region, and exactly the
                                        region the approved public exports produce (plotart_search_content). Since
                                        Sprint 1 (26 Nov 2026) the same holds for the homepage's availability line
                                        (plotart/index.html) and the living-room guide's price-band recommendations;
                                        everything else on those pages is refused as before.
  plotart/<opportunity page>            only inside its generated opportunity region, and exactly the region the
                                        published packages produce (plotart_opportunities: living-gallery.html,
                                        art-for-hire/index.html, mobile-gallery/index.html, opportunities/index.html)
  image-provenance-records.json         only ARTIST_SUPPLIED_ARTWORK records; every other record and
                                        every other top-level field byte-for-byte unchanged

--instant additionally refuses any new or changed image and any change to an artwork's title, medium,
size, description or price: an instant release may only change availability, remove or reorder. It is checked twice:
on the artist's gallery.json (every field of every work except availability, no new work, the artist block only in its
instant switches or a location withdrawal) and on every changed page (no detail or price that is not already live for
that artist; a work made available again shows its unchanged live price).

Anything else (code, styles, templates, other pages, the Worker, privacy wording, launch switches,
the manifest) is a CODE release: it needs the founder's full seven-step approval and is refused here.

Art for Hire (Stage 3B-6). The gallery release above can NEVER touch plotart/art-for-hire/ (refused by name). The hire
page has its own, narrower boundary:

    python3 atlas-tools/release/plotart-content-boundary.py BASE REL --hire [--removals-only]

  --hire           every changed path must be plotart/art-for-hire/index.html, modified (never added or removed), and
                   only inside its generated catalogue region (<!-- pa-hire-catalogue:begin --> ... :end -->). Nothing
                   else at all: no gallery, artist page, record, style, script or switch. Adding the page, its assets
                   or the navigation tab is a CODE release.
  --removals-only  (automatic runs, founder decision D2: withdrawals publish without approval, additions never do) the
                   new region may only drop works: every card left must be byte-identical to a card already there.
Exit codes: 0 content-only; 1 refused; 2 usage or git error.
"""
import json, re, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import plotart_seo as SEO
import plotart_search_content as C
import plotart_opportunities as OPP
import plotart_featured as FEAT
import plotart_gallery_pages as PAGES
import importlib.util as _ilu
ROOT = Path(__file__).resolve().parents[2]


def _mod(name, file):
    spec = _ilu.spec_from_file_location(name, str(ROOT / "atlas-tools" / file))
    m = _ilu.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


SWITCHES = "atlas-tools/release/plotart-launch-switches.json"
MANIFEST = "atlas-tools/release/plotart-launch-manifest.json"
STATE_KEYS = {"spaces_gallery_state", "being_gallery_state"}   # Everyday is always open: its switch never changes in a content publication
# the gallery pages whose two generated regions a content publication may change (Everyday from 15 Dec 2026)
OPEN_GALLERY_PAGES = ("plotart/spaces/index.html", "plotart/being/index.html", "plotart/everyday/index.html")


def on_disk(rel):
    """The builders read the working tree: these checks need it to be exactly REL (the publisher runs this from HEAD)."""
    head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    full = subprocess.run(["git", "rev-parse", rel], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    clean = not subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    return head == full and clean


def builders_agree():
    """Every builder that depends on the gallery states reproduces the release exactly (nothing left to write)."""
    bad = []
    for cmd in (["build-plotart-galleries.py", str(ROOT), "--check"], ["plotart-standard-chrome.py", str(ROOT), "--check"],
                ["build-plotart-artworks.py", "--check"]):
        r = subprocess.run([sys.executable, str(ROOT / "atlas-tools" / cmd[0]), *cmd[1:]], cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0:
            bad.append("%s: %s" % (cmd[0], (r.stdout + r.stderr).strip()[-200:]))
    return bad

ART = re.compile(r"^plotart/artists/([a-z0-9]+(?:-[a-z0-9]+){0,6})/(?:[a-z0-9]+(?:-[a-z0-9]+){0,6}\.html|gallery\.json|img/[a-z0-9-]+-\d{2,5}\.webp)$")
# the generated collection region (Direction C2, 5 Nov 2026): the open galleries and the twenty-five positions
GRID = re.compile(rb'<!-- pa-vg-collection:begin -->.*?<!-- pa-vg-collection:end -->', re.S)
HIRE_PAGE = "plotart/art-for-hire/index.html"
HIRE = re.compile(rb'<!-- pa-hire-catalogue:begin -->.*?<!-- pa-hire-catalogue:end -->', re.S)
HIRE_CARD = re.compile(rb'<li class="pa-hire-card" data-hire-work="[^"]+".*?</li>', re.S)
DETAILS = re.compile(r'class="pa-ag-title">([^<]*)<|class="pa-ag-sub">([^<]*)<|<h1(?: [^>]*)?>(.*?)</h1>|class="pa-aw-dl">(.*?)</dl>|class="pa-aw-desc">([^<]*)<|<img [^>]*src="(img/[^"]+)"', re.S)
PRICES = re.compile(r'class="pa-(?:ag-status|aw-price[^"]*)">(€[^<]*)<')


def instant_ok(a, b, published=frozenset(), prices=frozenset()):
    """Only availability, removal or order may differ: every detail in the new page already existed, and
    no price changed from one amount to another (a price change is a light-review change).

    published: every detail already published on ANY of this artist's live pages. Reordering, or a work becoming
    reserved or sold, changes which works appear in an artwork page's "More by" row; a tile that moves in from another
    live page is not new content (Naomi Taitz Duffy v7 and Clare O'Connor v5-v15, 30 Nov 2026).
    prices: the live price of every work whose price is unchanged in the release package. A work that becomes
    available again shows its existing, already-approved price, which the reserved or sold page did not display."""
    a, b = (a or b"").decode(), (b or b"").decode()
    old, new = [m.group(0) for m in DETAILS.finditer(a)], [m.group(0) for m in DETAILS.finditer(b)]
    if any(new.count(x) > old.count(x) and x not in published for x in set(new)):
        return False
    return set(PRICES.findall(b)) <= set(PRICES.findall(a)) | set(prices)


INSTANT_CHECK = 2   # the pipeline sends refused automatic updates once more only from this version (30 Nov 2026)


# The artist fields an instant update may carry (Studio lib.applyInstant): the artist's own switches, and a WITHDRAWAL of
# location consent. Anything else in the artist block, any field of any artwork other than its availability, or any new
# artwork needs the founder's review.
INSTANT_ARTIST = ("open_for_commissions", "open_to")
WITHDRAW_ONLY = ("county", "county_public", "location")


_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$")


def first_approved_backfill(pa, pb):
    """True only when the update ADDS first_approved_at to a live publication record that has none (6 Dec 2026).

    Galleries last published before 17 Nov 2026 (A12) have no first_approved_at; the Studio adds it on their next
    publish, so every automatic update for them was refused (the founder-recorded "Open to" withdrawal, 6 Dec 2026).
    The added value must be a UTC timestamp no later than the live record's approval time (it is the date of the
    gallery's first approval, which can only precede the latest one). Changing or removing an existing value, or any
    other publication field, is still refused."""
    if "first_approved_at" in pa or "first_approved_at" not in pb:
        return False
    v, live = pb.get("first_approved_at"), pa.get("approved_at")
    return isinstance(v, str) and bool(_UTC.match(v)) and isinstance(live, str) and bool(_UTC.match(live)) and v[:19] <= live[:19]


def instant_package_problems(path, a, b):
    """The data-level instant check on an artist's gallery.json (the authoritative content of the pages)."""
    out = []
    if {k: v for k, v in a.items() if k not in ("artist", "works", "publication", "provenance_sources")} != \
            {k: v for k, v in b.items() if k not in ("artist", "works", "publication", "provenance_sources")}:
        out.append(path + ": package fields other than the artist, works and publication changed")
    pa, pb = a.get("publication", {}), b.get("publication", {})
    keep = ("approved_at", "version") + (("first_approved_at",) if first_approved_backfill(pa, pb) else ())
    if {k: v for k, v in pa.items() if k not in keep} != {k: v for k, v in pb.items() if k not in keep}:
        out.append(path + ": publication record changed beyond its version and time")
    if any(x not in a.get("provenance_sources", []) for x in b.get("provenance_sources", [])):
        out.append(path + ": new image provenance (a new or replaced photograph needs review)")
    aa, ab = a.get("artist", {}), b.get("artist", {})
    for k in set(aa) | set(ab):
        if aa.get(k) == ab.get(k) or k in INSTANT_ARTIST:
            continue
        if k in WITHDRAW_ONLY and not ab.get(k):
            continue
        out.append("%s: profile field %s changed (needs review)" % (path, k))
    old = {w.get("id"): w for w in a.get("works", [])}
    for w in b.get("works", []):
        o = old.get(w.get("id"))
        if o is None:
            out.append("%s: new artwork %s (needs review)" % (path, w.get("slug") or w.get("id")))
            continue
        diff = sorted(k for k in set(o) | set(w) if k != "availability" and o.get(k) != w.get(k))
        if diff:
            out.append("%s: %s: %s changed (needs review)" % (path, w.get("slug") or w.get("id"), ", ".join(diff)))
    return out


def live_prices(base, rel, folder):
    """The euro text of each live work's price that the release leaves unchanged (shown again when it becomes available)."""
    try:
        a, b = json.loads(show(base, folder + "/gallery.json")), json.loads(show(rel, folder + "/gallery.json"))
    except (ValueError, TypeError, SystemExit):
        return frozenset()
    new = {w.get("id"): w.get("price_eur") for w in b.get("works", [])}
    return frozenset(PAGES.euro(w["price_eur"]) for w in a.get("works", [])
                     if w.get("price_eur") and new.get(w.get("id")) == w["price_eur"])


def artist_published(base, folder):
    """Every detail and price already live on one artist's pages, and the euro text of each work's live price."""
    names = [n for n in git("ls-tree", "-r", "--name-only", base, folder).splitlines() if n.endswith(".html")]
    details = set()
    for n in names:
        details |= {m.group(0) for m in DETAILS.finditer(show(base, n).decode())}
    return details


def git(*a, binary=False):
    r = subprocess.run(("git",) + a, capture_output=True)
    if r.returncode:
        raise SystemExit("REFUSED: git %s failed: %s" % (" ".join(a), r.stderr.decode(errors="replace").strip()))
    return r.stdout if binary else r.stdout.decode()


def show(rev, path):
    r = subprocess.run(("git", "show", "%s:%s" % (rev, path)), capture_output=True)
    return r.stdout if r.returncode == 0 else None


def hire_main(base, rel, removals_only):
    """The Art for Hire catalogue region, and nothing else."""
    git("merge-base", "--is-ancestor", base, rel)
    refused, instant_ctx = [], {}
    rows = [l.split("\t") for l in git("diff", "--no-renames", "--name-status", base, rel).splitlines() if l]
    if not rows:
        refused.append("nothing changed")
    for row in rows:
        st, path = row[0], row[-1]
        if path != HIRE_PAGE or st != "M":
            refused.append("%s (%s): outside the Art for Hire boundary (only the hire page's catalogue region may change)" % (path, st))
            continue
        a, b = show(base, path), show(rel, path)
        if len(HIRE.findall(a)) != 1 or len(HIRE.findall(b)) != 1:
            refused.append("%s: the catalogue region markers are missing or repeated" % path)
            continue
        if HIRE.sub(b"<region/>", a) != HIRE.sub(b"<region/>", b):
            refused.append("%s: changed outside the catalogue region" % path)
        if removals_only:
            old, new = HIRE_CARD.findall(HIRE.search(a).group(0)), HIRE_CARD.findall(HIRE.search(b).group(0))
            if any(c not in old for c in new):
                refused.append("%s: a work was added or changed; only withdrawals publish automatically (additions need the founder)" % path)
    if refused:
        print("HIRE BOUNDARY · REFUSED (%d)" % len(refused))
        for x in refused:
            print("  " + x)
        return 1
    print("HIRE BOUNDARY · OK — the Art for Hire catalogue region only%s" % (" (withdrawals only)" if removals_only else ""))
    return 0


def main(base, rel, instant):
    git("merge-base", "--is-ancestor", base, rel)
    refused, instant_ctx = [], {}
    rows = [l.split("\t") for l in git("diff", "--no-renames", "--name-status", base, rel).splitlines() if l]
    if not rows:
        refused.append("nothing changed")
    changed = {row[-1] for row in rows}
    # Gallery status (founder decision 29 Nov 2026): Spaces / Being opened or returned to preparation in PlotArt Studio. The
    # ONLY switch values that may change are spaces_gallery_state and being_gallery_state (open / in_preparation); every page
    # that changes must then be exactly what its builder produces from the new states (gallery pages and homepage panels,
    # the standard header and footer, the buyer-guide notes), and the manifest may re-pin only the pages that changed.
    status, built, CHROME = SWITCHES in changed, set(), None
    if status:
        try:
            a, b = json.loads(show(base, SWITCHES)), json.loads(show(rel, SWITCHES))
            diff = {k for k in set(a) | set(b) if a.get(k) != b.get(k)}
            if not diff or diff - STATE_KEYS or any(b.get(k) not in ("open", "in_preparation") for k in diff):
                refused.append("%s: only spaces_gallery_state / being_gallery_state may change here (open or in_preparation)" % SWITCHES)
                status = False
            elif not on_disk(rel):
                refused.append("a gallery status change is checked on its own release checkout (HEAD must be %s, clean)" % rel[:12])
                status = False
            else:
                refused.extend("gallery status: " + x for x in builders_agree())
                CHROME = _mod("plotart_standard_chrome", "plotart-standard-chrome.py")
                GX = _mod("build_plotart_galleries", "build-plotart-galleries.py")
                built = {"plotart/" + k for k in GX.plan(str(ROOT))}
        except (ValueError, TypeError, KeyError) as e:
            refused.append("gallery status: " + str(e))
            status = False
        if status and MANIFEST in changed:
            ma, mb = json.loads(show(base, MANIFEST)), json.loads(show(rel, MANIFEST))
            pinned = ("files", "outside_grid", "outside_search_content", "outside_opportunity_lists", "outside_hire_catalogue", "note")
            if {k: v for k, v in ma.items() if k not in pinned} != {k: v for k, v in mb.items() if k not in pinned}:
                refused.append(MANIFEST + ": a section other than the page pins changed")
            for sec in pinned[:-1]:
                for k in set(ma.get(sec, {})) | set(mb.get(sec, {})):
                    if ma.get(sec, {}).get(k) != mb.get(sec, {}).get(k) and "plotart/" + k not in changed:
                        refused.append("%s: re-pins %s/%s, which this release does not change" % (MANIFEST, sec, k))
            if (set(mb.get("outside_grid", {})) ^ set(ma.get("outside_grid", {}))) - {"spaces/index.html", "being/index.html"}:
                refused.append(MANIFEST + ": outside_grid may only gain or lose an open Spaces or Being page")
    elif MANIFEST in changed:
        refused.append("%s: the manifest changes only with a gallery status change" % MANIFEST)
    for row in rows:
        st, path = row[0], row[-1]
        if status and path in (SWITCHES, MANIFEST):
            continue
        if status and st == "M" and path.startswith("plotart/") and path.endswith(".html") and not ART.match(path):
            # a page rebuilt by its own builder (checked above), or a page whose ONLY change is the standard header/footer
            try:
                a_doc, b_doc = show(base, path).decode(), show(rel, path).decode()
                if path in built or path in {"plotart/" + p for p in SEO.GENERATED_PATHS} or b_doc == CHROME.standard(path.removeprefix("plotart/"), a_doc):
                    if path in OPEN_GALLERY_PAGES and FEAT.REGION.search(b_doc):
                        names = git("ls-tree", "-r", "--name-only", rel, "plotart/artists").splitlines()
                        packages = [json.loads(show(rel, n)) for n in names if re.fullmatch(r"plotart/artists/[a-z0-9-]+/gallery.json", n)]
                        if not FEAT.consistent(b_doc, packages):
                            refused.append(path + ": the opened gallery differs from what its arrangement renders from the published galleries")
                    continue
                refused.append("%s: changes more than the gallery status requires" % path)
            except (ValueError, TypeError) as e:
                refused.append(path + ": " + str(e))
            continue
        if path in {"plotart/" + p for p in OPP.PAGES} and st == "M":
            # the artist opportunity lists (16 Nov 2026): the page may change ONLY inside its opportunity region, and only to
            # exactly what the published packages produce. This is the one part of the Art for Hire page a gallery
            # release may touch; its works catalogue and everything else stay out of reach.
            try:
                a, b = show(base, path).decode(), show(rel, path).decode()
                names = git("ls-tree", "-r", "--name-only", rel, "plotart/artists").splitlines()
                packages = [json.loads(show(rel, n)) for n in names if re.fullmatch(r"plotart/artists/[a-z0-9-]+/gallery.json", n)]
                # with the representative artworks the same commit's gallery page publishes (curated once, 26 Nov 2026)
                ch = FEAT.choices_in(show(rel, "plotart/" + FEAT.PAGE).decode())
                if b != OPP.update(a, path.removeprefix("plotart/"), packages, ch):
                    refused.append(path + ": differs from the exact opportunity lists the published galleries produce")
            except (ValueError, TypeError) as e:
                refused.append(path + ": " + str(e))
            continue
        if path.startswith("plotart/art-for-hire/"):          # Art for Hire: never through the gallery release (3B-6)
            refused.append("%s (%s): the Art for Hire page is never published by a gallery release (use --hire)" % (path, st))
            continue
        m = ART.match(path)
        if m:
            if instant and path.endswith(".webp") and st != "D":
                refused.append("%s: a new or changed image is not an instant change (needs review)" % path)
            if instant and path.endswith("/gallery.json") and st == "M":
                refused.extend(instant_package_problems(path, json.loads(show(base, path)), json.loads(show(rel, path))))
            if instant and path.endswith(".html") and st == "M":
                folder = path.rsplit("/", 1)[0]
                if folder not in instant_ctx:
                    instant_ctx[folder] = (artist_published(base, folder), live_prices(base, rel, folder))
                if not instant_ok(show(base, path), show(rel, path), *instant_ctx[folder]):
                    refused.append("%s: artwork details changed; only availability, removal or order are instant" % path)
            if instant and path.endswith(".html") and st == "A":
                refused.append("%s: a new page is not an instant change (needs review)" % path)
            continue
        if path == "plotart/gallery/index.html" and st == "M":
            # Outside its two generated regions the Artists' Gallery page never changes: the complete collection
            # (pa-vg-collection) and, above it, Featured Artists (17 Nov 2026; moved from the homepage). The featured
            # region must be exactly what the selection it declares renders from the published galleries, so nothing
            # unpublished can appear and a featured change can never alter the collection (checked by L11/L20 as well).
            try:
                a, b = show(base, path).decode(), show(rel, path).decode()
                if GRID.sub(b"<grid/>", FEAT.outside(a).encode()) != GRID.sub(b"<grid/>", FEAT.outside(b).encode()):
                    refused.append("%s: changed outside the collection and Featured Artists regions" % path)
                else:
                    names = git("ls-tree", "-r", "--name-only", rel, "plotart/artists").splitlines()
                    packages = [json.loads(show(rel, n)) for n in names if re.fullmatch(r"plotart/artists/[a-z0-9-]+/gallery.json", n)]
                    # one curated gallery (26 Nov 2026): both regions must be exactly what the page's own arrangement renders
                    # from the published galleries (each artist once; nothing unpublished; no prices)
                    if not FEAT.consistent(b, packages):
                        refused.append(path + ": the gallery differs from what its arrangement renders from the published galleries")
            except (ValueError, TypeError) as e:
                refused.append(path + ": " + str(e))
            continue
        if path in OPEN_GALLERY_PAGES and st == "M":
            # An open Spaces, Being or Everyday page (Phase E, founder decision 29 Nov 2026; Everyday, always open, 15 Dec 2026):
            # exactly like the Contemporary page, only its
            # two generated regions may change, and only to exactly what its arrangement renders from the published galleries.
            # A holding page (no regions) can never change here: opening a gallery is a code release.
            try:
                a, b = show(base, path).decode(), show(rel, path).decode()
                if GRID.sub(b"<grid/>", FEAT.outside(a).encode()) != GRID.sub(b"<grid/>", FEAT.outside(b).encode()):
                    refused.append("%s: changed outside its opening row and gallery regions" % path)
                else:
                    names = git("ls-tree", "-r", "--name-only", rel, "plotart/artists").splitlines()
                    packages = [json.loads(show(rel, n)) for n in names if re.fullmatch(r"plotart/artists/[a-z0-9-]+/gallery.json", n)]
                    if not FEAT.consistent(b, packages):
                        refused.append(path + ": the gallery differs from what its arrangement renders from the published galleries")
            except (ValueError, TypeError) as e:
                refused.append(path + ": " + str(e))
            continue
        if path in {"plotart/" + p for p in SEO.GENERATED_PATHS} and st == "M":
            try:
                a, b = show(base, path).decode(), show(rel, path).decode()
                names = git("ls-tree", "-r", "--name-only", rel, "plotart/artists").splitlines()
                packages = [json.loads(show(rel, n)) for n in names if re.fullmatch(r"plotart/artists/[a-z0-9-]+/gallery.json", n)]
                ra, rb = C.HOME_GX.search(a), C.HOME_GX.search(b)
                if path == "plotart/index.html" and ra and rb and ra.group(0) != rb.group(0):
                    # the homepage gallery panels (29 Nov 2026) follow each gallery's published opening: the new panels must
                    # be exactly what build-plotart-galleries.py renders from the release's own gallery pages
                    gx = _mod("build_plotart_galleries", "build-plotart-galleries.py")
                    if not on_disk(rel) or C.HOME_GX.search(gx.plan(str(ROOT))["index.html"]).group(0) != rb.group(0):
                        refused.append(path + ": the gallery panels differ from what the published gallery openings render")
                    a = C.HOME_GX.sub(lambda m: rb.group(0), a, count=1)
                if b != C.update(a, path.removeprefix("plotart/"), packages):
                    refused.append(path + ": differs from the exact public collection update")
            except (ValueError, TypeError) as e:
                refused.append(path + ": " + str(e))
            continue
        if path == "sitemap.xml" and st == "M":
            a, b = show(base, path).decode(), show(rel, path).decode()
            try:
                launch = json.loads(show(rel, "atlas-tools/release/plotart-launch-switches.json"))
                names = git("ls-tree", "-r", "--name-only", rel, "plotart/artists").splitlines()
                packages = [json.loads(show(rel, n)) for n in names if re.fullmatch(r"plotart/artists/[a-z0-9-]+/gallery.json", n)]
                if b != SEO.update_sitemap(a, packages, launch):
                    refused.append("sitemap.xml: differs from the exact generated PlotArt region")
            except (ValueError, TypeError) as e:
                refused.append("sitemap.xml: " + str(e))
            continue
        if path == "image-provenance-records.json" and st == "M":
            a, b = json.loads(show(base, path)), json.loads(show(rel, path))
            if {k: v for k, v in a.items() if k != "records"} != {k: v for k, v in b.items() if k != "records"}:
                refused.append("%s: a field other than records changed" % path)
            keep = lambda d: sorted((json.dumps(r, sort_keys=True) for r in d.get("records", []) if r.get("class") != "ARTIST_SUPPLIED_ARTWORK"))
            if keep(a) != keep(b):
                refused.append("%s: a record other than ARTIST_SUPPLIED_ARTWORK changed" % path)
            continue
        refused.append("%s (%s): outside the content-only boundary" % (path, st))
    if refused:
        print("CONTENT BOUNDARY · REFUSED (%d) — this is not a content-only release" % len(refused))
        for x in refused:
            print("  " + x)
        return 1
    print("CONTENT BOUNDARY · OK — %d path(s), content only%s" % (len(rows), " (instant)" if instant else ""))
    return 0


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    if "--hire" in sys.argv:
        sys.exit(hire_main(args[0], args[1], "--removals-only" in sys.argv))
    sys.exit(main(args[0], args[1], "--instant" in sys.argv))
