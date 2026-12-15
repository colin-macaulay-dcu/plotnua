#!/usr/bin/env python3
"""PLOTART CONTENT PIPELINE · Studio -> plotnua.ie (Phase 3, 29 Oct 2026). Runs on a checkout of main.
NOT ACTIVE: the GitHub workflow that runs it is switched off until the founder authorises activation.

    python3 atlas-tools/plotart-gallery-publish.py --studio URL --token PIPELINE_TOKEN [--push | --simulate]

For each queue item the founder has published (or, once authorised, an automatic availability/removal/order update):
  1. takes the approved export from PlotArt Studio and downloads the original photographs (SHA-256 checked);
  2. runs the Phase 1 ingest (checks, sRGB, metadata removed, never cropped) in a trial copy;
  3. refuses unless every publication safeguard passes;
  4. writes ONLY plotart/artists/<slug>/ (pages, images, gallery.json), the Virtual Gallery grid, the artist opportunity
     lists (the generated region of four pages, plotart_opportunities) and the artist's ARTIST_SUPPLIED_ARTWORK provenance
     records; commits that on top of main;
     (the Virtual Gallery collection is the region between P.VG_BEGIN and P.VG_END: Direction C2, 5 Nov 2026)
  5. runs the content-only boundary (with --instant for automatic updates), the PlotArt launch guard L1-L14, the
     image provenance guard and the image-rights scan;
  6. --push: pushes an audit branch content/plotart-<artist>-v<n>-<commit> (one per attempt) and fast-forwards main (never forced; refused if main
     moved; if main moved FORWARD while the release waited for its gate, the update is rebuilt on the new main and
     released again, at most REBUILDS attempts per run, 19 Nov 2026; any other refusal is final). --simulate (tests): stops before pushing. Any failure: the commit is dropped and the Studio is told why.
"""
import glob, hashlib, http.client, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import plotart_gallery as G  # noqa: E402
import plotart_gallery_pages as P  # noqa: E402
import plotart_shell as S  # noqa: E402
import plotart_seo as SEO  # noqa: E402
import plotart_search_content as C  # noqa: E402
import plotart_opportunities as OPP  # noqa: E402  (artist opportunity lists, 16 Nov 2026)
import plotart_featured as FEAT  # noqa: E402  (Featured Artists in the Artists' Gallery, 17 Nov 2026; was the homepage)
import plotart_redirects as RD  # noqa: E402  (retired artist addresses, 30 Nov 2026)

arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
STUDIO, TOKEN = arg("--studio"), arg("--token")
PUSH, SIMULATE = "--push" in sys.argv, "--simulate" in sys.argv
if not (STUDIO and TOKEN) or PUSH == SIMULATE:
    sys.exit(__doc__)
if SIMULATE and not re.match(r"^http://(127\.0\.0\.1|localhost):\d+/?$", STUDIO):
    sys.exit("REFUSED: --simulate is for local tests only (it reports success without pushing)")
CONFIG = json.load(open(os.path.join(HERE, "release", "plotart-gallery-config.json"), encoding="utf-8"))
ENDPOINT = CONFIG.get("enquiry_endpoint")
if ENDPOINT and not re.match(r"^https://[a-z0-9.-]+\.workers\.dev/v1/enquiry$|^http://(127\.0\.0\.1|localhost):\d{2,5}/v1/enquiry$", ENDPOINT):
    sys.exit("REFUSED: enquiry_endpoint must be the PlotArt enquiry relay route")
# Multi-artist basket (21 Nov 2026): null/absent = artwork pages are written exactly as before. Set to the checkout Worker's
# origin only with the founder's activation approval.
BASKET = CONFIG.get("basket_origin")
if BASKET and not re.match(r"^https://[a-z0-9.-]+\.(workers\.dev|plotnua\.ie)$|^http://(127\.0\.0\.1|localhost):\d{2,5}$", BASKET):
    sys.exit("REFUSED: basket_origin must be the PlotArt checkout Worker's origin")
# Art for Hire (Stage 3B-6): artist pages carry the fourth gallery tab only once the founder has switched the hire page on;
# until then the shell writes them byte-for-byte as before. The hire page itself is never written by this pipeline.
S.HIRE_NAV = json.load(open(os.path.join(HERE, "release", "plotart-launch-switches.json"), encoding="utf-8")).get("art_for_hire_page") is True
ART = os.path.join(ROOT, "plotart", "artists")
REC = os.path.join(ROOT, "image-provenance-records.json")
VG = os.path.join(ROOT, "plotart", "gallery", "index.html")
PUBLICATION_WAIT_SECONDS = max(0, int(os.environ.get("PLOTART_PUBLICATION_WAIT_SECONDS", "900" if PUSH else "0")))
PUBLICATION_POLL_SECONDS = max(1, int(os.environ.get("PLOTART_PUBLICATION_POLL_SECONDS", "30")))
LOADED_HEAD = subprocess.run(("git", "rev-parse", "HEAD"), cwd=ROOT, check=True, capture_output=True, text=True).stdout.strip()

# These files are imported or executed by this long-running process. If main changes one of them while a Studio
# publication is waiting for its protected release, continuing with the already-loaded Python objects can regenerate a
# page with the old rules. Reload the process from the new main before building anything else.
RUNTIME_PATHS = (
    "atlas-tools/plotart-gallery-publish.py", "atlas-tools/plotart_gallery.py",
    "atlas-tools/plotart_gallery_pages.py", "atlas-tools/plotart_shell.py", "atlas-tools/plotart_seo.py",
    "atlas-tools/plotart_search_content.py", "atlas-tools/plotart_opportunities.py", "atlas-tools/plotart_featured.py",
    "atlas-tools/plotart_redirects.py", "atlas-tools/build-plotart-galleries.py",
    "atlas-tools/build-plotart-artworks.py", "atlas-tools/plotart-standard-chrome.py",
)


# Cloudflare Access sits in front of the Studio's address: the pipeline passes it with an Access service token
# (secrets STUDIO_ACCESS_CLIENT_ID / STUDIO_ACCESS_CLIENT_SECRET), then authenticates to the Studio with its bearer token.
# Cloudflare refuses Python's default User-Agent ("Python-urllib/…", error 1010) before Access or the Studio see the
# request, so the pipeline names itself (found on the first live run, 30 Oct 2026).
HEADERS = {"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json",
           "User-Agent": "PlotArt-content-pipeline/1.0 (+https://plotnua.ie)"}
if os.environ.get("STUDIO_ACCESS_CLIENT_ID") and os.environ.get("STUDIO_ACCESS_CLIENT_SECRET"):
    HEADERS["CF-Access-Client-Id"] = os.environ["STUDIO_ACCESS_CLIENT_ID"]
    HEADERS["CF-Access-Client-Secret"] = os.environ["STUDIO_ACCESS_CLIENT_SECRET"]


def call(method, path, body=None, raw=False):
    req = urllib.request.Request(STUDIO.rstrip("/") + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers=HEADERS)
    with urllib.request.urlopen(req, timeout=120) as r:
        if raw:
            return r.read(), dict(r.headers)
        data = json.loads(r.read())
        # Studio answers name artists by address; a retired address always means its new one (30 Nov 2026), except in a
        # gallery export, which one() checks against the artist the retired address belonged to first
        return data if path.startswith("/api/pipeline/export/") else RD.canon_deep(data)


def git(*a, check=True):
    r = subprocess.run(("git",) + a, cwd=ROOT, capture_output=True, text=True)
    if not check and a[:2] == ("merge-base", "--is-ancestor"):
        return "" if r.returncode == 0 else "no"
    if check and r.returncode:
        raise RuntimeError("git %s: %s" % (" ".join(a), r.stderr.strip()))
    return r.stdout.strip()


def run(cmd):
    r = subprocess.run(cmd, cwd=ROOT, shell=True, capture_output=True, text=True)
    return r.returncode == 0, (r.stdout + r.stderr).strip()


def latest_main():
    """Reset to the newest main, reloading this process first if its page-building rules changed while it was running."""
    git("fetch", "-q", "origin", "main")
    current = git("rev-parse", "origin/main")
    changed = set(git("diff", "--name-only", LOADED_HEAD, current, "--", *RUNTIME_PATHS).splitlines())
    git("reset", "-q", "--hard", "origin/main")
    if changed:
        print("PLOTART CONTENT · main changed the publisher while this run was open · reloading from %s" % current[:12], flush=True)
        os.execv(sys.executable, [sys.executable] + sys.argv)


def published():
    """Every published gallery package (plotart/artists/<slug>/gallery.json)."""
    out = []
    for p in sorted(glob.glob(os.path.join(ART, "*", "gallery.json"))):
        out.append(json.load(open(p, encoding="utf-8")))
    return out


def write_gallery(pkg, img_src):
    slug = pkg["artist"]["slug"]
    d = os.path.join(ART, slug)
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(os.path.join(d, "img"))
    # a published gallery with no works on show and no portrait has no images at all (founder decision 1 Nov 2026)
    for f in (sorted(os.listdir(img_src)) if os.path.isdir(img_src) else []):
        shutil.copyfile(os.path.join(img_src, f), os.path.join(d, "img", f))
    for path, doc in P.gallery_pages(pkg, S.artist_page, enquiry_endpoint=ENDPOINT, basket_origin=BASKET, gallery_root=ROOT):
        open(os.path.join(ROOT, "plotart", path), "w", encoding="utf-8").write(doc)
    public = {k: pkg[k] for k in ("schema", "artist", "works", "publication", "provenance_sources")}
    json.dump(public, open(os.path.join(d, "gallery.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False, sort_keys=True)


def refresh_artist_navigation():
    """Re-render artist and artwork pages after gallery membership/curation changes, so their one active gallery link
    follows the published gallery records. Images and public package data are untouched."""
    changed = []
    for pkg in published():
        for path, doc in P.gallery_pages(pkg, S.artist_page, enquiry_endpoint=ENDPOINT, basket_origin=BASKET, gallery_root=ROOT):
            target = os.path.join(ROOT, "plotart", path)
            if open(target, encoding="utf-8").read() != doc:
                open(target, "w", encoding="utf-8").write(doc)
                changed.append(path)
    return changed


def layout():
    """The founder's gallery order from PlotArt Studio (Gallery order, 31 Oct 2026): positions 01-25 with the published
    or in-flight artist's gallery address, or reserved. Never a reservation note. A Studio without the Gallery order
    route (404) means the founder's order isn't available yet: the grid keeps its previous automatic order."""
    try:
        r = call("GET", "/api/pipeline/gallery-order")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    # "assigned" (optional, Direction C2): an artist holds the position but their gallery is not published here.
    # It is a bare true/false and never carries who; anything else is refused.
    allowed = {"position", "slug", "reserved", "assigned"}
    for e in r.get("positions", []):
        if set(e) - allowed:
            raise RuntimeError("the gallery order carries a field it must not: %s" % sorted(set(e) - allowed))
        if "assigned" in e and not isinstance(e["assigned"], bool):
            raise RuntimeError("the gallery order's 'assigned' flag must be true or false")
    return {"positions": r.get("positions", []), "extra": r.get("extra", [])}


def home_from_opening():
    """The homepage gallery panels (build-plotart-galleries.py, pa-galleries region) after the opening may have changed: the
    Contemporary panel shows the first work of the Studio-curated opening (founder approval 29 Nov 2026)."""
    import importlib.util as _u
    spec = _u.spec_from_file_location("build_plotart_galleries", os.path.join(ROOT, "atlas-tools", "build-plotart-galleries.py"))
    gx = _u.module_from_spec(spec)
    spec.loader.exec_module(gx)
    home = os.path.join(ROOT, "plotart", "index.html")
    doc = gx.plan(ROOT)["index.html"]
    if open(home, encoding="utf-8").read() != doc:
        open(home, "w", encoding="utf-8").write(doc)


NEW_PAGES = {"spaces": "spaces/index.html", "being": "being/index.html", "everyday": "everyday/index.html"}
SWITCHES_FILE, MANIFEST_FILE = "atlas-tools/release/plotart-launch-switches.json", "atlas-tools/release/plotart-launch-manifest.json"


def gallery_state_sync():
    """One coordinated process (founder decision 29 Nov 2026): the public state of Spaces and Being follows PlotArt Studio.
    A gallery is public ('open') exactly when the Studio records it open AND its published arrangement names at least one
    artist; otherwise it is 'in_preparation' (a paused or unpublished gallery is never shown half-empty). When a state
    differs, the launch switch is set and every page that depends on it is rebuilt by its own builder (gallery pages and
    homepage panels, the standard header and footer, the buyer-guide notes); an opened page is then filled from its
    arrangement by regrid_open_galleries(), and an open page is pinned outside its generated regions like Contemporary.
    No answer from the Studio: nothing changes (never a guess). Returns a short description of the change, or ''."""
    try:
        cur = _get("/api/pipeline/gallery-curation")
    except Exception:                                # noqa: BLE001
        return ""
    if not (cur or {}).get("installed"):
        return ""
    path = os.path.join(ROOT, SWITCHES_FILE)
    text = open(path, encoding="utf-8").read()
    sw, done = json.loads(text), []
    for g in NEW_PAGES:
        if g in S.ALWAYS_OPEN:
            continue                                 # Everyday is always open: an empty Everyday shows its growing note
        a = next((x for x in cur.get("galleries", []) if x.get("gallery") == g), None)
        if a is None:
            continue
        want = "open" if a.get("status") == "open" and (a.get("opening") or a.get("rest")) else "in_preparation"
        key = "%s_gallery_state" % g
        if sw.get(key) != want:
            text, n = re.subn(r'("%s"\s*:\s*)"[a-z_]+"' % key, lambda m, w=want: m.group(1) + '"%s"' % w, text, count=1)
            if n != 1:
                raise ValueError("the launch switch %s could not be set" % key)
            done.append("%s %s" % (g, "opened" if want == "open" else "back to preparation"))
    if not done:
        return ""
    open(path, "w", encoding="utf-8").write(text)
    for cmd in ("python3 atlas-tools/build-plotart-galleries.py .", "python3 atlas-tools/plotart-standard-chrome.py .",
                "python3 atlas-tools/build-plotart-artworks.py"):
        ok_, out_ = run(cmd)
        if not ok_:
            raise ValueError("%s failed: %s" % (cmd.split()[1], out_[-200:]))
    mp = os.path.join(ROOT, MANIFEST_FILE)
    man = json.load(open(mp, encoding="utf-8"))
    sw = json.loads(text)
    for g, rel in NEW_PAGES.items():
        if g in S.ALWAYS_OPEN or sw.get("%s_gallery_state" % g) == "open":
            man.setdefault("outside_grid", {}).setdefault(rel, "")
        else:
            man.get("outside_grid", {}).pop(rel, None)
    open(mp, "w", encoding="utf-8").write(json.dumps(man, indent=2, ensure_ascii=False) + "\n")
    print("PLOTART CONTENT · gallery status · %s" % ", ".join(done), flush=True)
    return ", ".join(done)


def regrid_open_galleries():
    """Spaces, Being and Everyday, once open (Phase E, founder decision 29 Nov 2026; Everyday always): each open gallery page is re-rendered from the
    founder's published arrangement for it in Studio (GET /api/pipeline/gallery-curation) and its verified live members
    (GET /api/pipeline/galleries), exactly as the Contemporary page. Only open pages (switch open, and the Studio says open)
    that already carry both generated regions are touched; when the Studio cannot answer, the page is kept unchanged.
    Returns the pages changed (paths under plotart/)."""
    changed = []
    todo = [g for g in NEW_PAGES if S.gallery_state(g) == "open"]
    if not todo:
        return changed
    try:
        cur, gal = _get("/api/pipeline/gallery-curation"), _get("/api/pipeline/galleries")
    except Exception:                                # noqa: BLE001 - an unavailable Studio keeps the pages as they are
        return changed
    if not (cur or {}).get("installed") or not (gal or {}).get("installed"):
        return changed
    pkgs = published()
    pub = sorted(p["artist"]["slug"] for p in pkgs if p.get("publication", {}).get("state") == "approved")
    for g in todo:
        a = next((x for x in cur.get("galleries", []) if x.get("gallery") == g), None)
        m = next((x for x in gal.get("galleries", []) if x.get("gallery") == g), None)
        if a is None or m is None or a.get("status") != "open" or not isinstance(m.get("artists"), list):
            continue
        path = os.path.join(ROOT, "plotart", NEW_PAGES[g])
        doc = open(path, encoding="utf-8").read()
        if P.vg_region(doc) is None or not FEAT.REGION.search(doc):
            continue
        members = sorted(set(m["artists"]) & set(pub))
        arr = FEAT.check_arrangement({"opening": sorted(a.get("opening", []), key=lambda i: i.get("position", 0)), "rest": a.get("rest", []),
                                      "held": a.get("held", []), "members": members, "outside": [s_ for s_ in pub if s_ not in members]})
        new = FEAT.update(doc, arr, pkgs)
        if new != doc:
            open(path, "w", encoding="utf-8").write(new)
            changed.append(NEW_PAGES[g])
        print("PLOTART CONTENT · %s gallery · %d members, %d opening · %s" % (g, len(members), len(arr["opening"]), "updated" if new != doc else "unchanged"), flush=True)
    return changed


def regrid(arr=None):
    """Rebuild the Contemporary gallery page from the published galleries and the founder's arrangement (one curated
    gallery, 26 Nov 2026): the opening row, then the rest, each MEMBER once. With no arrangement from the Studio this run,
    the page's own arrangement is kept. Gallery membership is applied every time (membership(); founder approval 29 Nov
    2026): only verified members are shown, newly published members are added at the end, and a publication whose
    membership cannot be verified stops (MembershipUnverified) rather than guess."""
    base = ARRANGEMENT if arr is None else arr
    if base is None:
        base = FEAT.arrangement_in(open(VG, encoding="utf-8").read())
    members, outside, _verified = membership()
    base = {k: v for k, v in (base.items() if not base.get("_checked") else
            {"opening": [dict({"artist": s_, "work": w}, **({"display": True} if (s_, w) in set(base.get("display") or []) else {})) for s_, w in base["opening"]],
             "rest": [dict({"artist": s_, "work": w}, **({"display": True} if (s_, w) in set(base.get("display") or []) else {})) for s_, w in base["rest"]],
             "held": base["held"]}.items()) if k in ("opening", "rest", "held")}
    base.update(members=members, outside=outside)
    FEAT.refresh(ROOT, published(), base)


def records(slug, new):
    r = json.load(open(REC, encoding="utf-8"))
    r["records"] = [x for x in r["records"] if not (x.get("class") == "ARTIST_SUPPLIED_ARTWORK" and x.get("artist_slug") == slug)] + new
    json.dump(r, open(REC, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    open(REC, "a", encoding="utf-8").write("\n")


def release(topic):
    """Release the current HEAD through the checked route and wait for the real outcome. request-release.sh --no-wait
    pushes release/auto/plotart-... with the release App token, so the gate starts on that push (Stage 1, 10 Nov 2026);
    then promote-after-gate.sh waits for the gate to pass on this EXACT commit and runs promote.sh (fast-forward only,
    refused if main moved, live check, automatic rollback). "Release to production" leaves these branches to this
    publisher. The release scripts come from a copy of main's taken before anything was built (RELEASE_TOOLS), never
    from the commit being released.
    Returns (released, output)."""
    ok, o = run("bash atlas-tools/release/request-release.sh %s --no-wait" % topic)
    m = re.search(r" on (release/auto/[a-z0-9-]+)", o)
    if not ok or not m:
        return False, o
    tools = os.environ.get("RELEASE_TOOLS") or os.path.join(ROOT, "atlas-tools", "release")
    ok2, o2 = run('bash "%s/promote-after-gate.sh" %s %s' % (tools, git("rev-parse", "HEAD"), m.group(1)))
    return ok2, o + "\n" + o2


# MAIN ADVANCING DURING PUBLICATION (19 Nov 2026: Nick Munier's first publication was built on df2337a; while its gate ran,
# PR #29 moved main to 1757f90, so promote.sh refused "2c56987 does not contain the current main 1757f90"). That refusal
# is promote.sh's ancestry guard and it is NOT changed or bypassed here: main still only ever fast-forwards, and only to a
# commit whose own push-started gate passed. What changes is what happens next. When, and only when, the refusal was
# caused by main having moved FORWARD past the commit this update was built on, the update is rebuilt from the Studio's
# approved export on top of the new main (so every change that reached main meanwhile is kept exactly as it is), every
# guard runs again against that new base, and the new commit goes through its own saved copy, gate and promotion. At most
# REBUILDS attempts in one run; any other refusal (gate, guards, live check, permission) stays final, exactly as before.
REBUILDS = 3
MAIN_MOVED = re.compile(r"does not contain the current main")


def guard_line(output):
    """promote.sh's own refusal line, for the run log."""
    return next((l.strip() for l in (output or "").splitlines() if MAIN_MOVED.search(l)), "main moved")


def main_advanced(output, base):
    """True only if the release was refused by the ancestry guard AND origin/main has really moved forward from `base`
    (never on a rewritten or diverged main: that is refused and left for the founder)."""
    if not MAIN_MOVED.search(output or ""):
        return False
    git("fetch", "-q", "origin", "main")
    now = git("rev-parse", "origin/main")
    return now != base and git("merge-base", "--is-ancestor", base, now, check=False) == ""


def guards(base, instant):
    checks = [
        ("content-only boundary", "python3 atlas-tools/release/plotart-content-boundary.py %s HEAD%s" % (base, " --instant" if instant else ""), "CONTENT BOUNDARY · OK"),
        ("PlotArt launch guard", "python3 atlas-tools/prove-plotart-launch.py . --switches atlas-tools/release/plotart-launch-switches.json "
                                 "--manifest atlas-tools/release/plotart-launch-manifest.json", "PLOTART LAUNCH · OK"),
        ("image provenance", "node atlas-tools/validate-image-provenance.js", " passed, 0 failed"),
        ("image rights", "node atlas-tools/validate-image-rights.js --scan-html . --permissions image-rights-manifest.json --max-age-days 30", None),
    ]
    for name, cmd, want in checks:
        ok, out = run(cmd)
        if not ok or (want and want not in out):
            return G.refusal(name, out)
    return None



def fetch_image(qid, iid, tries=3):
    """One photograph from the Studio export. A download cut off part-way (18 Nov 2026: Carmel Marrinan's first
    publication failed with "IncompleteRead(71654 bytes read, 1366688 more expected)") is fetched again, up to three
    times in all, a few seconds apart. Nothing is relaxed: every copy must still match the Studio's SHA-256 fingerprint,
    and a third failure refuses the publication exactly as before."""
    for n in range(1, tries + 1):
        try:
            return call("GET", "/api/pipeline/image/%s/%s" % (qid, iid), raw=True)
        except (http.client.IncompleteRead, ConnectionError, TimeoutError) as e:
            if n == tries:
                raise
            print("image %s: download interrupted (%s); trying again (%d of %d)" % (iid, type(e).__name__, n + 1, tries), flush=True)
            time.sleep(5 * n)


def one(q):
    ex = call("POST", "/api/pipeline/export/" + q["id"])
    raw_slug = ex["gallery"]["artist"]["slug"]
    owner = {e["from"]: e.get("artist_id") for e in RD.entries()}
    if raw_slug in owner:
        # a retired address (worker/plotart-site/redirects.json) is honoured only for the artist it belonged to, and then
        # always means the new address; anyone else given it is refused, never published over the moved gallery
        if not owner[raw_slug] or owner[raw_slug] != q["artist_id"]:
            return "refused: gallery address %s is retired (it now redirects to another gallery)" % raw_slug
    ex = RD.canon_deep(ex)
    g, slug = ex["gallery"], ex["gallery"]["artist"]["slug"]
    if not G.SLUG.match(slug):
        return "refused: invalid gallery address"
    tmp = tempfile.mkdtemp(prefix="pa-pub-")
    try:
        if q["kind"] == "remove":
            shutil.rmtree(os.path.join(ART, slug), ignore_errors=True)
            records(slug, [])
            regrid()
            return None
        exp = os.path.join(tmp, "export")
        os.makedirs(exp)
        names = {i["file"].split(".")[0]: i["file"] for w in g["works"] for i in w["images"]}
        if g["artist"].get("portrait"):
            names[g["artist"]["portrait"]["file"].split(".")[0]] = g["artist"]["portrait"]["file"]
        for iid in ex["images"]:
            body, headers = fetch_image(q["id"], iid)
            if hashlib.sha256(body).hexdigest() != headers.get("X-Sha256"):
                return "refused: image %s changed in transit" % iid
            open(os.path.join(exp, names[iid]), "wb").write(body)
        json.dump(g, open(os.path.join(exp, "gallery.json"), "w"), indent=1, ensure_ascii=False)
        trial = os.path.join(tmp, "packages")                 # other galleries, for duplicate detection
        for other in published():
            if other["artist"]["slug"] != slug:
                os.makedirs(os.path.join(trial, other["artist"]["slug"]))
                json.dump(other, open(os.path.join(trial, other["artist"]["slug"], "package.json"), "w"))
        r = subprocess.run([sys.executable, os.path.join(HERE, "plotart-gallery-ingest.py"), exp, trial], capture_output=True, text=True)
        if r.returncode:
            return "refused: " + r.stdout.strip()[-400:]
        pkg = json.load(open(os.path.join(trial, slug, "package.json"), encoding="utf-8"))
        blocks = G.publication_blocks(pkg)
        if blocks:
            return "refused: " + "; ".join(blocks)
        write_gallery(pkg, os.path.join(trial, slug, "img"))
        records(slug, pkg["provenance"])
        regrid()
        return None
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def test_accounts_consistent():
    """Report 36: the Studio's internal test accounts (TEST_ARTIST_IDS) must all be named in the builder's own list
    (release/plotart-test-artists.json), by id and gallery address, before anything is published. A mismatch, or a
    missing or malformed builder list, stops the whole run (fail closed). A Studio from before this check has no such
    route (404) and no test accounts, so there is nothing to compare."""
    ids, slugs = G.test_artists()                         # raises Refused if the builder list is missing or malformed
    try:
        studio = call("GET", "/api/pipeline/test-artists")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return
        raise
    missing = [a for a in studio.get("artists", []) if a.get("id") not in ids or (a.get("slug") and a["slug"] not in slugs)]
    if missing:
        raise G.Refused("the Studio names internal test account(s) the website builder does not: %s. Add them to "
                        "atlas-tools/release/plotart-test-artists.json (id and gallery address) first" % ", ".join(a.get("id", "?") for a in missing))


def instant_boundary_corrected():
    """True once the content boundary carries the 30 Nov 2026 instant check (data-level, prices shown again)."""
    try:
        return "INSTANT_CHECK = 2" in open(os.path.join(HERE, "release", "plotart-content-boundary.py"), encoding="utf-8").read()
    except OSError:
        return False


def recover():
    """Publication recovery (30 Nov 2026), before the queue is read. (a) A publication left 'exporting' by an interrupted
    run is reported as it really is on main: live (this exact version is in the artist's gallery.json, or a removed gallery
    is gone) or not live (the Studio sends it again, at most twice, then shows it to the founder as failed). (b) Automatic
    updates refused by the instant boundary before its fix are sent once more through the corrected boundary, which still
    refuses anything beyond availability, removal or order. Nothing here approves or publishes by itself."""
    try:
        r = call("GET", "/api/pipeline/recovery")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return          # a Studio without recovery: nothing to do
        raise
    for q in r.get("stalled", []):
        live, evidence = exact_public_item(q)
        head = git("rev-parse", "--short=12", "HEAD")
        res = call("POST", "/api/pipeline/reconcile/" + q["id"], {"live": live, "detail": (evidence + "; result recorded by recovery") if live else "not live as the exact approved gallery at main %s" % head})
        print("PLOTART CONTENT · %s v%d · stalled publication · %s" % (q["artist_id"], q["version"], res.get("status")), flush=True)
    # A release can be superseded after its PlotArt pages are already live. That is not a failed artist publication.
    # Reconcile only an exact public gallery-package match; every field must agree, not merely its version number.
    for q in r.get("failed_live_check", []):
        live, evidence = exact_public_item(q)
        if live:
            res = call("POST", "/api/pipeline/reconcile/" + q["id"], {"live": True, "detail": evidence + "; false failure corrected by recovery"})
            print("PLOTART CONTENT · %s v%d · failed release already exact on the public site · %s" % (q["artist_id"], q["version"], res.get("status")), flush=True)
    if instant_boundary_corrected():
        for q in r.get("refused_instant", []):
            try:
                call("POST", "/api/pipeline/requeue/" + q["id"], {})
                print("PLOTART CONTENT · %s v%d · automatic update refused before the boundary fix · sent once more" % (q["artist_id"], q["version"]), flush=True)
            except urllib.error.HTTPError as e:
                print("PLOTART CONTENT · %s v%d · not sent again (%s)" % (q["artist_id"], q["version"], e.code), flush=True)


def main():
    if git("status", "--porcelain"):
        sys.exit("REFUSED: the checkout is not clean")
    try:
        test_accounts_consistent()
    except G.Refused as e:
        sys.exit("REFUSED: %s" % e)
    global ARRANGEMENT
    ARRANGEMENT = arrangement()
    try:
        recover()           # never blocks publishing: a recovery problem is reported and the queue runs as before
    except Exception as e:  # noqa: BLE001
        print("PLOTART CONTENT · recovery skipped (%s: %s)" % (type(e).__name__, str(e)[:300]), flush=True)
    items = call("GET", "/api/pipeline/queue")["items"]
    failed = 0
    for q in items:
        for n in range(1, REBUILDS + 1):
            bad, moved = publish_item(q, final=(n == REBUILDS))
            if not (bad and moved) or n == REBUILDS:
                failed += bad
                break
            print("PLOTART CONTENT · %s v%d · main moved during the release: rebuilding on the new main (attempt %d of %d)"
                  % (q["artist_id"], q["version"], n + 1, REBUILDS), flush=True)
    arr_failed = with_rebuilds("gallery arrangement", curation_sync)
    failed += arr_failed
    report_live(arr_failed)
    if not items:
        print("PLOTART CONTENT · nothing to publish")
    return 1 if failed else 0


def _reported_arrangement(doc):
    """The public identifiers the Studio is allowed to receive from one rendered gallery page."""
    try:
        a = FEAT.arrangement_in(doc)
        return {"opening": [[x["artist"], x["work"]] for x in a["opening"]],
                "rest": [[x["artist"], x["work"]] for x in a["rest"]]}
    except ValueError:
        return None                                  # a genuine holding page is not public yet


def _gallery_pages(read):
    return {g: _reported_arrangement(read(rel)) for g, rel in (("contemporary", FEAT.PAGE), *NEW_PAGES.items())}


def expected_gallery_pages():
    """What this checked-out release says should be public, used only as the comparison target."""
    return _gallery_pages(lambda rel: Path(ROOT, "plotart", rel).read_text(encoding="utf-8"))


def public_gallery_base():
    """The founder-approved public PlotArt address. An override exists only for the local proof."""
    override = os.environ.get("PLOTART_PUBLIC_GALLERY_BASE", "").rstrip("/")
    if override:
        if not re.match(r"^https?://(127\.0\.0\.1|localhost)(:\d+)?(?:/.*)?$", override):
            raise ValueError("PLOTART_PUBLIC_GALLERY_BASE is for a local proof only")
        return override
    flags = json.loads(Path(HERE, "release", "flags.json").read_text(encoding="utf-8"))
    return "https://plotart.ie" if flags.get("plotart_address") == "plotart.ie" else "https://plotnua.ie/plotart"


def exact_public_item(q):
    """Whether the public artist package is byte-for-data identical to this approved Studio version.

    This is deliberately stronger than checking a version number or a Git commit: every public field in gallery.json
    must match what the current main contains for the same artist and version. No Studio or Access credential is sent.
    """
    slug = RD.canon(q.get("slug") or "")
    expected = next((p for p in published()
                     if p.get("artist", {}).get("slug") == slug
                     and p.get("publication", {}).get("version") == "v%d" % q.get("version", -1)), None)
    if not G.SLUG.match(slug or ""):
        return False, "the approved gallery address is not available"
    url = "%s/artists/%s/gallery.json" % (public_gallery_base().rstrip("/"), slug)
    req = urllib.request.Request(url, headers={"User-Agent": "PlotArt-live-publication-check/1.0 (+https://plotnua.ie)",
                                               "Cache-Control": "no-cache"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            if r.getcode() != 200:
                return False, "public gallery returned HTTP %s" % r.getcode()
            live = json.loads(r.read())
    except urllib.error.HTTPError as e:
        if e.code == 404 and q.get("kind") == "remove" and expected is None:
            return True, "public gallery removal verified exactly"
        return False, "public gallery returned HTTP %s" % e.code
    except Exception as e:                           # noqa: BLE001 - a failed public read must never become published
        return False, "public gallery could not be checked: %s" % str(e)[:120]
    if expected is not None and live == expected:
        return True, "public gallery %s v%d verified exactly" % (slug, q["version"])
    return False, "public gallery does not exactly match approved %s v%d" % (slug, q.get("version", -1))


def production_gallery_pages(base=None):
    """Read the pages a visitor receives. Never sends the Studio bearer or Access credentials to the public site."""
    base, errors = (base or public_gallery_base()).rstrip("/"), []
    def read(rel):
        path = rel[:-len("index.html")] if rel.endswith("index.html") else rel
        url = "%s/%s" % (base, path)
        req = urllib.request.Request(url, headers={"User-Agent": "PlotArt-live-publication-check/1.0 (+https://plotnua.ie)",
                                                   "Cache-Control": "no-cache"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                if r.getcode() != 200:
                    raise OSError("HTTP %s" % r.getcode())
                return r.read().decode("utf-8")
        except Exception as e:                       # noqa: BLE001 - a failed public read must never become "Live"
            errors.append("%s: %s" % (path or "/", str(e)[:100]))
            return ""
    return _gallery_pages(read), errors


def report_live(arr_failed):
    """Tell the Studio what production actually serves, never what merely exists in Git.

    A pushed release gets a bounded wait for the Worker deployment and edge cache. If production is still old (including
    a release held for approval), the report is failed and carries the old public arrangement. The Studio therefore keeps
    the page visibly non-live, retries through its existing bounded policy, and raises its existing one-time alert instead
    of claiming that a commit on main is already the website.
    """
    expected = expected_gallery_pages()
    if SIMULATE:
        live, errors, verified = expected, [], not arr_failed
    else:
        deadline, live, errors, verified = time.monotonic() + (0 if arr_failed else PUBLICATION_WAIT_SECONDS), {}, [], False
        while True:
            live, errors = production_gallery_pages()
            verified = not errors and live == expected
            if verified or time.monotonic() >= deadline:
                break
            time.sleep(min(PUBLICATION_POLL_SECONDS, max(0, deadline - time.monotonic())))
    head = git("rev-parse", "HEAD")[:12]
    if arr_failed:
        detail = re.sub(r"\s+", " ", LAST_WHY[0])[:400] or "the publication was not released"
    elif verified:
        detail = "public gallery verified at main %s%s" % (head, " (simulated)" if SIMULATE else "")
    else:
        why = ("; ".join(errors[:2]) if errors else "the public gallery still shows the earlier arrangement")
        detail = "%s after %d minutes; main %s" % (why, PUBLICATION_WAIT_SECONDS // 60, head)
    status = "live" if verified and not arr_failed else "failed"
    print("PLOTART CONTENT · public gallery check · %s · %s" % (status, detail), flush=True)
    try:
        try:
            r = call("POST", "/api/pipeline/gallery-order/result", {"status": status, "live": live, "detail": detail})
        except urllib.error.HTTPError as e:
            # a Studio deployed before Everyday (migration 0041 release) refuses a report naming a gallery it does not know:
            # report the galleries it knows, so their publication status is never left waiting by this release order
            if e.code != 400 or "everyday" not in live:
                raise
            r = call("POST", "/api/pipeline/gallery-order/result", {"status": status, "live": {g: v for g, v in live.items() if g != "everyday"}, "detail": detail})
        # persistent failure: the Studio asks for ONE notification per published arrangement; the workflow raises it
        al = (r or {}).get("alert") if isinstance(r, dict) else None
        if al and os.environ.get("RUNNER_TEMP"):
            json.dump({"title": str(al.get("title", ""))[:120], "body": str(al.get("body", ""))[:1500]},
                      open(os.path.join(os.environ["RUNNER_TEMP"], "plotart-publication-alert.json"), "w", encoding="utf-8"))
            print("PLOTART CONTENT · persistent publication failure: notification requested", flush=True)
    except Exception:                                # noqa: BLE001
        pass


def with_rebuilds(label, once):
    """The gallery order and Featured Artists updates, with the same bounded rebuild when main moved during the release."""
    for n in range(1, REBUILDS + 1):
        bad, moved = once(final=(n == REBUILDS))
        if not (bad and moved) or n == REBUILDS:
            return bad
        print("PLOTART CONTENT · %s · main moved during the release: rebuilding on the new main (attempt %d of %d)" % (label, n + 1, REBUILDS), flush=True)
    return 0


def publish_item(q, final=True):
    """One queue item, built on the latest main. Returns (1 if not published else 0, main_moved). When main moved and this
    is not the final attempt, nothing is reported to the Studio yet: the item stays 'exporting' and is rebuilt."""
    moved = False
    if PUSH:              # build each update on the latest main, so another release moving main can't make it unpromotable
        latest_main()
    base = git("rev-parse", "HEAD")
    already_live, live_evidence = exact_public_item(q) if PUSH else (False, "")
    if already_live:
        call("POST", "/api/pipeline/export/" + q["id"], {})   # ready -> exporting; no duplicate build or release follows
        call("POST", "/api/pipeline/result/" + q["id"], {"status": "published", "detail": live_evidence + "; retry reconciled without a duplicate release"})
        print("PLOTART CONTENT · %s v%d · public gallery already matches exactly · reconciled" % (q["artist_id"], q["version"]), flush=True)
        return 0, False
    try:
        why = one(q)
        if why is None:
            sm = Path(ROOT) / "sitemap.xml"
            sm.write_text(SEO.update_sitemap(sm.read_text(), published(), SEO.switches()))
            C.refresh(ROOT, published())
            regrid()                            # the founder's arrangement: opening row and Explore the Gallery, published work only
            regrid_open_galleries()             # Spaces and Being, once open: the same, from their own arrangement and members
            refresh_artist_navigation()         # active gallery link follows those published membership/curation records
            home_from_opening()                 # design standard (29 Nov 2026): the homepage Contemporary panel is the opening's first work
            OPP.refresh(ROOT, published())     # the opportunity lists (only published artists, only what they chose to show), with the same representative artworks
    except Exception as e:                       # noqa: BLE001 - any failure refuses this item, never a half-publish
        why = "refused: %s: %s" % (type(e).__name__, e)
    if why is None:
        git("add", "-A", "plotart/artists", "plotart/gallery/index.html", *["plotart/" + p for p in NEW_PAGES.values()], "image-provenance-records.json", "sitemap.xml", *["plotart/" + p for p in SEO.GENERATED_PATHS],
            *["plotart/" + p for p in OPP.PAGES if os.path.exists(os.path.join(ROOT, "plotart", p))])
        git("-c", "user.name=PlotArt content pipeline", "-c", "user.email=hello@plotnua.ie", "commit", "-q", "-m",
            "PlotArt content: %s · version %d · %s (Studio queue %s)" % (q["artist_id"], q["version"], q["kind"], q["id"]))
        why = guards(base, q["kind"] == "instant")
    if why is None and PUSH:
        # one saved copy per attempt (fix 5 Nov 2026): a retry of the same version is a new commit, so it gets its own
        # branch instead of colliding with an earlier attempt's copy (which is kept, never overwritten or forced)
        branch = "content/plotart-%s-v%d-%s" % (q["artist_id"], q["version"], git("rev-parse", "--short=12", "HEAD"))
        ok1, o1 = run("git push origin HEAD:refs/heads/%s" % branch)
        ok2, o2 = release("plotart-%s-v%d" % (q["artist_id"], q["version"])) if ok1 else (False, "")   # main only moves after the gate passes
        if not (ok1 and ok2):
            already_live, live_evidence = exact_public_item(q)
            if already_live:
                why = None
            else:
                why = "not released (gate, main moved, live check or permission): " + (o1 + " " + o2)[-300:]
                moved = ok1 and main_advanced(o2, base)
    if why:
        subprocess.run(["git", "reset", "-q", "--hard", base], cwd=ROOT)
        subprocess.run(["git", "clean", "-qfd", "plotart/artists"], cwd=ROOT)
        if moved and not final:
            print("PLOTART CONTENT · ancestry guard: %s" % guard_line(o2), flush=True)
            return 1, True
        call("POST", "/api/pipeline/result/" + q["id"], {"status": "failed", "detail": why[:1900]})
        print("PLOTART CONTENT · %s v%d · FAILED · %s" % (q["artist_id"], q["version"], why[:300]))
        return 1, moved
    sha = git("rev-parse", "HEAD")
    detail = (live_evidence + "; release result reconciled without a duplicate deployment") if already_live else "commit %s%s" % (sha[:12], " (simulated)" if SIMULATE else "")
    call("POST", "/api/pipeline/result/" + q["id"], {"status": "published", "detail": detail})
    outcome = "public gallery already exact · reconciled" if already_live else ("published " + sha[:12] if PUSH else "verified (simulated) " + sha[:12])
    print("PLOTART CONTENT · %s v%d · %s · %s" % (q["artist_id"], q["version"], q["kind"], outcome))
    return 0, False


def curation_sync(final=True):
    """The founder's arrangement (Curate in PlotArt Studio; before migration 0029, the Gallery Showcase, Gallery order and
    Artists in Focus artworks): after the queue, re-render the Contemporary gallery page. Only its two generated regions
    may change (content boundary, launch guard). Committed, guarded and released like a gallery; nothing happens when
    nothing changed."""
    page = "plotart/" + FEAT.PAGE
    moved = False
    if git("status", "--porcelain"):
        return 0, False
    if PUSH:
        latest_main()
    base = git("rev-parse", "HEAD")
    try:
        if ARRANGEMENT is None:
            return 0, False
        before = open(os.path.join(ROOT, page), encoding="utf-8").read()
        opp = {q: open(os.path.join(ROOT, "plotart", q), encoding="utf-8").read() for q in OPP.PAGES if os.path.exists(os.path.join(ROOT, "plotart", q))}
        status = gallery_state_sync()      # one process with the Studio (29 Nov 2026): Spaces/Being public state follows it
        regrid()
        news = {q: open(os.path.join(ROOT, "plotart", q), encoding="utf-8").read() for q in NEW_PAGES.values()}
        regrid_open_galleries()            # Spaces and Being, once open (Phase E, 29 Nov 2026)
        refresh_artist_navigation()        # the same curation change updates artist/artwork navigation
        home_from_opening()                # the homepage gallery panels follow each published opening (29 Nov 2026)
        OPP.refresh(ROOT, published())     # the representative artworks mirror to Living Gallery, Art for Hire and the lists
        if status:
            # a gallery opened or closed: the switch, the pages that depend on it and their manifest pins change together;
            # the content boundary re-runs every builder on the release and the launch guard checks the whole site
            ok_, out_ = run("python3 atlas-tools/release/plotart-repin-manifest.py . 'gallery status follows PlotArt Studio (%s)'" % status)
            if not ok_:
                raise ValueError("the manifest could not be re-pinned: " + out_[-200:])
        else:
            for q, b in news.items():
                a2 = open(os.path.join(ROOT, "plotart", q), encoding="utf-8").read()
                if a2 != b and FEAT.outside(b[:P.vg_region(b)[0]] + P.VG_BEGIN + P.VG_END + b[P.vg_region(b)[1]:]) != FEAT.outside(a2[:P.vg_region(a2)[0]] + P.VG_BEGIN + P.VG_END + a2[P.vg_region(a2)[1]:]):
                    raise ValueError("the arrangement update would change plotart/%s outside its two generated regions" % q)
            after = open(os.path.join(ROOT, page), encoding="utf-8").read()
            blank = lambda d: FEAT.outside(d[:P.vg_region(d)[0]] + P.VG_BEGIN + P.VG_END + d[P.vg_region(d)[1]:])
            if P.vg_region(before) is None or blank(before) != blank(after):
                raise ValueError("the arrangement update would change the page outside its two generated regions")
            for q, b in opp.items():
                if OPP.outside(b) != OPP.outside(open(os.path.join(ROOT, "plotart", q), encoding="utf-8").read()):
                    raise ValueError("the arrangement update would change plotart/%s outside its opportunity region" % q)
    except Exception as e:                           # noqa: BLE001
        subprocess.run(["git", "checkout", "-q", "--", "plotart", SWITCHES_FILE, MANIFEST_FILE], cwd=ROOT)
        subprocess.run(["git", "clean", "-qfd", "plotart"], cwd=ROOT)
        print("PLOTART CONTENT · gallery arrangement · FAILED · %s" % e)
        LAST_WHY[0] = str(e)
        return 1, False
    if not git("status", "--porcelain"):
        return 0, False
    git("add", "-A", "plotart", SWITCHES_FILE, MANIFEST_FILE)
    git("-c", "user.name=PlotArt content pipeline", "-c", "user.email=hello@plotnua.ie", "commit", "-q", "-m",
        "PlotArt content: gallery arrangement (founder's Curate in PlotArt Studio)" + ("; gallery status: %s" % status if status else ""))
    why = guards(base, False)
    if why is None and PUSH:
        ok1, o1 = run("git push origin HEAD:refs/heads/content/plotart-arrangement-%s" % git("rev-parse", "--short", "HEAD"))
        ok2, o2 = release("plotart-arrangement") if ok1 else (False, "")
        if not (ok1 and ok2):
            why = "not released (gate, main moved, live check or permission): " + (o1 + " " + o2)[-300:]
            moved = ok1 and main_advanced(o2, base)
    sha = git("rev-parse", "HEAD")
    if why:
        subprocess.run(["git", "reset", "-q", "--hard", base], cwd=ROOT)
        if moved and not final:
            print("PLOTART CONTENT · ancestry guard: %s" % guard_line(o2), flush=True)
            return 1, True
    try:   # the live Studio before 0029 records the outcome on its Gallery order desk (best-effort)
        call("POST", "/api/pipeline/gallery-order/result", {"status": "failed" if why else "published",
             "detail": (why or "commit %s%s" % (sha[:12], " (simulated)" if SIMULATE else ""))[:1900]})
    except Exception:                                # noqa: BLE001
        pass
    if why:
        LAST_WHY[0] = why
    print("PLOTART CONTENT · gallery arrangement · %s" % ("FAILED · " + why[:300] if why else ("published " if PUSH else "verified (simulated) ") + sha[:12]))
    return (1, moved) if why else (0, False)


ARRANGEMENT = None   # the founder's arrangement for Contemporary, read once per run
LAST_WHY = [""]      # why the last arrangement publication was refused (for the Studio's status line)


def _get(path):
    try:
        return call("GET", path)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


class MembershipUnverified(Exception):
    """No reliable membership: the affected publication stops (never a guess, founder approval 29 Nov 2026)."""


def membership():
    """Gallery membership is authoritative (founder approval 29 Nov 2026). Returns (members, outside, verified) for
    Contemporary: the published artists who are live Contemporary members in PlotArt Studio and those who are not, as
    gallery addresses. From GET /api/pipeline/galleries when the Studio answers with a complete, plausible record for all
    three galleries; otherwise the record last verified and kept on the page (verified=False), which is never widened and
    never shrunk without the Studio. Raises MembershipUnverified when there is neither, or when a published artist's
    membership is unknown (published since the last verified record while the Studio is unavailable)."""
    pub = sorted(p["artist"]["slug"] for p in published() if p.get("publication", {}).get("state") == "approved")
    doc = open(os.path.join(ROOT, "plotart", FEAT.PAGE), encoding="utf-8").read()
    last = FEAT.arrangement_in(doc)
    try:
        r = _get("/api/pipeline/galleries")
    except Exception:                                # noqa: BLE001 - an unavailable Studio is a missing answer, never an empty one
        r = None
    gal = {x.get("gallery"): x for x in (r or {}).get("galleries", [])} if (r or {}).get("installed") is True else {}
    ok = set(gal) >= {"contemporary", "spaces", "being"} and all(isinstance(gal[g].get("artists"), list) for g in ("contemporary", "spaces", "being"))
    if ok:
        members = sorted(set(gal["contemporary"]["artists"]) & set(pub))
        if last["members"] and not members:
            raise MembershipUnverified("the Studio reported no Contemporary members at all while %d are recorded: refused as implausible" % len(last["members"]))
        outside = [s_ for s_ in pub if s_ not in members]
        for g in ("contemporary", "spaces", "being"):
            print("PLOTART CONTENT · %s membership (verified) · %s" % (g, ", ".join(sorted(set(gal[g]["artists"]) & set(pub))) or "none"), flush=True)
        if outside:
            print("PLOTART CONTENT · published, not in Contemporary · %s" % ", ".join(outside), flush=True)
        return members, outside, True
    if last["members"] is None:
        raise MembershipUnverified("the Studio's gallery membership is unavailable and no verified membership is recorded yet")
    unknown = [s_ for s_ in pub if s_ not in set(last["members"]) | set(last["outside"])]
    if unknown:
        raise MembershipUnverified("gallery membership unavailable for %s (published since the last verified record)" % ", ".join(unknown))
    print("PLOTART CONTENT · Studio membership unavailable: the last verified membership is kept unchanged", flush=True)
    return [s_ for s_ in last["members"] if s_ in pub], [s_ for s_ in last["outside"] if s_ in pub], False


def arrangement():
    """The founder's arrangement for Contemporary, as gallery addresses and artwork ids only.
    - A Studio with unified curation (migration 0029): GET /api/pipeline/gallery-curation (published stage; opening places
      whose work is not eligible are absent, and their artists are listed as held).
    - The live Studio before 0029 (the route answers 404): the same arrangement migration 0029 sets up, composed from the
      published Gallery Showcase (the opening row), the Gallery order (everyone else, in order, the opening artists left
      out) and the Artists in Focus artworks for those artists.
    - Neither available: None (the page keeps the arrangement it shows)."""
    r = _get("/api/pipeline/gallery-curation")
    if r is not None and r.get("installed"):
        g = next((x for x in r.get("galleries", []) if x.get("gallery") == "contemporary"), None)
        if g is None or g.get("status") != "open":
            return None
        return FEAT.check_arrangement({"opening": sorted(g.get("opening", []), key=lambda i: i.get("position", 0)),
                                       "rest": g.get("rest", []), "held": g.get("held", [])})
    lay = layout()
    if lay is None:
        return None
    sc = _get("/api/pipeline/gallery-showcase")
    g = next((x for x in (sc or {}).get("galleries", []) if x.get("gallery") == "contemporary"), None) if (sc or {}).get("installed") else None
    if g is not None and g.get("status") == "open":
        opening = [{"artist": i["artist"], "work": i["work"]} for i in sorted(g.get("items", []), key=lambda i: i.get("position", 0))]
    else:
        doc = open(os.path.join(ROOT, "plotart", FEAT.PAGE), encoding="utf-8").read()
        opening = FEAT.arrangement_in(doc)["opening"]
    feat = _get("/api/pipeline/featured-artists")
    works = {i["artist"]: i["work"] for i in (feat or {}).get("items", [])} if (feat or {}).get("installed") else {}
    first = {o["artist"] for o in opening}
    order = [e["slug"] for e in sorted(lay["positions"], key=lambda e: int(e["position"])) if e.get("slug")] + list(lay.get("extra", []))
    seen, rest = set(first), []
    for s in order:
        if s not in seen:
            seen.add(s)
            rest.append({"artist": s, "work": works.get(s)})
    return FEAT.check_arrangement({"opening": opening, "rest": rest, "held": []})


if __name__ == "__main__":
    sys.exit(main())
