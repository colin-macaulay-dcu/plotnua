#!/usr/bin/env python3
"""Proves the cutover monitor's difference rules (29 Nov 2026): verified, authorised releases and exactly-approved
changes are explained; every other difference still fails. Offline; builds small synthetic sites in a temp folder.

    python3 atlas-tools/release/prove-cutover-classify.py
"""
import hashlib, importlib.util, json, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("cc", HERE / "cutover-check.py")
cc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cc)

h = lambda b: hashlib.sha256(b).hexdigest()
tmp = Path(tempfile.mkdtemp())
dist = tmp / "dist"; (dist / "a").mkdir(parents=True)
(dist / "index.html").write_bytes(b"home v2"); (dist / "a/page.html").write_bytes(b"page v2")
(dist / "sitemap.xml").write_bytes(b"sitemap v2"); (dist / "robots.txt").write_bytes(b"robots")
rel = tmp / "rel1"; (rel / "contemporary").mkdir(parents=True)
(rel / "index.html").write_bytes(b"pa home v2"); (rel / "contemporary/index.html").write_bytes(b"pa gallery v2")
releases = [{"commit": "1" * 40, "run_id": 1, "dist": str(rel)}]
approved = {"R redirect http://plotart.ie/": {"value": [301, "https://plotart.ie/"], "approved": "2026-11-28", "reference": "t"}}

base = {"W index.html": [200, h(b"home v1")], "W a/page.html": [200, h(b"page v1")],
        "W every published file answers 200": "3/3", "S plotnua.ie/sitemap.xml": [200, h(b"sitemap v1")],
        "P plotart.ie/": [200, h(b"pa home v1")], "P plotart.ie/contemporary/": [200, h(b"pa gallery v1")],
        "R redirect http://plotart.ie/": [200, ""], "D plotnua.ie MX via google": ["1 smtp.google.com."],
        "R tls plotnua.ie issuer and names": {"issuer": "Let's Encrypt"}}
good = {**base, "W index.html": [200, h(b"home v2")], "W a/page.html": [200, h(b"page v2")],
        "W every published file answers 200": "4/4", "S plotnua.ie/sitemap.xml": [200, h(b"sitemap v2")],
        "P plotart.ie/": [200, h(b"pa home v2")], "P plotart.ie/contemporary/": [200, h(b"pa gallery v2")],
        "R redirect http://plotart.ie/": [301, "https://plotart.ie/"], "W robots.txt": [200, h(b"robots")],
        "X new edge observation": []}

CASES = [   # (name, changes to the good run, releases, expected unexpected keys)
    ("authorised releases and the approved redirect are explained", {}, releases, []),
    ("a plotnua.ie file that is not the current build fails", {"W a/page.html": [200, h(b"tampered")]}, releases, ["W a/page.html"]),
    ("a plotnua.ie file that disappears fails", {"W a/page.html": [404, h(b"")]}, releases, ["W a/page.html"]),
    ("a new published URL that is not in the build fails", {"W evil.html": [200, h(b"x")]}, releases, ["W evil.html"]),
    ("a file count that is not the whole build fails", {"W every published file answers 200": "3/4"}, releases, ["W every published file answers 200"]),
    ("a sitemap that is not the current build fails", {"S plotnua.ie/sitemap.xml": [200, h(b"other")]}, releases, ["S plotnua.ie/sitemap.xml"]),
    ("a plotart.ie page matching no authorised release fails", {"P plotart.ie/contemporary/": [200, h(b"dashboard edit")]}, releases, ["P plotart.ie/contemporary/"]),
    ("a plotart.ie release that was not authorised fails", {}, [], ["P plotart.ie/", "P plotart.ie/contemporary/"]),
    ("an approved change with any other value fails", {"R redirect http://plotart.ie/": [302, "https://plotart.ie/"]}, releases, ["R redirect http://plotart.ie/"]),
    ("a redirect to another host fails", {"R redirect http://plotart.ie/": [301, "https://evil.example/"]}, releases, ["R redirect http://plotart.ie/"]),
    ("a DNS change fails", {"D plotnua.ie MX via google": ["10 mx.evil.example."]}, releases, ["D plotnua.ie MX via google"]),
    ("a certificate change fails", {"R tls plotnua.ie issuer and names": {"issuer": "Other"}}, releases, ["R tls plotnua.ie issuer and names"]),
    ("a new DNS observation without a baseline fails", {"D extra.plotnua.ie A via google": ["1.2.3.4"]}, releases, ["D extra.plotnua.ie A via google"]),
    ("a missing observation fails", {"P plotart.ie/contemporary/": None}, releases, ["P plotart.ie/contemporary/"]),
]

ok = 0
for name, change, rels, want in CASES:
    run = dict(good); run.update(change)
    run = {k: v for k, v in run.items() if v is not None}
    got = sorted(k for k, _ in cc.classify(base, run, dist, rels, approved, "compare")["unexpected"])
    passed = got == sorted(want)
    ok += passed
    print(("PASS " if passed else "FAIL ") + name + ("" if passed else f" · got {got}"))
# the edge-injected beacon is removed before hashing, and only it
page = b"<html><body>x\n<script defer src=\"https://static.cloudflareinsights.com/beacon.min.js/v1\" data-cf-beacon='{}'></script>\n</body></html>"
stripped, seen = cc.strip_edge(page)
other, seen2 = cc.strip_edge(b"<script src=\"https://evil.example/x.js\"></script>")
p = stripped == b"<html><body>x\n</body></html>" and seen and not seen2 and b"evil" in other
ok += p
print(("PASS " if p else "FAIL ") + "only the Cloudflare beacon is removed before hashing; any other script stays and changes the hash")
print(f"{ok}/{len(CASES) + 1}")
sys.exit(0 if ok == len(CASES) + 1 else 1)
