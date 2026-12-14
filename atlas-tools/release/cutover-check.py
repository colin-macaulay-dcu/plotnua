#!/usr/bin/env python3
"""PlotNua · nameserver cutover checks (hosting migration A3, prepared 27 Nov 2026). READ-ONLY: it sends no email,
submits no form, takes no payment and uses no secret.

    python3 atlas-tools/release/cutover-check.py baseline --dist <plotnua build dir> --out baseline.json
    python3 atlas-tools/release/cutover-check.py compare  --dist <plotnua build dir> --baseline baseline.json [--out after.json]

`baseline` is run before the nameserver change, `compare` after it, and again later. A3 moves DNS only: every record stays
DNS only and keeps pointing at GitHub Pages, so apart from which nameservers answer, NOTHING a visitor or mail server
sees may change. `compare` therefore fails on any difference except the expected ones (the delegation, and TLS
certificate renewal dates), and on any absolute check that fails in either run.

Sections (each line is one check):
  D   DNS: every record of the zone, answered through two public resolvers, equals the reconciled inventory
      (Google Workspace MX/SPF/DKIM/DMARC, Resend DKIM + send + rsend, GitHub Pages A/www, verification TXT);
      which nameservers answer is recorded (informational: it is what A3 changes).
  W   PlotNua website: every file of the publication build answers on https://plotnua.ie with the same status and the
      same bytes as before (all existing URLs, pages and assets). A file that changed is accepted only when it is now
      byte-identical to the current build (--dist built from main at compare time), i.e. a release published meanwhile.
TLS observations are only meaningful from an unproxied network: run it from GitHub Actions (cutover-check.yml).
  R   TLS and redirects: valid certificates for plotnua.ie, www.plotnua.ie, plotart.ie, www.plotart.ie (issuer and
      names recorded; dates informational); http -> https and www -> apex redirects unchanged.
  S   SEO and indexing: robots.txt and sitemap.xml unchanged; no noindex header or meta on PlotNua pages; canonicals of
      key pages unchanged; plotart.ie keeps its approved indexing state (robots, X-Robots-Tag).
  P   PlotArt and Studio: plotart.ie key pages answer and are unchanged; Studio and its pipeline still sit behind
      Cloudflare Access; the existing site health checks (atlas-tools/release/site-health.py) pass.
  F   Forms, checkout and integrations: every Worker endpoint the pages call (enquiry relay, checkout, basket, Studio,
      registers, geocode, permission, ideas) answers without a server error and with the same status as before.
  M   Maps: the Google Maps key and the Cesium token on Your Plot are unchanged; the Maps JavaScript API serves the key
      for plotnua.ie; Cesium ion accepts the token.
Judging differences (29 Nov 2026): `compare` fails only on UNEXPECTED differences. A difference is explained, listed
in the run summary and does not fail the run, only when it is (a) a plotnua.ie file, sitemap, robots.txt or file count
that now equals the current build of main exactly; (b) a plotart.ie page that now equals, byte for byte, the rebuild of
an authorised plotart.ie release (a successful "deploy" job of plotart-site-deploy.yml on main, found and rebuilt by
authorised-releases.py and passed as --plotart-releases); or (c) an observation that now has EXACTLY the value recorded
for it in governance/cutover-approved-changes.json. Anything else, including any other value, fails as before.
`reclassify --baseline b.json --after a.json --dist <dir> [--plotart-releases r.json]` re-judges a finished run offline.
Email DELIVERY is not sent from here: the founder's two test messages (hello@ in and out) and one Resend relay test
are listed in the A3 runbook (worker/CUTOVER-SEQUENCE.md) and checked by hand.
"""
import concurrent.futures as cf, hashlib, json, os, re, ssl, socket, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ZONE = "plotnua.ie"
UA = {"User-Agent": "PlotNua-cutover-check/1.0 (+https://plotnua.ie)"}
EXPECT_DNS = {   # the reconciled inventory (Blacknight zone, 27 Nov 2026; identical in the pending Cloudflare zone)
    ("plotnua.ie", "A"): ["185.199.108.153", "185.199.109.153", "185.199.110.153", "185.199.111.153"],
    ("plotnua.ie", "MX"): ["1 smtp.google.com."],
    ("plotnua.ie", "TXT"): ["google-site-verification=F60i8FgB6hqKHjPYaNx8eIbbFziRC1Ro3omIcUm2LsE",
                            "pinterest-site-verification=43734d093eca5e544e28b40564868371",
                            "v=spf1 include:_spf.google.com ~all"],
    ("_dmarc.plotnua.ie", "TXT"): ["v=DMARC1; p=none; rua=mailto:hello@plotnua.ie; fo=1"],
    ("google._domainkey.plotnua.ie", "TXT"): ["v=DKIM1;k=rsa;p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAyMZASa42wLEp1dfJimOzoguB3Z9NNWEU6SwOCocr/BoLeadq8+c+KUb5sBLXrmBZ2jus+0zXEpMJzlBaGdzGbmMxwMIEN1Ji9wcLZhsjQBwNikQ9XQaAyzHXGJxPI1zIXdxInoRhuCqyBHbV7PAcNZsdSNG8bupyf5+1awTtH9bfyWVnEiRfUKh+UuGNmf2hd9k2meAzChXdffuke8jZZ/DeHzAukxh/USENKN11mpkj924mNsBImha/obukzVn3jLyAumKXNXZM6jwQQhWij1OLBeQASG2/16W/cQerNUu6HLGjs698ULSW8wufoLVIA0pgrHIfEOLGeY+N/wz+YQIDAQAB"],
    ("resend._domainkey.plotnua.ie", "TXT"): ["p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCqy4niKGHDMp6yeXTa7PU/GcOyJUqO1XwfotJxjGOQnIxQyJ//yZ046jp1xWhAPTroWfvtV6MAFdz/FMSQHY9eHxKQClbmSCR6D1giGjG5sbgvzZiHOwVuMkxJKi47LWn+GoH2NpM41w+Wx0EsO59C77r9r3HvWYuzVK/btxysSQIDAQAB"],
    ("www.plotnua.ie", "CNAME"): ["colin-macaulay-dcu.github.io."],
    ("send.plotnua.ie", "CNAME"): ["send.forge.rmta.net."],
    ("rsend.plotnua.ie", "CNAME"): ["rsend-euw1.forge.rmta.net."],
}
RESOLVERS = {"google": "https://dns.google/resolve", "cloudflare": "https://cloudflare-dns.com/dns-query"}
TYPE_NO = {"A": 1, "NS": 2, "CNAME": 5, "MX": 15, "TXT": 16}
WORKERS = ["https://plotart-studio.colin-a41.workers.dev/", "https://plotart-enquiry.colin-a41.workers.dev/v1",
           "https://plotart-checkout.colin-a41.workers.dev/", "https://plotart-checkout.colin-a41.workers.dev/basket",
           "https://plotnua-art-space-register.colin-a41.workers.dev/v1", "https://plotnua-geocode.colin-a41.workers.dev/geocode",
           "https://plotnua-garden-register.colin-a41.workers.dev/v1", "https://plotnua-permission.colin-a41.workers.dev/v1",
           "https://plotnua-ideas.colin-a41.workers.dev/v1/ideas", "https://plotnua-garden-lead.colin-a41.workers.dev/v1",
           "https://plotnua-garden-board.colin-a41.workers.dev/v1"]
PLOTART = ["", "contemporary/", "artworks/", "art-for-hire/", "mobile-gallery/", "services.html", "robots.txt", "sitemap.xml"]
CANONICAL_PAGES = ["", "discoveries.html", "garden-room-prices-ireland.html", "discovery-living-in-the-garden.html",
                   "your-plot.html", "plotart/", "privacy.html"]

out, fails = {}, []


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def fetch(url, follow=True, headers=None, method="GET"):
    req = urllib.request.Request(url, method=method, headers={**UA, **(headers or {})})
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    for attempt in range(3):
        try:
            with opener.open(req, timeout=30) as r:
                return r.status, r.read(), {k.lower(): v for k, v in r.headers.items()}
        except urllib.error.HTTPError as e:
            return e.code, e.read(), {k.lower(): v for k, v in e.headers.items()}
        except Exception:                                   # noqa: BLE001 - retry, then report as 0
            time.sleep(3 * (attempt + 1))
    return 0, b"", {}


def rec(key, value, hard=None):
    """Record one observation. hard=False marks an absolute failure in this run."""
    out[key] = value
    if hard is False:
        fails.append(key)
        print("  FAIL ", key, "·", str(value)[:160])


def doh(resolver, name, typ):
    url = RESOLVERS[resolver] + "?" + urllib.parse.urlencode({"name": name, "type": typ})
    s, body, _ = fetch(url, headers={"accept": "application/dns-json"})
    if s != 200:
        return None
    d = json.loads(body)
    vals = [a["data"] for a in d.get("Answer", []) if a.get("type") == TYPE_NO[typ] and a["name"].rstrip(".") == name]
    norm = sorted(re.sub(r'"\s*"', "", v).strip('"') if typ == "TXT" else (v if v.endswith(".") or typ != "CNAME" else v + ".") for v in vals)
    return norm


def section_dns():
    for (name, typ), want in EXPECT_DNS.items():
        for r in RESOLVERS:
            got = doh(r, name, typ)
            if typ == "MX" and got:
                got = sorted(g if g.endswith(".") else g + "." for g in got)
            ok = got == sorted(want)
            rec(f"D {name} {typ} via {r}", got, ok if not ok else None)
    for r in RESOLVERS:
        out[f"D-info nameservers via {r}"] = doh(r, ZONE, "NS")


def build_paths(dist):
    skip = {".build-report.json", ".assetsignore", "_headers"}
    paths = []
    for p in sorted(Path(dist).rglob("*")):
        if p.is_file():
            rel = p.relative_to(dist).as_posix()
            if rel not in skip:
                paths.append(rel)
    return paths


def section_website(dist):
    paths = build_paths(dist)
    def one(rel):
        url = "https://plotnua.ie/" + ("" if rel == "index.html" else urllib.parse.quote(rel))
        s, body, h = fetch(url)
        return rel, s, hashlib.sha256(body).hexdigest()
    bad = 0
    with cf.ThreadPoolExecutor(16) as ex:
        for rel, s, sha in ex.map(one, paths):
            out[f"W {rel}"] = [s, sha]
            if s != 200:
                bad += 1
                if bad <= 20:
                    print("  FAIL  W", rel, "HTTP", s)
    rec("W every published file answers 200", f"{len(paths) - bad}/{len(paths)}", bad == 0 if bad else None)


def cert(host):
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((host, 443), timeout=15) as sock:
            with ctx.wrap_socket(sock, server_hostname=host) as tls:
                c = tls.getpeercert()
        issuer = dict(x[0] for x in c["issuer"]).get("organizationName", "")
        names = sorted(v for k, v in c.get("subjectAltName", []) if k == "DNS")
        return {"issuer": issuer, "names": names, "not_after": c["notAfter"]}
    except Exception as e:                                  # noqa: BLE001
        return {"error": type(e).__name__}


def section_tls():
    for host in ("plotnua.ie", "www.plotnua.ie", "plotart.ie", "www.plotart.ie"):
        c = cert(host)
        rec(f"R tls {host} issuer and names", {k: v for k, v in c.items() if k != "not_after"}, False if "error" in c else None)
        out[f"R-info tls {host} expires"] = c.get("not_after")
    for url in ("http://plotnua.ie/", "https://www.plotnua.ie/", "http://www.plotnua.ie/", "http://plotart.ie/",
                "https://www.plotart.ie/", "https://plotnua.ie/discoveries"):
        s, _, h = fetch(url, follow=False)
        rec(f"R redirect {url}", [s, h.get("location", "")])


def section_seo():
    for f in ("robots.txt", "sitemap.xml"):
        s, body, _ = fetch("https://plotnua.ie/" + f)
        rec(f"S plotnua.ie/{f}", [s, hashlib.sha256(body).hexdigest()], s == 200 if s != 200 else None)
    for p in CANONICAL_PAGES:
        s, body, h = fetch("https://plotnua.ie/" + p)
        txt = body.decode("utf-8", "replace")
        canon = re.findall(r'<link rel="canonical" href="([^"]+)"', txt)
        robots_meta = re.findall(r'<meta name="robots" content="([^"]+)"', txt)
        noindex = "noindex" in h.get("x-robots-tag", "") or any("noindex" in m for m in robots_meta)
        rec(f"S plotnua.ie/{p} canonical and robots", {"status": s, "canonical": canon, "robots": robots_meta,
                                                        "x-robots-tag": h.get("x-robots-tag", "")},
            False if (s != 200 or (noindex and p not in ("your-plot.html",))) else None)
    s, body, h = fetch("https://plotart.ie/robots.txt")
    rec("S plotart.ie robots.txt and X-Robots-Tag", [s, hashlib.sha256(body).hexdigest(), h.get("x-robots-tag", "")])


BEACON = re.compile(rb'<script[^>]*static\.cloudflareinsights\.com[^>]*></script>\n?')   # injected at the edge, never in a build


def strip_edge(body):
    """Cloudflare Web Analytics (auto-install, on plotart.ie since 26 Nov 2026) injects its beacon into HTML at the edge.
    The page is compared without it, so a release still matches its build; whether it is injected is recorded apart."""
    return BEACON.sub(b"", body), bool(BEACON.search(body))


EU_EEA_UK = set("AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split())


def vantage():
    """Where Cloudflare sees this runner (PR-2026-11-30-01, 1 Dec 2026). Cloudflare's default Web Analytics on free zones
    excludes EU visitors, so an edge-injection check only proves anything from outside the EU/EEA/UK."""
    s, body, _ = fetch("https://plotart.ie/cdn-cgi/trace")
    kv = dict(l.split("=", 1) for l in body.decode("utf-8", "replace").splitlines() if "=" in l)
    return {"loc": kv.get("loc", ""), "colo": kv.get("colo", "")}


def section_plotart():
    v = vantage()
    out["R-info privacy-check vantage (loc, colo)"] = [v["loc"], v["colo"]]
    injected = []
    for p in PLOTART:
        s, body, h = fetch("https://plotart.ie/" + p, headers={"Accept": "text/html"})
        body, beacon = strip_edge(body)
        if beacon:
            injected.append(p or "/")
        rec(f"P plotart.ie/{p}", [s, hashlib.sha256(body).hexdigest()], s == 200 if s != 200 else None)
    rec("X plotart.ie pages with an edge-injected analytics beacon (Cloudflare Web Analytics auto-install)", injected)
    r = subprocess.run([sys.executable, str(ROOT / "atlas-tools/release/site-health.py")], cwd=ROOT, capture_output=True, text=True)
    last = (r.stdout.strip().splitlines() or [""])[-1]
    rec("P site health (H1-H6: pages, Studio behind Access, public Workers)", last, r.returncode == 0 if r.returncode else None)


def section_forms():
    for u in WORKERS:
        s, _, h = fetch(u, follow=False)
        rec(f"F {u}", s, (0 < s < 500) if not (0 < s < 500) else None)


def section_maps():
    s, body, _ = fetch("https://plotnua.ie/your-plot.html")
    txt = body.decode("utf-8", "replace")
    key = (re.findall(r'PLOTNUA_GOOGLE_MAPS_KEY\s*=\s*"([^"]+)"', txt) or [""])[0]
    tok = (re.findall(r"PLOTNUA_CESIUM_TOKEN\s*=\s*['\"]([^'\"]+)['\"]", txt) or [""])[0]
    rec("M Your Plot map credentials (fingerprints)", [hashlib.sha256(key.encode()).hexdigest()[:16],
                                                       hashlib.sha256(tok.encode()).hexdigest()[:16]],
        bool(key and tok) if not (key and tok) else None)
    s, body, _ = fetch("https://maps.googleapis.com/maps/api/js?key=" + key, headers={"Referer": "https://plotnua.ie/your-plot.html"})
    rec("M Google Maps JavaScript API serves the key for plotnua.ie", s, s == 200 if s != 200 else None)
    s, body, _ = fetch("https://api.cesium.com/v1/assets/2275207/endpoint?access_token=" + tok,   # Google Photorealistic 3D Tiles
                       headers={"Origin": "https://plotnua.ie", "Referer": "https://plotnua.ie/your-plot.html"})
    rec("M Cesium ion accepts the token", s, s == 200 if s != 200 else None)


# ---- A4 (route architecture, prepared 28 Nov 2026): absolute assertions on the post-A4 state, one command ----------
MIME = {".html": "text/html", ".css": "text/css", ".js": "javascript", ".json": "application/json", ".xml": "xml",
        ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2",
        ".txt": "text/plain", ".ico": "image/"}


def hops(url, limit=6):
    """Follow redirects by hand: the chain of (status, location) and the final status."""
    chain = []
    for _ in range(limit):
        s, _, h = fetch(url, follow=False)
        chain.append([s, h.get("location", "")])
        if s in (301, 302, 307, 308) and h.get("location"):
            url = urllib.parse.urljoin(url, h["location"])
            continue
        return chain, s, url
    return chain, -1, url                                    # a loop or an over-long chain


def section_a4(dist):
    # HTTPS and redirects: single hop, path and query kept, no loops
    want = {"http://plotnua.ie/discoveries.html?a=1&b=two": "https://plotnua.ie/discoveries.html?a=1&b=two",
            "https://www.plotnua.ie/garden-room-prices-ireland.html?x=1": "https://plotnua.ie/garden-room-prices-ireland.html?x=1",
            "http://www.plotnua.ie/?q=1": "https://plotnua.ie/?q=1",
            "https://plotnua.ie/plotart/gallery/?s=2": None}         # B1 not active: PlotArt stays on plotnua.ie until then
    for src, dst in want.items():
        chain, final, url = hops(src)
        ok = final not in (-1, 0) and (dst is None or (url == dst and len(chain) - 1 <= (2 if src.startswith("http://www") else 1)))
        rec(f"A4 redirect {src}", {"chain": chain, "final": final, "url": url}, ok if not ok else None)
    # served by the Worker, indexable, correct headers, MIME types and caching
    files = build_paths(dist)
    sample = []
    for ext in MIME:
        sample += [f for f in files if f.endswith(ext)][:2]
    for rel in sample + ["index.html"]:
        url = "https://plotnua.ie/" + ("" if rel == "index.html" else urllib.parse.quote(rel))
        s, body, h = fetch(url)
        ext = Path(rel).suffix
        ct, cc, xr = h.get("content-type", ""), h.get("cache-control", ""), h.get("x-robots-tag", "")
        same = hashlib.sha256(body).hexdigest() == hashlib.sha256((Path(dist) / rel).read_bytes()).hexdigest()
        ok = s == 200 and MIME[ext] in ct and "noindex" not in xr and same and h.get("server", "").lower() == "cloudflare"
        rec(f"A4 {rel}", {"status": s, "type": ct, "cache": cc, "x-robots": xr, "identical": same}, ok if not ok else None)
    s, body, h = fetch("https://plotnua.ie/a4-check-no-such-page-" + str(int(time.time())))
    rec("A4 unknown page answers 404 with the site's 404 page", {"status": s, "cache": h.get("cache-control", "")},
        (s == 404 and b"PlotNua" in body) if not (s == 404 and b"PlotNua" in body) else None)
    s, body, h = fetch("https://plotnua.ie/")
    sec = {k: h.get(k, "") for k in ("permissions-policy", "x-content-type-options", "referrer-policy", "content-security-policy")}
    rec("A4 security headers on the homepage", {k: bool(v) for k, v in sec.items()},
        all(sec[k] for k in ("permissions-policy", "x-content-type-options")) or False)
    # Edge-injected tracking (PR-2026-11-30-01): several pages, each twice (cache-busted), from a non-EU vantage point.
    v = vantage()
    rec("A4 privacy check runs from outside the EU/EEA/UK (Cloudflare's default analytics skips EU visitors)",
        [v["loc"], v["colo"]], (bool(v["loc"]) and v["loc"] not in EU_EEA_UK) or False)
    hits = []
    for rel in ("", "about.html", "discoveries.html", "your-plot.html", "a4-check-no-such-page"):
        for q in ("", f"?cb={int(time.time() * 1000)}"):
            s, body, _ = fetch("https://plotnua.ie/" + rel + q, headers={"Accept": "text/html"})
            if BEACON.search(body) or re.search(rb"cf-beacon|/cdn-cgi/rum|/cdn-cgi/zaraz", body):
                hits.append("/" + rel + q)
    rec("A4 no edge-injected analytics beacon on plotnua.ie (consent: Cookiebot governs all measurement)",
        hits, (not hits) or False)
    s, body, _ = fetch("https://plotnua.ie/robots.txt")
    txt = body.decode("utf-8", "replace")
    allow = "Sitemap:" in txt and not re.search(r"(?ms)^User-agent:\s*\*\s*$\s*^Disallow:\s*/\s*$", txt)
    rec("A4 robots.txt allows search engines and names the sitemap", {"status": s, "sitemap": "Sitemap:" in txt}, allow or False)
    # performance: time to first byte over ten pages (recorded; fails only beyond 3 s)
    times = []
    for rel in [f for f in files if f.endswith(".html")][:10]:
        t0 = time.time(); fetch("https://plotnua.ie/" + urllib.parse.quote(rel)); times.append(round((time.time() - t0) * 1000))
    times.sort()
    rec("A4 response time ms (median, max)", [times[len(times) // 2], times[-1]], (times[-1] < 3000) or False)


# ---- judging differences (29 Nov 2026): verified, authorised releases are not failures; anything else still is ----
APPROVED_FILE = ROOT / "governance/cutover-approved-changes.json"


def load_releases(path):
    """The authorised plotart.ie releases found and rebuilt by authorised-releases.py (newest first)."""
    return json.loads(Path(path).read_text(encoding="utf-8")) if path and Path(path).is_file() else []


def load_approved():
    """Founder-approved changes: each entry names one observation and the EXACT value it may now have."""
    if not APPROVED_FILE.is_file():
        return {}
    return {e["key"]: e for e in json.loads(APPROVED_FILE.read_text(encoding="utf-8"))["approved"]}


def sha_file(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest() if path and Path(path).is_file() else None


def plotart_file(dist, page):
    rel = page + "index.html" if page == "" or page.endswith("/") else page
    return Path(dist) / rel


def classify(base, out, dist, releases, approved, mode):
    """Every difference between the baseline and this run lands in exactly one class:
       release-plotnua   a plotnua.ie file (or sitemap/robots, or the file count) now equals the current build of main
       release-plotart   a plotart.ie page now equals, byte for byte, the rebuild of an authorised plotart.ie release
       approved          the observation equals exactly the value recorded in governance/cutover-approved-changes.json
       unexpected        anything else: these, and only these, fail the run."""
    res = {"release-plotnua": [], "release-plotart": [], "approved": [], "new": [], "unexpected": []}
    nfiles = len(build_paths(dist)) if dist and Path(dist).is_dir() else None
    for k in sorted(set(base) | set(out)):
        if k.startswith(("_", "D-info", "R-info")) or k.startswith("A4 "):
            continue
        if mode == "a4" and k.startswith("R "):
            continue          # TLS and redirects change by design at A4: asserted absolutely in the A4 section
        now = out.get(k)
        if base.get(k) == now:
            continue
        ok200 = isinstance(now, list) and len(now) == 2 and now[0] == 200
        if ok200 and dist and (k.startswith("W ") or k in ("S plotnua.ie/sitemap.xml", "S plotnua.ie/robots.txt")):
            rel = k[2:] if k.startswith("W ") else k.split("/", 1)[1]
            if sha_file(Path(dist) / rel) == now[1]:
                res["release-plotnua"].append((k, "current build of main"))
                continue
        if k == "W every published file answers 200" and nfiles and now == f"{nfiles}/{nfiles}":
            res["release-plotnua"].append((k, f"all {nfiles} files of the current build answer 200"))
            continue
        if ok200 and k.startswith("P plotart.ie/") and k[len("P plotart.ie/"):] not in ("robots.txt",):
            page = k[len("P plotart.ie/"):]
            hit = next((r for r in releases if sha_file(plotart_file(r["dist"], page)) == now[1]), None)
            if hit:
                res["release-plotart"].append((k, f"authorised release {hit['commit'][:8]} (run {hit['run_id']})"))
                continue
        e = approved.get(k)
        if e is not None and e.get("value") == now:
            res["approved"].append((k, f"approved {e.get('approved')} · {e.get('reference')}"))
            continue
        if k not in base and not k.startswith(("W ", "P ", "S ", "D ", "F ")):
            # a check added to the monitor after the baseline: recorded now, compared from the next baseline
            # (published files, pages, DNS, SEO and endpoints never qualify: a new one must match a release or fail)
            res["new"].append((k, "observation added to the monitor after the baseline"))
            continue
        res["unexpected"].append((k, ""))
    return res


def report(res, base, out):
    for k, _ in res["unexpected"][:40]:
        print("  CHANGED", k, "·", str(base.get(k))[:90], "->", str(out.get(k))[:90])
    if len(res["unexpected"]) > 40:
        print(f"  CHANGED … and {len(res['unexpected']) - 40} more")
    for cls, label in (("release-plotnua", "verified plotnua.ie release"), ("release-plotart", "verified plotart.ie release"),
                       ("approved", "founder-approved change"), ("new", "new observation (no baseline value)")):
        if res[cls]:
            why = sorted({w for _, w in res[cls]})
            print(f"  note: {len(res[cls])} change(s) explained as {label}: " + "; ".join(why)[:300])
            for k, w in res[cls]:
                if not k.startswith("W ") or k == "W every published file answers 200":
                    print(f"    explained {k} · {w}")
    print("— delegation (expected to change at A3):",
          base.get("D-info nameservers via google"), "->", out.get("D-info nameservers via google"))
    return [k for k, _ in res["unexpected"]]


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("baseline", "compare", "a4", "reclassify"):
        sys.exit(__doc__)
    arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
    if sys.argv[1] == "reclassify":       # re-judge a finished run offline: no network, same rules
        base = json.loads(Path(arg("--baseline")).read_text(encoding="utf-8"))
        after = json.loads(Path(arg("--after")).read_text(encoding="utf-8"))
        mode = (after.get("_meta") or {}).get("mode", "compare")
        diffs = report(classify(base, after, arg("--dist"), load_releases(arg("--plotart-releases")), load_approved(), mode),
                       base, after)
        print(f"RECLASSIFIED · {mode} · {len(diffs)} unexpected change(s)")
        sys.exit(1 if diffs else 0)
    dist = arg("--dist")
    if not dist or not Path(dist).is_dir():
        sys.exit("--dist <plotnua build dir> is required (python3 atlas-tools/plotnua_site_build.py . <dir> --mode live)")
    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    for name, fn in (("DNS", section_dns), ("TLS and redirects", section_tls), ("SEO", section_seo),
                     ("PlotArt and Studio", section_plotart), ("Forms, checkout and integrations", section_forms),
                     ("Maps", section_maps)):
        print("—", name)
        fn()
    print("— PlotNua website (every published file)")
    section_website(dist)
    if sys.argv[1] == "a4":
        print("— A4 assertions (route architecture: redirects, Worker, MIME, caching, 404, headers, robots, speed)")
        section_a4(dist)
    out["_meta"] = {"mode": sys.argv[1], "started": started, "finished": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    target = arg("--out")
    if target:
        Path(target).write_text(json.dumps(out, indent=1, sort_keys=True), encoding="utf-8")
    diffs = []
    if sys.argv[1] in ("compare", "a4"):
        base = json.loads(Path(arg("--baseline")).read_text(encoding="utf-8"))
        diffs = report(classify(base, out, dist, load_releases(arg("--plotart-releases")), load_approved(), sys.argv[1]),
                       base, out)
    n = len([k for k in out if not k.startswith("_")])
    print(f"CUTOVER CHECK · {sys.argv[1]} · {n} observations · {len(fails)} failed" +
          (f" · {len(diffs)} unexpected change(s) since the baseline" if sys.argv[1] in ("compare", "a4") else ""))
    sys.exit(1 if fails or diffs else 0)


if __name__ == "__main__":
    main()
