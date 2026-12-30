#!/usr/bin/env python3
"""PlotNua · site and service health check (automation v1, 1 Nov 2026). Read-only: it never writes, posts an idea or
uses a secret. Used after every automatic deployment and on a schedule (.github/workflows/site-health.yml).

    python3 atlas-tools/release/site-health.py [--expect-commit SHA] [--json out.json]

Checks:
  H1  key public pages answer 200 and carry their landmark text;
  H2  pages that must not exist yet answer 404 (read from atlas-tools/release/flags.json: ideas.html until launched);
  H3  the PlotArt Studio and its pipeline sit behind Cloudflare Access (an anonymous request is redirected to sign-in);
  H4  public Workers refuse what they must refuse (GET 405; another site's origin 403; the Idea Board intake answers
      503 while flags say it is closed);
  H5  with --expect-commit: the live site serves the files of that commit (byte comparison of the checked pages).
Exit 0 = healthy. Prints one line per check and a summary; --json writes the results for the workflow.
"""
import hashlib, importlib.util, json, os, pathlib, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from live_pages import SITE, PAGES, REDIRECTS, h5_paths   # noqa: E402  (shared with cf-purge.py)

# The repository to read from: the current directory (the workflow's checkout), so the script can run from a trusted copy.
ROOT = pathlib.Path.cwd()
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
_want = arg("--expect-commit")
if _want:   # the switches of the commit being verified (a release may e.g. publish a page that was absent)
    FLAGS = json.loads(subprocess.run(["git", "show", "%s:atlas-tools/release/flags.json" % _want], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
else:
    FLAGS = json.loads((ROOT / "atlas-tools" / "release" / "flags.json").read_text(encoding="utf-8"))
STUDIO = "https://plotart-studio.colin-a41.workers.dev"
IDEAS = "https://plotnua-ideas.colin-a41.workers.dev/v1/ideas"
results = []
unreadable = False


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def fetch(url, method="GET", headers=None, data=None, follow=True):
    global unreadable
    url = url + (("&" if "?" in url else "?") + "h=%d" % time.time_ns() if method == "GET" else "")
    req = urllib.request.Request(url, method=method, data=data, headers={"User-Agent": "PlotNua-health/1.0 (+https://plotnua.ie)", **(headers or {})})
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    for attempt in range(3):
        print(f"  CHECK {method} {url.split('?', 1)[0]} (attempt {attempt + 1}/3)", flush=True)
        try:
            with opener.open(req, timeout=30) as r:
                return r.status, r.read(), dict(r.headers)
        except urllib.error.HTTPError as e:
            return e.code, e.read(), dict(e.headers)
        except Exception:                                   # noqa: BLE001 - network blip: retry, then report
            if attempt < 2:
                time.sleep(5)
    unreadable = True
    return 0, b"", {}


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": detail})
    print(("  PASS  " if ok else "  FAIL  ") + name + (("  · " + detail) if detail else ""), flush=True)


for path, mark in PAGES.items():
    s, body, _ = fetch(SITE + "/" + path)
    check("H1 /%s answers 200 with its landmark" % path, s == 200 and mark.encode() in body, "HTTP %s" % s)   # plotart/ follows the 301 after the cutover
for path, target in REDIRECTS.items():
    s, _, h = fetch(SITE + "/" + path, follow=False)
    loc = h.get("Location", h.get("location", ""))
    got, want = urllib.parse.urlsplit(loc), urllib.parse.urlsplit(SITE + target)
    ok = (s == 301 and got.scheme == want.scheme and got.netloc == want.netloc and
          got.path == want.path and got.fragment == want.fragment)
    check("H1 /%s redirects to the homepage Discovery gallery" % path, ok, "HTTP %s -> %s" % (s, loc or "-"))
for path in FLAGS.get("must_not_exist", []):
    s, _, _ = fetch(SITE + "/" + path)
    check("H2 /%s is not public yet" % path, s == 404, "HTTP %s" % s)
for path in ("/admin/ideas", "/api/pipeline/ideas"):
    s, _, h = fetch(STUDIO + path, follow=False)
    check("H3 Studio %s requires the Cloudflare Access sign-in" % path, s in (302, 303) and "cloudflareaccess.com" in h.get("Location", h.get("location", "")), "HTTP %s" % s)
s, _, _ = fetch(IDEAS)
check("H4 Idea Board intake refuses GET", s == 405, "HTTP %s" % s)
s, _, _ = fetch(IDEAS, "POST", {"Origin": "https://evil.example", "Content-Type": "application/json"}, b"{}")
check("H4 Idea Board intake refuses another site", s == 403, "HTTP %s" % s)
if FLAGS.get("ideas_submissions_open"):
    # open: plotnua.ie's origin reaches validation (a too-short idea is refused with a reason; nothing is stored)
    s, body, _ = fetch(IDEAS, "POST", {"Origin": "https://plotnua.ie", "Content-Type": "application/json"}, b'{"idea":"x"}')
    check("H4 Idea Board intake is open to plotnua.ie and validates (nothing stored)", s == 400 and b"at least 8 characters" in body, "HTTP %s" % s)
else:
    s, _, _ = fetch(IDEAS, "POST", {"Origin": "https://plotnua.ie", "Content-Type": "application/json"}, b'{"idea":"health check"}')
    check("H4 Idea Board intake is closed (flags: submissions not open)", s == 503, "HTTP %s" % s)
# H6 PlotArt's public address (domain migration R1). flags.json "plotart_address" says which state is approved:
#   "plotnua.ie" (default, until the cutover): plotnua.ie/plotart/ is served by GitHub Pages, never redirected;
#   "plotart.ie" (after the founder-approved cutover): plotnua.ie/plotart and /plotart/<path> answer exactly 301 to the
#   same path on https://plotart.ie (query kept), unrelated paths such as /plotart-x are NOT redirected, and plotart.ie
#   answers 200 with PlotArt. An unapproved redirect, or a missing one, fails the check (and so rolls the release back).
addr = FLAGS.get("plotart_address", "plotnua.ie")
s, _, h = fetch(SITE + "/plotart/", follow=False)
loc = h.get("Location", h.get("location", ""))
if addr == "plotnua.ie":
    check("H6 plotnua.ie/plotart/ is served here, not redirected (plotart_address: plotnua.ie)", s == 200, "HTTP %s %s" % (s, loc))
else:
    cases = {"/plotart/": "https://plotart.ie/", "/plotart": "https://plotart.ie",
             "/plotart/gallery/?utm_source=health": "https://plotart.ie/contemporary/?utm_source=health",
             "/plotart/artworks/": "https://plotart.ie/artworks/"}
    for path, target in cases.items():
        s, _, h = fetch(SITE + path, method="HEAD", follow=False)
        loc = h.get("Location", h.get("location", ""))
        check("H6 %s answers 301 to %s" % (path, target), s == 301 and loc.rstrip("/") == target.rstrip("/") and ("?" in target) == ("?" in loc), "HTTP %s -> %s" % (s, loc or "-"))
    s, _, h = fetch(SITE + "/plotart-health-probe.html", method="HEAD", follow=False)
    check("H6 an unrelated path beginning /plotart- is not redirected", s != 301 and "plotart.ie" not in h.get("Location", h.get("location", "")), "HTTP %s" % s)
    s, body, _ = fetch("https://plotart.ie/")
    check("H6 https://plotart.ie/ answers 200 with PlotArt", s == 200 and b"PlotArt" in body, "HTTP %s" % s)
want = arg("--expect-commit")
if want:
    paths = h5_paths(ROOT, want)
    rendered = None
    if FLAGS.get("plotnua_host") == "worker":
        try:
            spec = importlib.util.spec_from_file_location("rendered_h5", pathlib.Path(__file__).with_name("rendered-h5.py"))
            h5 = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(h5)
            rendered = h5.validate(pathlib.Path(os.environ["PN_H5_MANIFEST"]).read_bytes(), want, paths)
        except Exception as exc:
            print("H5 Worker expectations refused:", type(exc).__name__)
            sys.exit(1)
    for path in paths:
        if rendered is None:
            src = subprocess.run(["git", "show", "%s:%s" % (want, path)], cwd=ROOT, capture_output=True, check=True).stdout
            expected = {"sha256": hashlib.sha256(src).hexdigest(), "size": len(src)}
        else:
            expected = rendered[path]
        def matches(s, body):
            return s == 200 and len(body) == expected["size"] > 0 and hashlib.sha256(body).hexdigest() == expected["sha256"]
        live = b""
        for attempt in range(12):                           # GitHub Pages can take a few minutes to publish
            s, live, _ = fetch(SITE + "/" + path)
            if matches(s, live):
                break
            time.sleep(20)
        check("H5 /%s is the file from %s" % (path, want[:7]), matches(s, live),
              "live %s · commit %s" % (hashlib.sha256(live).hexdigest()[:12], expected["sha256"][:12]))
bad = [r for r in results if not r["ok"]]
print("\nSITE HEALTH · %s · %d checks, %d failed" % ("OK" if not bad else "FAIL", len(results), len(bad)))
if arg("--json"):
    pathlib.Path(arg("--json")).write_text(json.dumps({"ok": not bad, "results": results}, indent=2), encoding="utf-8")
# The trusted release caller opts into distinguishing a complete observed
# failure from an exception, deadline, missing artifact or unreadable network.
# Scheduled and manual consumers retain the existing 0/1 contract.
if bad and "--distinguish-unresolved" in sys.argv:
    sys.exit(21 if unreadable else 20)
sys.exit(1 if bad else 0)
