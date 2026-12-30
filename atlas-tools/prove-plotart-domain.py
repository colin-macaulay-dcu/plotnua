#!/usr/bin/env python3
"""Live checks for the PlotArt domain migration (R1, prepared 26 Nov 2026). Read-only: GET/HEAD and DNS lookups only.

  site      every PlotArt page and file of plotart/ answers 200 at <base>/<path>; pages carry the plotart.ie canonical;
            --indexing noindex|index checks the X-Robots-Tag header (testing vs after cutover); retired artist and
            gallery addresses (worker/plotart-site/redirects.json) must answer exactly the Worker's 301 (or 302) instead
  redirects every https://plotnua.ie/plotart/<path> answers 301 with Location https://plotart.ie/<path>, query kept
  plotnua   PlotNua itself is unaffected: its own pages answer 200 from https://plotnua.ie (not redirected)
  dns       plotnua.ie mail and verification records still match the inventory taken on 26 Nov 2026

Usage: python3 atlas-tools/prove-plotart-domain.py <repo-root> site --base https://plotart-site.colin-a41.workers.dev --indexing noindex
Exit status 1 on any failure; prints one line per failure and a summary.
"""
import argparse, concurrent.futures as cf, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

UA = {"User-Agent": "PlotArt-domain-check/1"}
INVENTORY = {   # plotnua.ie, public DNS, 26 Nov 2026 (dns.google). Must survive the nameserver move unchanged.
    ("plotnua.ie", "MX"): ["1 smtp.google.com."],
    ("plotnua.ie", "TXT"): ["v=spf1 include:_spf.google.com ~all",
                            "google-site-verification=F60i8FgB6hqKHjPYaNx8eIbbFziRC1Ro3omIcUm2LsE",
                            "pinterest-site-verification=43734d093eca5e544e28b40564868371"],
    ("_dmarc.plotnua.ie", "TXT"): ["v=DMARC1; p=none; rua=mailto:hello@plotnua.ie; fo=1"],
    ("google._domainkey.plotnua.ie", "TXT"): ["v=DKIM1;k=rsa;p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyMZASa42wLEp1dfJimOzoguB3Z9NNWEU6SwOCocr/BoLeadq8+c+KUb5sBLXrmBZ2jus+0zXEpMJzlBaGdzGbmMxwMIEN1Ji9wcLZhsjQBwNikQ9XQaAyzHXGJxPI1zIXdxInoRhuCqyBHbV7PAcNZsdSNG8bupyf5+1awTtH9bfyWVnEiRfUKh+UuGNmf2hd9k2meAzChXdffuke8jZZ/DeHzAukxh/USENKN11mpkj924mNsBImha/obukzVn3jLyAumKXNXZM6jwQQhWij1OLBeQASG2/16W/cQerNUu6HLGjs698ULSW8wufoLVIA0pgrHIfEOLGeY+N/wz+YQIDAQAB"],
    ("www.plotnua.ie", "CNAME"): ["colin-macaulay-dcu.github.io."],
    # Resend (transactional email: enquiry relay, Studio, checkout), as listed in the Resend dashboard, 27 Nov 2026
    ("resend._domainkey.plotnua.ie", "TXT"): ["p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCqy4niKGHDMp6yeXTa7PU/GcOyJUqO1XwfotJxjGOQnIxQyJ//yZ046jp1xWhAPTroWfvtV6MAFdz/FMSQHY9eHxKQClbmSCR6D1giGjG5sbgvzZiHOwVuMkxJKi47LWn+GoH2NpM41w+Wx0EsO59C77r9r3HvWYuzVK/btxysSQIDAQAB"],
    ("send.plotnua.ie", "CNAME"): ["send.forge.rmta.net."],
    ("rsend.plotnua.ie", "CNAME"): ["rsend-euw1.forge.rmta.net."],
}
PLOTNUA_PAGES = ["", "privacy.html", "terms.html", "contact.html", "about.html",
                 "cookie-policy.html", "discovery-a-home-for-art.html", "sitemap.xml", "robots.txt"]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


OPEN = urllib.request.build_opener(NoRedirect)


def fetch(url, method="GET", fresh=False, timeout=30):
    headers = dict(UA)
    if fresh:
        headers["Cache-Control"] = "no-cache"
    req = urllib.request.Request(url, method=method, headers=headers)
    try:
        with OPEN.open(req, timeout=timeout) as r:
            return r.status, dict(r.headers), r.read() if method == "GET" else b""
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), b""
    except Exception as e:                              # network failure counts as a failure, with its reason
        return 0, {"error": str(e)}, b""


def retired_paths(root):
    """{old public path: new public path} for the retired artist addresses (worker/plotart-site/redirects.json, 30 Nov
    2026): the old address answers with a 301 on plotart.ie (and, after the cutover, in one hop from plotnua.ie)."""
    sys.path.insert(0, os.path.join(root, "atlas-tools"))
    import plotart_redirects as RD
    out = {}
    for e in RD.entries():
        out["artists/%s/" % e["from"]] = "artists/%s/" % e["to"]
        for pg in e.get("pages", []):
            if pg != "index.html":
                out["artists/%s/%s" % (e["from"], pg)] = "artists/%s/%s" % (e["to"], pg)
    return out


def retired_galleries(root):
    """{old public path: (new public path, status)} for the retired GALLERY addresses (redirects.json "galleries", SEO
    Phase 2, founder approval 1 Dec 2026), exactly as the Worker's retiredGallery() answers them: one 301 to /<to>/, or,
    for an entry with while_in_preparation whose gallery's launch switch is not 'open', a temporary 302 to that page."""
    with open(os.path.join(root, "worker", "plotart-site", "redirects.json"), encoding="utf-8") as f:
        galleries = json.load(f).get("galleries", [])
    with open(os.path.join(root, "atlas-tools", "release", "plotart-launch-switches.json"), encoding="utf-8") as f:
        launch = json.load(f)
    out = {}
    # Contemporary keeps gallery/index.html as its governed publishing source, but that former public address now
    # answers with the same permanent redirect as the retired gallery names below.
    out["gallery/"] = ("contemporary/", 301)
    for e in galleries:
        if e.get("while_in_preparation") and launch.get(e["to"] + "_gallery_state") != "open":
            out[e["from"] + "/"] = (e["while_in_preparation"] + "/", 302)
        else:
            out[e["from"] + "/"] = (e["to"] + "/", 301)
    return out


def paths(root):
    out = []
    src = os.path.join(root, "plotart")
    gone = retired_paths(root)
    for d, _, names in os.walk(src):
        for n in names:
            rel = os.path.relpath(os.path.join(d, n), src).replace(os.sep, "/")
            p = rel[: -len("index.html")] if rel.endswith("index.html") else rel
            if p not in gone:
                out.append(p)
    return sorted(out)


def run(jobs):
    with cf.ThreadPoolExecutor(12) as ex:
        return [f for f in ex.map(lambda j: j(), jobs) if f]


def site(root, base, indexing):
    base = base.rstrip("/")

    def job(p):
        def check():
            method = "GET" if p == "" or p.endswith((".html", "/")) else "HEAD"
            s, h, body = fetch(f"{base}/{p}", method)
            if s != 200:
                return f"{s} {base}/{p}"
            tag = {k.lower(): v for k, v in h.items()}.get("x-robots-tag", "")
            if indexing == "noindex" and "noindex" not in tag:
                return f"not noindexed: /{p}"
            if indexing == "index" and "noindex" in tag:
                return f"still noindexed: /{p}"
            if method == "GET" and p.endswith((".html", "/")) or p == "":
                m = re.search(rb'<link rel="canonical" href="([^"]+)"', body)
                if m and not m.group(1).decode().startswith("https://plotart.ie/"):
                    return f"canonical not on plotart.ie: /{p} -> {m.group(1).decode()}"
                if b"plotnua.ie/plotart" in body:
                    return f"old address in page: /{p}"
        return check
    def moved(old, new, status=301):
        def check():
            s, h, _ = fetch(f"{base}/{old}?utm_source=check", "HEAD")
            loc = {k.lower(): v for k, v in h.items()}.get("location", "")
            if s != status or loc != f"{base}/{new}?utm_source=check":
                return f"retired address: {s} {base}/{old} -> {loc or '-'} (expected {status} to /{new})"
        return check
    galleries = retired_galleries(root)
    # a retired gallery's old page stays in plotart/ for plotnua.ie's redirect check, but plotart.ie answers it with the
    # Worker's redirect: check that redirect exactly, for every form of the address, instead of a 200
    ps = [p for p in paths(root) if p not in galleries and not any(p == o + "index.html" for o in galleries)]
    forms = [(o + suffix, n, st) for o, (n, st) in galleries.items() for suffix in ("", "index.html")] + \
            [(o[:-1], n, st) for o, (n, st) in galleries.items()]
    return ps, run([job(p) for p in ps] + [moved(o, n) for o, n in sorted(retired_paths(root).items())]
                   + [moved(o, n, st) for o, n, st in sorted(forms)])


# Cloudflare may briefly return 404 from its new asset store just after a successful upload.
# Never retry missing pages, redirects, header errors, old assets, or other status codes.
NEW_IMAGE = re.compile(r"artists/[a-z0-9-]+/img/[a-z0-9-]+\.(?:webp|jpe?g|png|avif)")

def new_artist_images(root, before):
    if not re.fullmatch(r"[0-9a-f]{40}", before or "") or before == "0" * 40:
        return set()
    # The deploy checkout is shallow. Fetch its immutable previous revision only after a retry is needed.
    try:
        exists = subprocess.run(["git", "cat-file", "-e", before + "^{commit}"], cwd=root,
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
        if exists.returncode:
            subprocess.run(["git", "fetch", "--no-tags", "--depth=1", "origin", before], cwd=root,
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
        raw = subprocess.check_output(["git", "diff", "--name-only", "--diff-filter=A", "-z",
                                       before, "HEAD", "--", "plotart/artists/"], cwd=root, timeout=15)
    except (OSError, subprocess.SubprocessError):
        return set()  # fail closed: without an exact previous revision, no retry is authorised
    return {p[len("plotart/"):] for p in raw.decode("utf-8", errors="replace").split("\0")
            if p.startswith("plotart/") and NEW_IMAGE.fullmatch(p[len("plotart/"):])}

def previous_live_sha(api, current_run, current_sha=None):
    """Find this serial deploy workflow's previous proven production version. Never trust a failed push's SHA.

    `api` serves authenticated GitHub Actions metadata for the exact current repo and workflow. Missing or
    ambiguous evidence disables retries rather than allowing a possibly old asset through the exception.
    """
    runs = api("actions/workflows/plotart-site-deploy.yml/runs?branch=main&per_page=50").get("workflow_runs", [])
    ids = [r.get("id") for r in runs]
    if ids.count(current_run) != 1:
        return ""
    current = runs[ids.index(current_run)]
    if (current.get("head_branch") != "main" or current.get("status") != "in_progress" or
            (current_sha is not None and current.get("head_sha") != current_sha)):
        return ""
    for r in runs[ids.index(current_run) + 1:]:
        if r.get("head_branch") != "main" or r.get("status") != "completed" or not r.get("id"):
            return ""
        jobs = api(f"actions/runs/{r['id']}/jobs?per_page=100")
        if jobs.get("total_count") != len(jobs.get("jobs", [])):
            return ""
        deploys = [j for j in jobs["jobs"] if j.get("name") == "deploy"]
        if len(deploys) != 1:
            return ""
        job = deploys[0]
        if job.get("status") != "completed":
            return ""
        steps = {x.get("name"): x.get("conclusion") for x in job.get("steps", [])}
        deploy = steps.get("Deploy")
        live = steps.get("Live check (every PlotArt address on the Worker)")
        rollback = steps.get("Automatic rollback (live check failed)")
        if job.get("conclusion") == "skipped" and deploy in (None, "skipped") and live in (None, "skipped"):
            continue  # manual verify or disabled deploy; no production action
        if deploy == "skipped" and live in (None, "skipped") and rollback in (None, "skipped"):
            continue  # build/privacy failed before the deploy step began
        if deploy == "success" and live == "success" and rollback == "skipped" and job.get("conclusion") == "success":
            sha = r.get("head_sha", "")
            return sha if re.fullmatch(r"[0-9a-f]{40}", sha) else ""
        if deploy == "success" and live == "failure" and rollback == "success":
            continue  # rollback success is the proof that this run did not change the previous live version
        return ""  # interrupted deploy, unknown version, failed rollback, or incomplete job: no exemption
    return ""

def github_live_baseline():
    repo, run, sha, ref, workflow, token = (os.environ.get(k, "") for k in ("GITHUB_REPOSITORY", "GITHUB_RUN_ID",
        "GITHUB_SHA", "GITHUB_REF", "GITHUB_WORKFLOW_REF", "GH_TOKEN"))
    if (not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo) or not run.isdigit() or not token or
            not re.fullmatch(r"[0-9a-f]{40}", sha) or ref != "refs/heads/main" or
            workflow != repo + "/.github/workflows/plotart-site-deploy.yml@refs/heads/main"):
        return ""
    def api(path):
        req = urllib.request.Request(f"https://api.github.com/repos/{repo}/{path}", headers={
            "Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "User-Agent": "PlotArt-domain-check/1"})
        with OPEN.open(req, timeout=10) as response:
            return json.load(response)
    try:
        return previous_live_sha(api, int(run), sha)
    except (OSError, ValueError, TypeError, KeyError, AttributeError):
        return ""

def site_after_deploy(root, base, indexing, before, *, delays=(10, 20, 40), pause=time.sleep):
    # Run every accepted check first, without a fixed delay. No failure means no additional calls or wait.
    items, fails = site(root, base, indexing)
    if not fails or not before:
        return items, fails
    base = base.rstrip("/")
    prefix = f"404 {base}/"
    paths = [f[len(prefix):] for f in fails if f.startswith(prefix)]
    if len(paths) != len(fails) or not all(NEW_IMAGE.fullmatch(p) for p in paths):
        return items, fails
    if not set(paths) <= new_artist_images(root, before):
        return items, fails
    # Check exact source bytes, not just 200 or an image-looking body. These images are copied unmodified
    # by plotart_site_build.py. A 200 fallback page, corrupted data, or wrong noindex policy never passes.
    expected = {}
    try:
        for p in paths:
            with open(os.path.join(root, "plotart", p), "rb") as f:
                expected[p] = hashlib.sha256(f.read()).digest()
    except OSError:
        return items, fails
    pending = list(dict.fromkeys(paths))
    deadline = time.monotonic() + 120
    for delay in delays:
        if time.monotonic() + delay >= deadline:
            return items, fails
        print(f"RETRY: {len(pending)} newly added image 404s; waiting {delay}s", flush=True)
        pause(delay)
        def probe(p):
            budget = deadline - time.monotonic()
            if budget <= 0:
                return p, 0, {}, b""
            return (p, *fetch(f"{base}/{p}?pn_asset_probe={time.time_ns()}", "GET", fresh=True,
                              timeout=min(budget, 10)))
        remaining = []
        with cf.ThreadPoolExecutor(12) as ex:
            responses = list(ex.map(probe, pending))
        for p, status, headers, body in responses:
            if status == 404:
                remaining.append(p)
                continue
            tag = {k.lower(): v for k, v in headers.items()}.get("x-robots-tag", "")
            if (status != 200 or hashlib.sha256(body).digest() != expected[p] or
                    (indexing == "noindex" and "noindex" not in tag) or
                    (indexing == "index" and "noindex" in tag)):
                print(f"RETRY FAILED: invalid image response {status} /{p}", flush=True)
                return items, fails
        pending = remaining
        if not pending:
            # Never replace the original full proof by a green retry probe. All ordinary checks rerun.
            print("RETRY: exact image bytes verified; repeating the complete live check", flush=True)
            return site(root, base, indexing)
    return items, fails

def redirects(root):
    def job(p):
        def check():
            s, h, _ = fetch(f"https://plotnua.ie/plotart/{p}", "HEAD")
            loc = {k.lower(): v for k, v in h.items()}.get("location", "")
            want = f"https://plotart.ie/{gone.get(p, p)}"          # a retired artist address goes straight to the new one
            if s != 301 or loc != want:
                return f"{s} https://plotnua.ie/plotart/{p} -> {loc or '-'}"
        return check
    gone = retired_paths(root)
    ps = paths(root) + sorted(gone)
    fails = run([job(p) for p in ps])
    s, h, _ = fetch("https://plotnua.ie/plotart/gallery/?utm_source=check", "HEAD")
    if {k.lower(): v for k, v in h.items()}.get("location") != "https://plotart.ie/contemporary/?utm_source=check":
        fails.append("former gallery address does not move to Contemporary in one hop with its query string")
    s, h, _ = fetch("https://plotnua.ie/plotart", "HEAD")
    if s != 301 or {k.lower(): v for k, v in h.items()}.get("location") not in ("https://plotart.ie/", "https://plotart.ie"):
        fails.append(f"{s} https://plotnua.ie/plotart (no slash)")
    # www, and a query on a deep artwork page
    s, h, _ = fetch("https://www.plotnua.ie/plotart/artworks/?sort=new", "HEAD")
    loc = {k.lower(): v for k, v in h.items()}.get("location", "")
    if not (s == 301 and loc == "https://plotart.ie/artworks/?sort=new"):
        fails.append(f"www: {s} -> {loc or '-'}")
    # the rule must match ONLY /plotart and /plotart/...: PlotNua's own pages, and look-alike paths, are never redirected
    for path in ("", "discoveries.html", "discovery-a-home-for-art.html", "privacy.html", "plotart-x.html", "plotartist/", "plotart.html"):
        s, h, _ = fetch(f"https://plotnua.ie/{path}", "HEAD")
        loc = {k.lower(): v for k, v in h.items()}.get("location", "")
        if "plotart.ie" in loc:
            fails.append(f"unrelated path redirected: /{path} -> {loc}")
    return ps, fails


def plotnua(root):
    def job(p):
        def check():
            s, _, _ = fetch(f"https://plotnua.ie/{p}", "GET")
            return None if s == 200 else f"{s} https://plotnua.ie/{p}"
        return check
    sys.path.insert(0, os.path.join(root, "atlas-tools", "release"))
    from live_pages import REDIRECTS

    def moved(p, target):
        def check():
            s, h, _ = fetch(f"https://plotnua.ie/{p}?from=domain-check", "HEAD")
            loc = {k.lower(): v for k, v in h.items()}.get("location", "")
            u = urllib.parse.urlsplit("https://plotnua.ie" + target)
            want = urllib.parse.urlunsplit((u.scheme, u.netloc, u.path, "from=domain-check", u.fragment))
            return None if s == 301 and loc == want else f"{s} https://plotnua.ie/{p} -> {loc or '-'}"
        return check

    items = PLOTNUA_PAGES + sorted(REDIRECTS)
    return items, run([job(p) for p in PLOTNUA_PAGES] + [moved(p, target) for p, target in REDIRECTS.items()])


def dns():
    fails = []
    types = {"MX": 15, "TXT": 16, "CNAME": 5}
    for (name, t), want in INVENTORY.items():
        s, _, body = fetch(f"https://dns.google/resolve?name={name}&type={t}")
        try:
            got = sorted(a["data"].strip('"') for a in json.loads(body).get("Answer", []) if a["type"] == types[t])
        except Exception:
            got = []
        if t == "TXT":
            got = [g.replace('" "', "") for g in got]
        missing = [w for w in want if w not in got]
        if missing:
            fails.append(f"{name} {t}: missing {[m[:40] for m in missing]}")
    return list(INVENTORY), fails


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("check", choices=("site", "redirects", "plotnua", "dns"))
    ap.add_argument("--base", default="https://plotart.ie")
    ap.add_argument("--indexing", choices=("noindex", "index", "any"), default="any")
    ap.add_argument("--retry-new-image-base", default="", help="previous exact revision; bounded retries only for newly added artist-image 404s")
    ap.add_argument("--print-live-baseline", action="store_true", help="before deployment, print the previous proven live commit (or empty)")
    a = ap.parse_args()
    if a.print_live_baseline:
        print(github_live_baseline())
        return
    if a.check == "site":
        items, fails = site_after_deploy(a.root, a.base, a.indexing, a.retry_new_image_base)
    elif a.check == "redirects":
        items, fails = redirects(a.root)
    elif a.check == "plotnua":
        items, fails = plotnua(a.root)
    else:
        items, fails = dns()
    for f in fails[:200]:
        print("FAIL ", f)
    print(f"{a.check}: {len(items)} checked, {len(fails)} failed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
