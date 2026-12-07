#!/usr/bin/env python3
"""Proof: the content-only boundary's INSTANT check (30 Nov 2026).

Naomi Taitz Duffy v7 and Clare O'Connor v5-v15 were refused as "artwork details changed" although each carried only
availability or order: a work made available again shows its unchanged, already-approved price, and an artwork page's
"More by" row shows whichever works come next. This proof renders one live gallery (from its own published gallery.json,
with the production renderer) in a throwaway worktree and checks, on real git commits, that:

  I1  the live gallery re-rendered unchanged produces no difference (the renderer matches production)
  I2  a reserved work made available again (its live price shown again) is an instant change           -> OK
  I3  a work reserved or sold                                                                           -> OK
  I4  the works reordered (different "More by" tiles)                                                   -> OK
  I5  a work removed                                                                                    -> OK
  I6  the commissions switch turned off                                                                 -> OK
  R1  a price changed (on an available work)                                                            -> REFUSED
  R2  a reserved work made available WITH a different price                                              -> REFUSED
  R3  a title changed                                                                                   -> REFUSED
  R4  a description changed                                                                             -> REFUSED
  R5  the size changed                                                                                  -> REFUSED
  R6  the biography changed                                                                             -> REFUSED
  R7  a new artwork (page, images, package entry)                                                       -> REFUSED
  R8  a county newly shown (not a withdrawal)                                                           -> REFUSED
  R9  the I2 change made by the boundary as it was before this fix                                       -> REFUSED (the bug)
  R10 the artist's name changed in the word-kept profile heading (1 Dec 2026)                           -> REFUSED
  F1-F9 first_approved_at: adding it to a record without it (no later than the live approval) is OK;
        a later or malformed value, changing or removing an existing one, or any other publication change is REFUSED
"""
import copy, importlib.util, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SLUG = os.environ.get("PROVE_SLUG", "naomi-taitz-duffy")
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print("  %s  %s%s" % ("PASS" if ok else "FAIL", name, "" if ok or not detail else "  [%s]" % str(detail)[:600]))


def run(*a, cwd, check_rc=True):
    r = subprocess.run(a, cwd=cwd, capture_output=True, text=True)
    if check_rc and r.returncode:
        raise SystemExit("%s failed: %s %s" % (" ".join(a), r.stdout, r.stderr))
    return r


tmp = Path(tempfile.mkdtemp(prefix="instant-boundary-"))
wt = tmp / "wt"
run("git", "worktree", "add", "--detach", str(wt), "HEAD", cwd=ROOT)
try:
    sys.path.insert(0, str(wt / "atlas-tools"))
    argv, sys.argv = sys.argv, ["pub", "--studio", "http://127.0.0.1:9", "--token", "proof", "--simulate"]   # the renderer only
    spec = importlib.util.spec_from_file_location("pub", str(wt / "atlas-tools" / "plotart-gallery-publish.py"))
    pub = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pub)
    sys.argv = argv
    d = wt / "plotart" / "artists" / SLUG
    live = json.load(open(d / "gallery.json", encoding="utf-8"))
    img = tmp / "img"
    shutil.copytree(d / "img", img)
    # commits in the throw-away worktree take an identity from the environment, never from `git config`: a worktree
    # shares its config with the main checkout, so `git config` here would write the shared repository config
    os.environ.update(GIT_AUTHOR_NAME="proof", GIT_AUTHOR_EMAIL="proof@example.test",
                      GIT_COMMITTER_NAME="proof", GIT_COMMITTER_EMAIL="proof@example.test")
    base = run("git", "rev-parse", "HEAD", cwd=wt).stdout.strip()
    boundary = str(ROOT / "atlas-tools" / "release" / "plotart-content-boundary.py")

    def render(pkg, extra_img=None):
        run("git", "checkout", "-q", "--detach", base, cwd=wt)
        run("git", "clean", "-qfd", "plotart", cwd=wt)
        src = img
        if extra_img:
            src = tmp / "img2"
            shutil.rmtree(src, ignore_errors=True)
            shutil.copytree(img, src)
            for name, from_name in extra_img:
                shutil.copyfile(src / from_name, src / name)
        cwd = os.getcwd()
        os.chdir(wt)
        try:
            pub.ROOT, pub.ART = str(wt), str(wt / "plotart" / "artists")
            pub.write_gallery(pkg, str(src))
        finally:
            os.chdir(cwd)
        run("git", "add", "-A", "plotart", cwd=wt)
        if not run("git", "diff", "--cached", "--quiet", cwd=wt, check_rc=False).returncode:
            return None
        run("git", "commit", "-qm", "proof", cwd=wt)
        return run("git", "rev-parse", "HEAD", cwd=wt).stdout.strip()

    def verdict(pkg, script=boundary, **k):
        rel = render(pkg, **k)
        if rel is None:
            return None, "no change"
        r = subprocess.run([sys.executable, script, base, rel, "--instant"], cwd=wt, capture_output=True, text=True)
        if "Traceback" in r.stderr:
            return "crashed", r.stderr[-900:]     # a crash is never a refusal: it fails every check
        return ("CONTENT BOUNDARY · OK" in r.stdout and r.returncode == 0), (r.stdout + r.stderr)[-900:]

    def pkg_with(fn):
        p = copy.deepcopy(live)
        p["publication"]["version"] = "v99"
        p["publication"]["approved_at"] = "2026-12-01T00:00:00.000Z"
        fn(p)
        return p

    W = live["works"]
    by = {w["slug"]: w for w in W}
    res = [w for w in W if w["availability"] in ("reserved", "sold") and w.get("price_eur")]
    avail = [w for w in W if w["availability"] == "available" and w.get("price_eur")]
    assert res and avail and len(W) >= 3, "the proof gallery needs reserved and available priced works"

    def setw(slug, **kv):
        return lambda p: next(w for w in p["works"] if w["slug"] == slug).update(kv)

    ok, out = verdict(copy.deepcopy(live))
    check("I1 the live gallery re-renders byte-for-byte (production renderer)", ok is None, out)
    # make the re-render the base from here on (a no-op if I1 passed)
    for name, fn, want in [
        ("I2 %s made available again (live price shown again)" % res[0]["title"], setw(res[0]["slug"], availability="available"), True),
        ("I3 %s reserved" % avail[0]["title"], setw(avail[0]["slug"], availability="reserved"), True),
        ("I3 %s sold" % avail[0]["title"], setw(avail[0]["slug"], availability="sold"), True),
        ("I4 works reordered", lambda p: p["works"].reverse(), True),
        ("I5 %s removed" % avail[0]["title"], lambda p: p["works"].remove(next(w for w in p["works"] if w["slug"] == avail[0]["slug"])), True),
        ("I6 commissions switch off", lambda p: p["artist"].update(open_for_commissions=False), True),
        ("R1 price of %s changed" % avail[0]["title"], setw(avail[0]["slug"], price_eur=avail[0]["price_eur"] + 100), False),
        ("R2 %s available at a new price" % res[0]["title"], setw(res[0]["slug"], availability="available", price_eur=res[0]["price_eur"] + 50), False),
        ("R3 title of %s changed" % avail[0]["title"], setw(avail[0]["slug"], title=avail[0]["title"] + " II"), False),
        ("R4 description of %s changed" % avail[0]["title"], setw(avail[0]["slug"], description="A new description written for the proof."), False),
        ("R5 size of %s changed" % avail[0]["title"], setw(avail[0]["slug"], h_cm=avail[0]["h_cm"] + 1), False),
        ("R6 biography changed", lambda p: p["artist"].update(bio=p["artist"]["bio"] + " Added."), False),
        ("R8 county newly shown", lambda p: p["artist"].update(county=p["artist"].get("county") or "Proofshire") if not live["artist"].get("county") else p["artist"].update(county="Proofshire"), False),
    ]:
        ok, out = verdict(pkg_with(fn))
        check(name + (" -> OK" if want else " -> REFUSED"), ok is want, out)

    def new_work(p):
        w = copy.deepcopy(avail[0])
        w.update(id="wproofnew01", slug="proof-new-work", title="Proof New Work")
        for i in w["images"]:
            for dv in i["derivatives"]:
                dv["file"] = dv["file"].replace(avail[0]["slug"], "proof-new-work")
        p["works"].append(w)
    extra = [(dv["file"].replace(avail[0]["slug"], "proof-new-work"), dv["file"]) for i in avail[0]["images"] for dv in i["derivatives"]]
    ok, out = verdict(pkg_with(new_work), extra_img=extra)
    check("R7 a new artwork -> REFUSED", ok is False, out)

    # R9: the same I2 change, judged by the boundary as it stood before this fix (origin/main's copy if it differs)
    old = tmp / "old-boundary.py"
    prev = run("git", "show", "origin/main:atlas-tools/release/plotart-content-boundary.py", cwd=ROOT, check_rc=False).stdout
    if "instant_package_problems" in prev:
        print("  (skip R9: origin/main already carries the fix)")
    else:
        old.write_text(prev)
        shutil.copyfile(old, wt / "atlas-tools" / "release" / "old-boundary.py")
        ok, out = verdict(pkg_with(setw(res[0]["slug"], availability="available")), script=str(wt / "atlas-tools" / "release" / "old-boundary.py"))
        check("R9 before the fix, %s made available again was refused (reproduces the incident)" % res[0]["title"], ok is False and "artwork details changed" in out, out)
finally:
    run("git", "worktree", "remove", "--force", str(wt), cwd=ROOT, check_rc=False)
    shutil.rmtree(tmp, ignore_errors=True)

# R10: the profile heading keeps each word of the name together (<h1 style=...><span ...>, 1 Dec 2026); the boundary must
# still see the name, so a changed name is not an instant change.
_bs = importlib.util.spec_from_file_location("boundary", str(ROOT / "atlas-tools" / "release" / "plotart-content-boundary.py"))
_b = importlib.util.module_from_spec(_bs)
_argv, sys.argv = sys.argv, [sys.argv[0]]
try:
    _bs.loader.exec_module(_b)
except SystemExit:
    pass
sys.argv = _argv
_h = lambda n: '<h1 style="--pa-name-ch:5"><span class="pa-ag-nw">%s</span></h1>' % n
check("R10 a changed artist name in the profile heading -> REFUSED", hasattr(_b, "instant_ok") and _b.instant_ok(_h("Ronan").encode(), _h("Rowan").encode()) is False
      and _b.instant_ok(_h("Ronan").encode(), _h("Ronan").encode()) is True)

# F1-F8: a gallery last published before 17 Nov 2026 has no first_approved_at; the Studio adds it on the next publish.
# Only that addition (a UTC timestamp no later than the live approval) may pass; every other publication change is refused
# (pigsy and daniel-chester, founder-recorded "Open to" withdrawal, 6 Dec 2026).
_pub = {"approved_at": "2026-11-16T21:58:59.704Z", "approved_by": "founder", "licence_accepted_at": "2026-11-10T10:15:24.589Z",
        "licence_version": "PA-GPIL-2026-11", "permission_ref": "PA-PERM-proof", "state": "approved", "test_note": None, "version": "v2"}


def _pkg(**pub):
    p = {"schema": 1, "artist": {"name": "Proof"}, "works": [], "publication": dict(_pub)}
    p["publication"].update(version="v3", approved_at="2026-12-06T00:29:00.000Z")
    for k, v in pub.items():
        if v is ...:
            p["publication"].pop(k, None)
        else:
            p["publication"][k] = v
    return p


_base = {"schema": 1, "artist": {"name": "Proof"}, "works": [], "publication": dict(_pub)}
_based = copy.deepcopy(_base)
_based["publication"]["first_approved_at"] = "2026-11-10T12:00:00.000Z"
_ok = lambda a, b: hasattr(_b, "instant_package_problems") and _b.instant_package_problems("g.json", a, b) == []
for name, a, b, want in [
    ("F1 first_approved_at added (before the live approval) -> OK", _base, _pkg(first_approved_at="2026-11-10T12:00:00.000Z"), True),
    ("F2 first_approved_at added, equal to the live approval -> OK", _base, _pkg(first_approved_at="2026-11-16T21:58:59.704Z"), True),
    ("F3 first_approved_at added AFTER the live approval -> REFUSED", _base, _pkg(first_approved_at="2026-11-17T00:00:00.000Z"), False),
    ("F4 first_approved_at added, not a UTC timestamp -> REFUSED", _base, _pkg(first_approved_at="16 Nov 2026"), False),
    ("F5 an existing first_approved_at changed -> REFUSED", _based, dict(_pkg(first_approved_at="2026-11-01T00:00:00.000Z")), False),
    ("F6 an existing first_approved_at removed -> REFUSED", _based, _pkg(), False),
    ("F7 first_approved_at added with the licence version changed -> REFUSED", _base, _pkg(first_approved_at="2026-11-10T12:00:00.000Z", licence_version="PA-GPIL-2027-01"), False),
    ("F8 first_approved_at added with the permission reference changed -> REFUSED", _base, _pkg(first_approved_at="2026-11-10T12:00:00.000Z", permission_ref="PA-PERM-other"), False),
]:
    check(name, _ok(a, b) is want, _b.instant_package_problems("g.json", a, b) if hasattr(_b, "instant_package_problems") else "")
check("F9 an existing first_approved_at unchanged -> OK", _ok(_based, _pkg(first_approved_at="2026-11-10T12:00:00.000Z")))

print("INSTANT BOUNDARY · %s — %d/%d" % ("OK" if all(results) else "FAIL", sum(results), len(results)))
sys.exit(0 if all(results) else 1)
