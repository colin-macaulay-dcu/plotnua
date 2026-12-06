#!/usr/bin/env python3
"""Proof of cf-purge.py: URL selection and ordering, unchanged-page exclusion and purge failure handling, against a
throw-away git repository and a local stand-in for the Cloudflare API. Never calls the real API, never purges anything.
    python3 atlas-tools/release/prove-cf-purge.py
Also replays the regression case, "Release to production" run 47706855231 (2eb272c..587e32f) and its automatic rollback
(587e32f..5d9f538), from this repository's history when those commits are present (selection only, --dry-run).
"""
import json, os, socket, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, HTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "cf-purge.py")
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
TOKEN = "cfpt_SECRET_SENTINEL_0123456789"
ZONE = "zone-under-test"
STATE = {"mode": "ok", "requests": []}
fails = 0


def ok(label, cond):
    global fails
    print(("  PASS  " if cond else "  FAIL  ") + label); fails += 0 if cond else 1


class API(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        STATE["requests"].append({"path": self.path, "auth": self.headers.get("Authorization"), "files": body.get("files")})
        mode, n = STATE["mode"], len(STATE["requests"])
        if mode == "ok" or (mode == "fail-second" and n == 1):
            code, out = 200, json.dumps({"success": True, "errors": [], "result": {"id": "x"}}).encode()
        elif mode in ("denied", "fail-second"):
            code, out = 403, json.dumps({"success": False, "errors": [{"code": 10000, "message": "Authentication error"}]}).encode()
        elif mode == "echo-token":   # a hostile or broken API that reflects the credential back in its error
            code, out = 400, json.dumps({"success": False, "errors": [{"code": 1, "message": "bad " + str(self.headers.get("Authorization"))}]}).encode()
        elif mode == "not-json":
            code, out = 502, b"<html>Bad gateway</html>"
        else:   # "unsuccessful": HTTP 200 but success false
            code, out = 200, json.dumps({"success": False, "errors": []}).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(out)


srv = HTTPServer(("127.0.0.1", 0), API)
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d/client/v4" % srv.server_port
with socket.socket() as s:            # a port with nothing listening, for the "unreachable" case
    s.bind(("127.0.0.1", 0)); DEAD = "http://127.0.0.1:%d/client/v4" % s.getsockname()[1]

T = tempfile.mkdtemp()
SUM = os.path.join(T, "summary.md")


def g(*a):
    return subprocess.run(["git", *a], cwd=T, capture_output=True, text=True, check=True).stdout.strip()


def page(path, text, canonical=None):
    full = os.path.join(T, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    c = canonical if canonical is not None else "https://plotnua.ie/" + path
    open(full, "w").write('<!DOCTYPE html>\n<link rel="canonical" href="%s">\n<p>%s</p>\n' % (c, text))


def run(before, after, *extra, token=TOKEN, api=BASE, mode="ok"):
    STATE["mode"], STATE["requests"] = mode, []
    open(SUM, "w").close()
    env = {k: v for k, v in os.environ.items() if k not in ("CLOUDFLARE_PURGE_TOKEN",)}
    env.update(CF_API_BASE=api, PLOTNUA_CF_ZONE_ID=ZONE, GITHUB_STEP_SUMMARY=SUM)
    if token is not None:
        env["CLOUDFLARE_PURGE_TOKEN"] = token
    p = subprocess.run([sys.executable, SCRIPT, before, after, *extra], cwd=T, capture_output=True, text=True, env=env)
    out = p.stdout + p.stderr + open(SUM).read()
    return p.returncode, out, [f for r in STATE["requests"] for f in (r["files"] or [])]


# ---- a throw-away site: before = A, after = B
g("init", "-q"); g("config", "user.name", "t"); g("config", "user.email", "t@t")
for p in ["discovery-alpha.html", "discovery-beta.html", "discovery-gamma.html", "discovery-gone.html", "contact.html",
          "privacy.html", "about.html", "sitemap.xml", "search-index-v1.json", "sub/discovery-nested.html"]:
    page(p, "v1") if p.endswith(".html") else open(os.path.join(T, p), "w").write("v1\n")
page("discoveries.html", "v1", canonical="https://plotnua.ie/discoveries")          # canonical differs from the path
g("add", "-A"); g("commit", "-qm", "A"); A = g("rev-parse", "HEAD")
page("discovery-gamma.html", "v2"); page("discovery-alpha.html", "v2"); page("contact.html", "v2")   # changed, checked
page("discoveries.html", "v2", canonical="https://plotnua.ie/discoveries")
page("about.html", "v2")                                    # changed, but the live check does not compare it
page("sub/discovery-nested.html", "v2")                     # changed, not a top-level Discovery page
open(os.path.join(T, "sitemap.xml"), "w").write("v2\n"); open(os.path.join(T, "search-index-v1.json"), "w").write("v2\n")
os.remove(os.path.join(T, "discovery-gone.html"))           # removed: the live check no longer compares it
g("add", "-A"); g("commit", "-qm", "B"); B = g("rev-parse", "HEAD")
WANT = ["https://plotnua.ie/contact.html", "https://plotnua.ie/discoveries", "https://plotnua.ie/discoveries.html",
        "https://plotnua.ie/discovery-alpha.html", "https://plotnua.ie/discovery-gamma.html"]

print("URL selection and ordering")
rc, out, sent = run(A, B)
ok("exactly the changed pages the live check compares, plus a differing canonical, are purged", rc == 0 and sorted(sent) == WANT)
ok("URLs are sent in sorted order, without duplicates", sent == WANT and len(set(sent)) == len(sent))
ok("one request, to the plotnua.ie zone's purge_cache, with a Bearer token",
   len(STATE["requests"]) == 1 and STATE["requests"][0]["path"] == "/client/v4/zones/%s/purge_cache" % ZONE and STATE["requests"][0]["auth"] == "Bearer " + TOKEN)
for x, why in [("discovery-beta.html", "an unchanged Discovery page"), ("privacy.html", "an unchanged key page"),
               ("about.html", "a changed page the live check does not compare"), ("sitemap.xml", "the sitemap"),
               ("search-index-v1.json", "the search index"), ("discovery-gone.html", "a removed page"),
               ("discovery-nested.html", "a nested file named like a Discovery")]:
    ok("never purged: %s (%s)" % (x, why), not any(u.endswith("/" + x) for u in sent))
rc, out, sent = run(A, B, "--dry-run")
ok("--dry-run selects the same URLs and sends nothing", rc == 0 and not STATE["requests"] and all(("purge  " + u) in out for u in WANT))
rc, out, sent = run(A, A)
ok("no change: nothing to purge, no request, exit 0", rc == 0 and not STATE["requests"] and "nothing to purge" in out)
g("checkout", "-q", "-b", "assets-only", B); open(os.path.join(T, "sitemap.xml"), "w").write("v3\n"); g("commit", "-qam", "C"); C = g("rev-parse", "HEAD")
rc, out, sent = run(B, C)
ok("a release changing only non-checked files purges nothing", rc == 0 and not STATE["requests"])
g("checkout", "-q", "-b", "many", B)
for i in range(35):
    page("discovery-p%02d.html" % i, "v1")
g("add", "-A"); g("commit", "-qm", "D"); D = g("rev-parse", "HEAD")
rc, out, sent = run(B, D)
ok("more than 30 URLs are split into batches of at most 30 (35 -> 30 + 5), in order",
   rc == 0 and [len(r["files"]) for r in STATE["requests"]] == [30, 5] and sent == sorted(sent) and len(sent) == 35)
rb_rc, rb_out, rb_sent = run(D, B)
ok("the rollback of a release that ADDED pages purges none of them (they are gone; its live check no longer compares them)",
   rb_rc == 0 and not STATE["requests"])
rc, out, sent = run(B, A)
ok("the rollback of A..B purges the pages A..B changed that are still checked", rc == 0 and sorted(sent) == sorted(
   ["https://plotnua.ie/contact.html", "https://plotnua.ie/discoveries", "https://plotnua.ie/discoveries.html",
    "https://plotnua.ie/discovery-alpha.html", "https://plotnua.ie/discovery-gamma.html", "https://plotnua.ie/discovery-gone.html"]))

print("failure handling (never fatal to the release: promote.sh runs the live check whatever the exit)")
rc, out, sent = run(A, B, token=None)
ok("no token: skipped with exit 3, nothing sent, the summary says the live check decides",
   rc == 3 and not STATE["requests"] and "SKIPPED" in out and "PLOTNUA_CF_PURGE_TOKEN" in out)
for mode, label in [("denied", "an API refusal (403)"), ("unsuccessful", "HTTP 200 with success false"),
                    ("not-json", "a non-JSON error page (502)"), ("fail-second", "a failure in the second batch")]:
    rc, out, sent = run(A if mode != "fail-second" else B, B if mode != "fail-second" else D, mode=mode)
    ok("%s: exit 1, reported as FAILED" % label, rc == 1 and "FAILED" in out)
rc, out, sent = run(A, B, mode="denied")
ok("the refusal's Cloudflare error code is reported", "10000" in out)
rc, out, sent = run(A, B, api=DEAD)
ok("Cloudflare unreachable: exit 1, reported, no traceback", rc == 1 and "FAILED" in out and "Traceback" not in out)
rc, out, sent = run(A, B, mode="echo-token")
ok("an error that echoes the credential is redacted", rc == 1 and TOKEN not in out and "***" in out)
leak = []
for mode in ("ok", "denied", "unsuccessful", "not-json"):
    rc, out, sent = run(A, B, mode=mode)
    leak += [mode] if TOKEN in out else []
ok("the token never appears in output or the run summary, in any outcome", not leak)
STATE["requests"] = []
p = subprocess.run([sys.executable, SCRIPT, "abc", B], cwd=T, capture_output=True, text=True,
                   env={**os.environ, "CLOUDFLARE_PURGE_TOKEN": TOKEN, "CF_API_BASE": BASE, "GITHUB_STEP_SUMMARY": os.devnull})
ok("a malformed commit id is refused before anything is read or sent", p.returncode != 0 and "usage" in p.stdout + p.stderr and not STATE["requests"])

print("regression case: Release to production run 47706855231")
have = subprocess.run(["git", "cat-file", "-e", "5d9f538f^{commit}"], cwd=REPO, capture_output=True).returncode == 0
if have:
    full = lambda r: subprocess.run(["git", "rev-parse", r], cwd=REPO, capture_output=True, text=True).stdout.strip()
    R47 = ["https://plotnua.ie/discovery-hidden-cars.html", "https://plotnua.ie/discovery-the-borrowed-garden.html",
           "https://plotnua.ie/discovery-the-resourceful-garden.html", "https://plotnua.ie/discovery-underground-swimming-pool.html"]
    for a, b, label in [("2eb272c", "587e32f", "the release 2eb272c..587e32f"), ("587e32f", "5d9f538", "its rollback 587e32f..5d9f538")]:
        p = subprocess.run([sys.executable, SCRIPT, full(a), full(b), "--dry-run"], cwd=REPO, capture_output=True, text=True,
                           env={**os.environ, "GITHUB_STEP_SUMMARY": os.devnull})
        got = [l.split()[-1] for l in p.stdout.splitlines() if l.startswith("  purge  ")]
        ok("%s selects exactly the four pages whose H5 failed, in order (not the noticeboard, sitemap or index)" % label, p.returncode == 0 and got == R47)
else:
    print("  SKIP  the regression commits are not in this checkout (shallow clone)")

srv.shutdown()
print("\nCF PURGE PROOF · %s · %d failed" % ("OK" if not fails else "FAIL", fails))
sys.exit(1 if fails else 0)
