#!/usr/bin/env python3
"""Proof: the public galleries follow PlotArt Studio automatically (founder decision 29 Nov 2026).

    python3 atlas-tools/prove-plotart-gallery-sync.py

On a throw-away worktree of HEAD, the REAL publisher functions (plotart-gallery-publish.py, with the Studio answers
stubbed) run the three cases, and each result is committed and checked by the REAL content boundary and launch guard:
  S1  a new published opening for Spaces: the Spaces page AND its homepage panel update in one content release
  S2  Being opened in the Studio: switch, Being page, homepage panel, header on every page and manifest pins change
      together; the opened page shows its published arrangement
  S3  Spaces returned to preparation: the public page goes back to its holding page; nothing is left saying it is open
  F*  planted faults the content boundary must refuse
  M1  mutation: the same S1 release WITHOUT the artist navigation refresh must be refused (the proof would catch a
      publisher that dropped it)
The starting state of Spaces and Being is taken from the launch switches on HEAD, and each step runs the publisher's
curation_sync gallery-page sequence (status, open-gallery re-grid, artist/artwork navigation refresh, homepage panels).
Commits use a throw-away identity from the environment: the proof never writes git config (a worktree shares it).
Never touches GitHub, the Studio, Cloudflare or production."""
import importlib.util, json, os, re, shutil, subprocess, sys, tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = tempfile.mkdtemp()
W = os.path.join(T, "w")
fails = 0
# commits in the throw-away worktree get an identity from the environment, never from `git config` (which a worktree
# shares with the main checkout); the publisher's own git/run subprocesses inherit it
os.environ.update(GIT_AUTHOR_NAME="gallery-sync-proof", GIT_AUTHOR_EMAIL="proof@example.test",
                  GIT_COMMITTER_NAME="gallery-sync-proof", GIT_COMMITTER_EMAIL="proof@example.test")


def sh(*a, cwd=None, check=True):
    return subprocess.run(a, cwd=cwd or W, check=check, capture_output=True, text=True).stdout.strip()


def ok(label, cond, detail=""):
    global fails
    print(("  PASS  " if cond else "  FAIL  ") + label + ("" if cond or not detail else "  [%s]" % str(detail)[:400]))
    fails += 0 if cond else 1


sh("git", "worktree", "add", "-q", "--detach", W, "HEAD", cwd=REPO)
try:
    sys.argv = ["publisher", "--studio", "http://127.0.0.1:1", "--token", "t", "--simulate"]
    spec = importlib.util.spec_from_file_location("pub", os.path.join(W, "atlas-tools", "plotart-gallery-publish.py"))
    PUB = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(PUB)
    pkgs = PUB.published()
    elig = lambda p: [w for w in p["works"] if w.get("availability") == "available" and any(i.get("role") == "main" and i.get("derivatives") for i in w.get("images") or [])]
    # Spaces members as published on the live Spaces page (not a fixed list): an artist who joins Spaces in Studio
    # (Jonathan Dickson, 1 Dec 2026) must stay a member in this simulation, or the guard rightly sees their header as stale.
    named = ["daniel-chester", "louise-shearer", "martina-furlong", "steve-healy"]

    def page_members(g):
        m = re.search(r"<!-- pa-members:([a-z0-9,-]*) -->", open(os.path.join(W, "plotart", g, "index.html"), encoding="utf-8").read())
        return set(filter(None, m.group(1).split(","))) if m else set()
    spaces = sorted(page_members("spaces") | set(named))
    being_artist = next(p for p in pkgs if p["artist"]["slug"] not in spaces and p.get("publication", {}).get("state") == "approved" and elig(p))
    bslug, bwork = being_artist["artist"]["slug"], elig(being_artist)[0]["id"]
    # Being's members likewise as published (Being has been open since founder curation, 2-4 Dec 2026), plus the
    # artist whose work this simulation places first in the Being opening
    being = sorted(page_members("being") | {bslug})
    work = {p["artist"]["slug"]: elig(p)[0]["id"] for p in pkgs if p["artist"]["slug"] in named}
    # the starting gallery state is whatever the launch switches on HEAD say, never an assumption
    sw0 = json.load(open(os.path.join(W, PUB.SWITCHES_FILE), encoding="utf-8"))
    STATE = {g: sw0["%s_gallery_state" % g] for g in ("spaces", "being")}
    START = dict(STATE)
    print("start · spaces %s, being %s (launch switches on HEAD)" % (STATE["spaces"], STATE["being"]))
    OPEN = {"spaces": [{"position": 1, "artist": "martina-furlong", "work": work["martina-furlong"]}, {"position": 2, "artist": "daniel-chester", "work": work["daniel-chester"]}],
            "being": [{"position": 1, "artist": bslug, "work": bwork}]}
    REST = {"spaces": [{"artist": "louise-shearer", "work": work["louise-shearer"]}, {"artist": "steve-healy", "work": work["steve-healy"]}], "being": []}

    def stub(path):
        if path == "/api/pipeline/gallery-curation":
            return {"installed": True, "galleries": [{"gallery": "contemporary", "status": "open", "opening": [], "rest": [], "held": []}] + [
                {"gallery": g, "status": STATE[g], "opening": OPEN[g] if STATE[g] == "open" else [], "rest": REST[g] if STATE[g] == "open" else [], "held": []}
                for g in ("spaces", "being")]}
        if path == "/api/pipeline/galleries":
            return {"installed": True, "galleries": [{"gallery": "contemporary", "artists": []}, {"gallery": "spaces", "artists": spaces}, {"gallery": "being", "artists": being}]}
        return None
    PUB._get = stub

    def sync(navigation=True):
        """The gallery-page sequence of the real publisher's curation_sync, in its order; returns the status change."""
        status = PUB.gallery_state_sync()
        PUB.regrid_open_galleries()
        if navigation:
            PUB.refresh_artist_navigation()
        PUB.home_from_opening()
        return status

    def step(label, navigation=True):
        """What curation_sync does for the gallery pages, then commit; returns (boundary output, launch output)."""
        status = sync(navigation)
        if status:
            good, out = PUB.run("python3 atlas-tools/release/plotart-repin-manifest.py . 'proof'")
            assert good, out
        sh("git", "add", "-A", "plotart", PUB.SWITCHES_FILE, PUB.MANIFEST_FILE)
        sh("git", "commit", "-qm", label)
        return check_release()

    def check_release():
        b = subprocess.run([sys.executable, "atlas-tools/release/plotart-content-boundary.py", "HEAD~1", "HEAD"], cwd=W, capture_output=True, text=True)
        g = subprocess.run([sys.executable, "atlas-tools/prove-plotart-launch.py", ".", "--switches", PUB.SWITCHES_FILE, "--manifest", PUB.MANIFEST_FILE], cwd=W, capture_output=True, text=True)
        return b.stdout + b.stderr, g.stdout + g.stderr

    read = lambda rel: open(os.path.join(W, "plotart", rel), encoding="utf-8").read()
    panel = lambda key: (re.search(r'data-pa-gallery="%s">(.*?)</li>' % key, read("index.html"), re.S) or [None, ""])[1]
    base0 = sh("git", "rev-parse", "HEAD")
    print("S1 · a new published Spaces opening")
    STATE["spaces"] = "open"             # S1 is about an open Spaces gallery (opened here when HEAD has it in preparation)
    bo, go = step("Spaces opening changed")
    ok("the Spaces page opens with the newly published first work", read("spaces/index.html").find('data-pa-opening="martina-furlong:%s"' % work["martina-furlong"]) != -1)
    ok("the homepage Spaces panel follows it in the same release", "artists/martina-furlong/img/" in panel("spaces"), panel("spaces")[:200])
    ok("the content boundary accepts it as content only", "CONTENT BOUNDARY · OK" in bo, bo[-400:])
    ok("the launch guard passes (L1-L24, manifest)", "PLOTART LAUNCH · OK" in go, go[-400:])

    print("S2 · Being opened in PlotArt Studio")
    if STATE["being"] == "open":
        # Being is already open on HEAD: return it to preparation first (itself a coordinated status release, checked
        # with the same strength), so S2 still proves the opening transition
        STATE["being"] = "in_preparation"
        bo, go = step("Being back to preparation (before S2)")
        ok("S2a Being returned to preparation first: the Being page is its holding page", "pa-gh-status" in read("being/index.html") and "data-pa-opening" not in read("being/index.html"))
        ok("S2a the content boundary accepts it", "CONTENT BOUNDARY · OK" in bo, bo[-600:])
        ok("S2a the launch guard passes", "PLOTART LAUNCH · OK" in go, go[-600:])
    STATE["being"] = "open"
    bo, go = step("Being opened")
    sw = json.load(open(os.path.join(W, PUB.SWITCHES_FILE)))
    ok("the switch follows the Studio (being_gallery_state open) and nothing else in it changes",
       sw["being_gallery_state"] == "open" and sh("git", "diff", "HEAD~1", "HEAD", "--", PUB.SWITCHES_FILE).count("\n+  \"") == 1)
    ok("the Being page is the open gallery with its published arrangement", 'data-pa-opening="%s:%s"' % (bslug, bwork) in read("being/index.html") and "pa-gh-status" not in read("being/index.html"))
    ok("the homepage Being panel shows its opening work", "artists/%s/img/" % bslug in panel("being"), panel("being")[:200])
    ok("no page still labels Being 'In preparation' in its header",
       not any('nav_gallery_being' in l and 'In preparation' in l for d, _, fs in os.walk(os.path.join(W, "plotart")) for f in fs if f.endswith(".html")
               for l in open(os.path.join(d, f), encoding="utf-8").read().split("</a>")))
    ok("the content boundary accepts the coordinated status release", "CONTENT BOUNDARY · OK" in bo, bo[-600:])
    ok("the launch guard passes", "PLOTART LAUNCH · OK" in go, go[-600:])

    print("S3 · Spaces returned to preparation")
    STATE["spaces"] = "in_preparation"
    bo, go = step("Spaces back to preparation")
    ok("the Spaces page is its holding page again, and its homepage panel says In preparation",
       "pa-gh-status" in read("spaces/index.html") and "data-pa-opening" not in read("spaces/index.html") and "In preparation" in panel("spaces"))
    ok("the content boundary accepts it", "CONTENT BOUNDARY · OK" in bo, bo[-600:])
    ok("the launch guard passes", "PLOTART LAUNCH · OK" in go, go[-600:])

    print("F · planted faults (each from the release above)")
    good = sh("git", "rev-parse", "HEAD")

    def fault(label, do, want):
        sh("git", "reset", "-q", "--hard", good)
        do()
        sh("git", "add", "-A"); sh("git", "commit", "-qm", label)
        bo, _ = check_release()
        ok(label + " → refused", "CONTENT BOUNDARY · REFUSED" in bo and want in bo, bo[-300:])

    def edit(rel, old, new):
        p = os.path.join(W, rel); s = open(p, encoding="utf-8").read(); assert old in s, (rel, old); open(p, "w", encoding="utf-8").write(s.replace(old, new, 1))

    def reopen_spaces_plus(extra):
        STATE["spaces"] = "open"
        sync()
        extra()
        PUB.run("python3 atlas-tools/release/plotart-repin-manifest.py . 'fault'")
        STATE["spaces"] = "in_preparation"
    fault("F1 a status release that also rewrites page content (About page)", lambda: reopen_spaces_plus(lambda: edit("plotart/about.html", "</main>", "<p>Unreviewed text.</p></main>")),
          "plotart/about.html: changes more than the gallery status requires")
    fault("F2 a status release that also flips another launch switch", lambda: (edit(PUB.SWITCHES_FILE, '"spaces_gallery_state": "in_preparation"', '"spaces_gallery_state": "open"'),
          edit(PUB.SWITCHES_FILE, '"services_page": true', '"services_page": false')), "only spaces_gallery_state / being_gallery_state may change")
    fault("F3 the homepage Being panel pointed at another artwork by hand", lambda: edit("plotart/index.html", "artists/%s/img/" % bslug, "artists/%s/img/x" % bslug),
          "the gallery panels differ from what the published gallery openings render")
    fault("F4 a manifest re-pin without a status change", lambda: edit(PUB.MANIFEST_FILE, '"note": "', '"note": "x '), "the manifest changes only with a gallery status change")

    print("M1 · mutation: the S1 release without the artist navigation refresh")
    sh("git", "reset", "-q", "--hard", base0)
    STATE.update(START)
    STATE["spaces"] = "open"
    bo, go = step("S1 without refresh_artist_navigation", navigation=False)
    l24 = "PLOTART LAUNCH · FAILED" in go and "L24" in go
    ok("dropping the navigation refresh is caught (launch guard L24 fails, or the content boundary refuses)",
       l24 or "CONTENT BOUNDARY · REFUSED" in bo, go[-300:] + " | " + bo[-300:])
    print("  (mutation outcome · launch guard: %s · content boundary: %s)" % (
        "FAILED L24" if l24 else ("OK" if "PLOTART LAUNCH · OK" in go else "other"),
        "REFUSED" if "CONTENT BOUNDARY · REFUSED" in bo else ("OK" if "CONTENT BOUNDARY · OK" in bo else "other")))
finally:
    subprocess.run(["git", "worktree", "remove", "--force", W], cwd=REPO, capture_output=True)
    shutil.rmtree(T, ignore_errors=True)
print("\nPLOTART GALLERY SYNC · %s · %d failed" % ("OK" if fails == 0 else "FAIL", fails))
sys.exit(1 if fails else 0)
