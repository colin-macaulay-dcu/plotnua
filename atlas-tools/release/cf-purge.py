#!/usr/bin/env python3
"""PlotNua · targeted Cloudflare cache purge between the Pages deployment and the live check (release automation).

    python3 atlas-tools/release/cf-purge.py <main before> <released commit> [--dry-run]

Why: plotnua.ie answers through Cloudflare, which caches HTML (max-age=600) and ignores query strings, so a page can
be served from the cache after its host has the new file. (Corrected 7 Dec 2026: the failure of "Release to production"
run 47706855231 first blamed on the cache was the plotnua-site Worker, which serves plotnua.ie since hosting migration A5,
never deploying the release; promote.sh now waits for the active host first, see worker-release-wait.py.)

What it purges, and nothing else: the PlotNua HTML pages that BOTH
  * changed between <main before> and <released commit> (git diff --name-only), AND
  * are compared byte for byte by the live check H5 for <released commit> (live_pages.h5_paths, shared with
    site-health.py),
as https://plotnua.ie/<path>, plus the page's own <link rel="canonical"> where that is a different plotnua.ie URL.
Unchanged pages, other files (sitemap, search index, assets) and pages H5 does not check are never purged. URLs are
sorted, without duplicates, and sent in batches of at most 30 (Cloudflare's purge-by-URL limit per request).
An automatic rollback is released through the same promote.sh, so it is purged the same way (same changed files).

It never decides a release. Exit 0 = purged, or nothing to purge; 3 = skipped (no token); 1 = the purge failed.
promote.sh records the outcome and ALWAYS runs the unchanged live check next: the byte comparison stays the authority,
and a failed check still rolls the release back.

Env: CLOUDFLARE_PURGE_TOKEN  a Cloudflare API token with Zone > Cache Purge on plotnua.ie only (GitHub secret
     PLOTNUA_CF_PURGE_TOKEN in the release-automation environment). It is sent only in the Authorization header of
     the purge request and never printed; any text that would contain it is redacted.
     CF_API_BASE, PLOTNUA_CF_ZONE_ID  overrides for the local proof (prove-cf-purge.py) only.
"""
import json, os, re, subprocess, sys, urllib.error, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from live_pages import SITE, h5_paths   # noqa: E402

ZONE = os.environ.get("PLOTNUA_CF_ZONE_ID") or "ba546b2d9e5dad4676feb3120fca5ebe"   # zone plotnua.ie (not a secret)
API = (os.environ.get("CF_API_BASE") or "https://api.cloudflare.com/client/v4").rstrip("/")
BATCH = 30
ROOT = os.getcwd()
SUM = os.environ.get("GITHUB_STEP_SUMMARY") or os.devnull


def say(line, summary=None):
    print(line)
    with open(SUM, "a", encoding="utf-8") as f:
        f.write((summary or ("- " + line)) + "\n")


def git(*a):
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True)


def canonical(commit, path):
    """The page's own canonical URL in that commit, if it is a plotnua.ie URL; else None."""
    src = git("show", "%s:%s" % (commit, path)).stdout
    m = re.search(r'<link rel="canonical" href="(https://plotnua\.ie/[^"#?]*)"', src)
    return m.group(1) if m else None


def select(before, after):
    """The URLs to purge, sorted and unique (see the module docstring)."""
    d = git("diff", "--name-only", before, after)
    if d.returncode != 0:
        raise SystemExit("cf-purge: cannot compare %s..%s" % (before[:7], after[:7]))
    changed = set(d.stdout.split())
    urls = set()
    for path in h5_paths(ROOT, after):
        if path in changed:
            urls.add("%s/%s" % (SITE, path))
            c = canonical(after, path)
            if c:
                urls.add(c)
    return sorted(urls)


def purge(urls, token):
    """POST purge_cache in batches; returns None on success, else a short reason (never containing the token)."""
    for i in range(0, len(urls), BATCH):
        body = json.dumps({"files": urls[i:i + BATCH]}).encode()
        req = urllib.request.Request("%s/zones/%s/purge_cache" % (API, ZONE), data=body, method="POST",
                                     headers={"Authorization": "Bearer " + token, "Content-Type": "application/json",
                                              "User-Agent": "PlotNua-release/1.0"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                code, raw = r.status, r.read()
        except urllib.error.HTTPError as e:
            code, raw = e.code, e.read()
        except Exception as e:                              # noqa: BLE001 - unreachable, timeout: reported, not raised
            return ("batch %d: %s" % (i // BATCH + 1, type(e).__name__)).replace(token, "***")
        try:
            j = json.loads(raw.decode("utf-8", "replace"))
        except ValueError:
            j = {}
        if code != 200 or j.get("success") is not True:
            errs = "; ".join("%s %s" % (e.get("code", ""), e.get("message", "")) for e in (j.get("errors") or [])[:3])
            return ("batch %d: HTTP %s %s" % (i // BATCH + 1, code, errs or "(no success)")).replace(token, "***").strip()
    return None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 2 or not all(re.fullmatch(r"[0-9a-f]{40}", a) for a in args):
        raise SystemExit("usage: cf-purge.py <main before, 40 hex> <released commit, 40 hex> [--dry-run]")
    before, after = args
    urls = select(before, after)
    if not urls:
        say("Cloudflare purge: no changed page is compared by the live check; nothing to purge")
        return 0
    for u in urls:
        print("  purge  " + u)
    if "--dry-run" in sys.argv:
        say("Cloudflare purge (dry run): %d URL(s) selected, nothing sent" % len(urls))
        return 0
    token = os.environ.get("CLOUDFLARE_PURGE_TOKEN") or ""
    if not token:
        say("Cloudflare purge SKIPPED: no CLOUDFLARE_PURGE_TOKEN; the live check may see cached pages",
            "- **Cloudflare purge skipped: no `PLOTNUA_CF_PURGE_TOKEN` secret in this environment.** The live check "
            "still decides; a cached page can fail it and roll the release back.")
        return 3
    why = purge(urls, token)
    if why:
        say("Cloudflare purge FAILED (%s); the live check still decides" % why,
            "- **Cloudflare purge failed** (%s). The live check still decides." % why)
        return 1
    say("Cloudflare purge: %d URL(s) purged" % len(urls),
        "- Cloudflare purge: %d URL(s) purged: %s" % (len(urls), ", ".join("`%s`" % u for u in urls)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
