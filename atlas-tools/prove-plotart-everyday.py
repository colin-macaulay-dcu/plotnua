#!/usr/bin/env python3
"""PROOF · Everyday, the fourth permanent gallery, on the public site (founder brief 15 Dec 2026).

Runs the real content publisher (plotart-gallery-publish.py: regrid_open_galleries, gallery_state_sync, home_from_opening)
against simulated PlotArt Studio answers, inside a TEMPORARY git worktree of HEAD, so the repository itself is never touched.
Existing published artists stand in as Everyday members for the populated states: nothing here is a curatorial placement,
and nothing is committed outside the temporary worktree, which is removed at the end.

Proves, each followed by the launch guard and (for publications) the content boundary:
  zero artists   the page is open, shows the growing-gallery note and the route for artists, never "In preparation";
  one artist     the note disappears; the member's card appears; the homepage entrance stays a text panel;
  several        the founder's opening row and order are followed; an excluded work is never shown; the county filter lists
                 the shown artists' counties; the homepage entrance shows the first opening work (2 x 2 panel layout);
  empty again    the note comes back;
  safety         an older Studio that does not know Everyday leaves the page unchanged; the Studio's status never switches
                 Everyday to "in preparation"; Contemporary, Spaces and Being pages are unchanged throughout.
    python3 atlas-tools/prove-plotart-everyday.py [--keep DIR]   (--keep: leave the worktree at DIR, populated, for screenshots)
"""
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = sys.argv[sys.argv.index("--keep") + 1] if "--keep" in sys.argv else None
WT = KEEP or tempfile.mkdtemp(prefix="plotart-everyday-")
if KEEP:
    subprocess.run(["git", "-C", REPO, "worktree", "remove", "--force", KEEP], capture_output=True)
    shutil.rmtree(KEEP, ignore_errors=True)
else:
    os.rmdir(WT)                                     # git worktree add creates it
subprocess.run(["git", "-C", REPO, "worktree", "add", "-q", "--detach", WT, "HEAD"], check=True)
git = lambda *a: subprocess.run(["git", "-C", WT, *a], check=True, capture_output=True, text=True).stdout.strip()
git("-c", "user.name=proof", "-c", "user.email=proof@example.invalid", "commit", "-q", "--allow-empty", "-m", "proof base")

sys.path.insert(0, os.path.join(WT, "atlas-tools"))
sys.argv = ["x", "--studio", "http://127.0.0.1:9", "--token", "t", "--simulate"]
spec = importlib.util.spec_from_file_location("pub", os.path.join(WT, "atlas-tools", "plotart-gallery-publish.py"))
pub = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pub)
import plotart_featured as F  # noqa: E402

P = lambda rel: os.path.join(WT, "plotart", rel)
read = lambda rel: open(P(rel), encoding="utf-8").read()
EV, HOME = "everyday/index.html", "index.html"
OTHERS = {r: read(r) for r in ("gallery/index.html", "spaces/index.html", "being/index.html")}
EXISTING = {g: F.arrangement_in(read(r)) for g, r in (("contemporary", "gallery/index.html"), ("spaces", "spaces/index.html"), ("being", "being/index.html"))}
res = []
check = lambda n, ok, d="": res.append((n, bool(ok), d))


def guard():
    r = subprocess.run([sys.executable, os.path.join(WT, "atlas-tools", "prove-plotart-launch.py"), WT, "--switches",
                        os.path.join(WT, "atlas-tools/release/plotart-launch-switches.json"), "--manifest",
                        os.path.join(WT, "atlas-tools/release/plotart-launch-manifest.json")], capture_output=True, text=True)
    return "PLOTART LAUNCH · OK" in r.stdout, (r.stdout + r.stderr)[-600:]


def boundary():
    """Commit what changed and ask the content boundary whether it is a content-only publication."""
    base = git("rev-parse", "HEAD")
    if not git("status", "--porcelain"):
        return True, "nothing changed"
    git("add", "-A", "plotart")
    git("-c", "user.name=proof", "-c", "user.email=proof@example.invalid", "commit", "-q", "-m", "proof publication")
    r = subprocess.run([sys.executable, os.path.join(WT, "atlas-tools/release/plotart-content-boundary.py"), base, git("rev-parse", "HEAD")],
                       cwd=WT, capture_output=True, text=True)
    return r.returncode == 0, (r.stdout + r.stderr)[-600:]


pkgs = pub.published()
pub_slugs = sorted(p["artist"]["slug"] for p in pkgs if p.get("publication", {}).get("state") == "approved")
by = {p["artist"]["slug"]: p for p in pkgs}
with_county = [s for s in pub_slugs if (by[s]["artist"].get("county") or "").strip() and len(by[s]["works"]) >= 2]
A, B, C = with_county[0], with_county[1], next(s for s in pub_slugs if s not in with_county[:2])
work = lambda s, i=0: by[s]["works"][i]["id"]


def studio(ev_members=None, opening=(), rest=(), status="open", know_everyday=True):
    """Simulated answers of PlotArt Studio's two pipeline routes (only Everyday differs between scenarios)."""
    def galleries(kind):
        out = []
        for g in ("contemporary", "spaces", "being"):
            # the three existing galleries exactly as their published pages record them (arrangement and verified members)
            a = EXISTING[g]
            if kind == "curation":
                # Spaces and Being are reported as not open for this proof's runs, so the publisher leaves their pages untouched
                # (their own regrid is proven by prove-plotart-gallery-sync.py); Contemporary is not re-rendered by this step
                out.append({"gallery": g, "status": "open" if g == "contemporary" else "simulated-not-in-run", "opening": [{"position": i + 1, "artist": o["artist"], "work": o["work"]} for i, o in enumerate(a["opening"])],
                            "rest": [{"artist": r["artist"], "work": r["work"]} for r in a["rest"]], "held": a["held"]})
            else:
                out.append({"gallery": g, "artists": a["members"] or []})
        if know_everyday:
            out.append({"gallery": "everyday", "status": status, "opening": [dict(o, position=i + 1) for i, o in enumerate(opening)], "rest": list(rest), "held": []}
                       if kind == "curation" else {"gallery": "everyday", "artists": list(ev_members or [])})
        return out

    def _get(path):
        if path == "/api/pipeline/gallery-curation":
            return {"installed": True, "galleries": galleries("curation")}
        if path == "/api/pipeline/galleries":
            return {"installed": True, "galleries": galleries("members")}
        return None
    return _get


def publish(get):
    pub._get = get
    changed = pub.regrid_open_galleries()      # the same steps, in the same order, as curation_sync() after a Curate change
    pub.refresh_artist_navigation()
    pub.home_from_opening()
    return changed


def region(doc):
    a, b = pub.P.vg_region(doc)
    return doc[a:b]


shown = lambda doc: [x["artist"] for x in F.arrangement_in(doc)["opening"]] + [x["artist"] for x in F.arrangement_in(doc)["rest"]]
try:
    # Z · zero artists, as released
    d = read(EV)
    ok, out = guard()
    check("Z1 as released, Everyday is open and empty: growing-gallery note with the route for artists; no artist, no artwork image; "
          "nothing says 'In preparation'; the launch guard passes",
          'data-pa-gallery-empty="everyday"' in d and "Everyday is growing." in d and re.search(r'href="\.\./(join|for-artists)\.html"', region(d))
          and not re.search(r"<img\b", d.split("<main", 1)[1].split("</main>")[0]) and "In preparation" not in d and ok, out)
    sw = json.load(open(os.path.join(WT, "atlas-tools/release/plotart-launch-switches.json")))
    check("Z2 its search state is open and indexable: index, canonical, approved title, in the sitemap switches",
          sw.get("everyday_gallery_state") == "open" and sw.get("everyday_indexable") is True and sw.get("everyday_in_sitemap") is True
          and '<meta name="robots" content="index, follow">' in d and '<link rel="canonical" href="https://plotnua.ie/plotart/everyday/">' in d
          and "<title>Animal, Still Life &amp; Boat Art in Ireland | PlotArt</title>" in d)
    changed = publish(studio([]))
    check("Z3 a publication with an empty Everyday in Studio changes nothing (the note stays; no task)", changed == [] and read(EV) == d)
    # status: the Studio's status for Everyday never moves the public switch
    s0 = open(os.path.join(WT, "atlas-tools/release/plotart-launch-switches.json")).read()
    pub._get = studio([], status="open")
    r0 = pub.gallery_state_sync()
    check("Z4 the coordinated gallery status never moves Everyday to 'in preparation' when it has no artists",
          "everyday" not in r0 and open(os.path.join(WT, "atlas-tools/release/plotart-launch-switches.json")).read().count('"everyday_gallery_state": "open"') == 1)
    open(os.path.join(WT, "atlas-tools/release/plotart-launch-switches.json"), "w").write(s0)
    subprocess.run(["git", "-C", WT, "checkout", "-q", "--", "plotart", "atlas-tools/release"], check=True)

    # O · an older Studio that does not know Everyday
    changed = publish(studio(know_everyday=False))
    check("O1 a Studio deployed before Everyday leaves the Everyday page exactly as it is", changed == [] and read(EV) == d)

    # 1 · one artist
    changed = publish(studio([A]))
    d1 = read(EV)
    ok, out = guard()
    okb, outb = boundary()
    check("S1 one artist: the note disappears and their card appears (newly placed members join at the end)",
          changed == [EV] and shown(d1) == [A] and 'data-pa-gallery-empty' not in d1 and "<!-- pa-empty:everyday -->" in d1, shown(d1))
    check("S2 one artist: the launch guard passes and the content boundary accepts it as a content-only publication", ok and okb, out + outb)
    check("S3 one artist: the homepage entrance stays a text panel (no opening work published yet), still inviting artists",
          'data-pa-gallery="everyday"' in read(HOME) and "Now inviting artists" in read(HOME).split('data-pa-gallery="everyday"')[1].split("</li>")[0])

    # N · several artists, with the founder's opening row and order, an excluded work and the county filter
    changed = publish(studio([A, B, C], opening=[{"artist": A, "work": work(A, 1)}], rest=[{"artist": C, "work": None}, {"artist": B, "work": work(B, 1)}]))
    dn = read(EV)
    arr = F.arrangement_in(dn)
    ok, out = guard()
    okb, outb = boundary()
    check("N1 several artists: opening row then the founder's order (each artist once)",
          [x["artist"] for x in arr["opening"]] == [A] and [x["artist"] for x in arr["rest"]][:2] == [C, B] and len(shown(dn)) == 3, json.dumps(arr)[:300])
    check("N2 the chosen works are shown (a work the founder left out is never chosen in its place)",
          arr["opening"][0]["work"] == work(A, 1) and ('data-pa-curated="%s:%s"' % (B, work(B, 1))) in dn and ('data-pa-curated="%s:%s"' % (B, work(B, 0))) not in dn)
    counties = sorted({by[s]["artist"]["county"].strip() for s in (A, B, C) if (by[s]["artist"].get("county") or "").strip()})
    check("N3 county filtering: the filter lists exactly the shown artists' counties", 'data-pa-county-filter' in dn
          and re.findall(r'<option value="([^"]+)">Co\. ', region(dn)) == counties, counties)
    home = read(HOME)
    check("N4 the homepage entrance shows the first work of Everyday's opening, and four open galleries form the 2 x 2 layout",
          'class="pa-gx-panels is-equal n-4"' in home and ("artists/%s/" % A) in home.split('data-pa-gallery="everyday"')[1].split("</li>")[0])
    check("N5 several artists: the launch guard passes and the content boundary accepts it as content only", ok and okb, out + outb)
    check("N6 Contemporary, Spaces and Being pages are unchanged by every Everyday publication", all(read(r) == t for r, t in OTHERS.items()))

    # E · empty again
    changed = publish(studio([]))
    de = read(EV)
    ok, out = guard()
    check("E1 when Everyday has no members again, the note comes back and no artist remains", shown(de) == [] and 'data-pa-gallery-empty="everyday"' in de and ok, out)
finally:
    if not KEEP:
        subprocess.run(["git", "-C", REPO, "worktree", "remove", "--force", WT], capture_output=True)
        shutil.rmtree(WT, ignore_errors=True)

for n, ok, d in res:
    print(("  PASS  " if ok else "  FAIL  ") + n + ("" if ok or not d else "  [%s]" % str(d)[-400:]))
bad = sum(not ok for _, ok, _ in res)
print("PLOTART EVERYDAY (PUBLIC SITE) · %d checks, %d passed, %d failed" % (len(res), len(res) - bad, bad))
sys.exit(1 if bad else 0)
