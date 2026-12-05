#!/usr/bin/env python3
"""Proves the retired PlotArt artist addresses (worker/plotart-site/redirects.json; first use PIGSY, 30 Nov 2026).
    python3 atlas-tools/prove-plotart-redirects.py
Checks the redirect pages, the address mapping the content pipeline applies to Studio answers, the pipeline's refusal
to publish anyone else under a retired address, and that the launch guard (L25) refuses a changed or padded old address.
The repository is restored after every tampering check."""
import importlib.util, json, os, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "atlas-tools"))
import plotart_redirects as RD  # noqa: E402

ok = bad = 0
def check(c, m):
    global ok, bad
    if c: ok += 1
    else: bad += 1; print("FAIL", m)

E = RD.entries()
check(len(E) >= 1 and all(e.get("artist_id") and e.get("pages") for e in E), "every retired address names its artist and its old pages")
pigsy = next(e for e in E if e["from"] == "ciaran-mccoy")
check(pigsy["to"] == "pigsy" and pigsy["artist_id"] == "aks1ttuiytg" and "index.html" in pigsy["pages"], "PIGSY entry")

# 1. the redirect pages: canonical to the new address, immediate refresh, no analytics, nothing but a link
for rel, doc in RD.pages().items():
    old, page = rel.split("/")[1], rel.split("/", 2)[2]
    new = RD.retired()[old]
    tail = "" if page == "index.html" else page
    check('<link rel="canonical" href="https://plotnua.ie/plotart/artists/%s/%s">' % (new, tail) in doc, "R1 canonical %s" % rel)
    check('content="0; url=../%s/%s"' % (new, tail) in doc and 'location.replace("../%s/%s"' % (new, tail) in doc, "R1 refresh %s" % rel)
    check("googletagmanager" not in doc and "gtag" not in doc and "cookiebot" not in doc.lower() and doc.count("<script") == 1, "R1 no analytics %s" % rel)
    check(os.path.exists(os.path.join(ROOT, "plotart", rel)) and open(os.path.join(ROOT, "plotart", rel), encoding="utf-8").read() == doc, "R1 published %s" % rel)
check(os.path.exists(os.path.join(ROOT, "plotart/artists/pigsy/gallery.json")) and not os.path.exists(os.path.join(ROOT, "plotart/artists/ciaran-mccoy/gallery.json")),
      "R1 the gallery lives only at the new address")

# 2. the mapping applied to Studio answers: exact values only
m = RD.canon_deep({"positions": [{"slug": "ciaran-mccoy"}, {"slug": "leah-hewson"}], "extra": ["ciaran-mccoy"],
                   "opening": [{"artist": "ciaran-mccoy", "work": "w2j298wac6v"}], "note": "ciaran-mccoy-x"})
check(m == {"positions": [{"slug": "pigsy"}, {"slug": "leah-hewson"}], "extra": ["pigsy"],
            "opening": [{"artist": "pigsy", "work": "w2j298wac6v"}], "note": "ciaran-mccoy-x"}, "R2 canon_deep maps exact addresses only")
check(RD.canon("ciaran-mccoy") == "pigsy" and RD.canon("pigsy") == "pigsy" and RD.canon("nick-munier") == "nick-munier", "R2 canon")

# 3. the content pipeline: a retired address in an export is refused for anyone but its own artist
sys.argv = ["x", "--studio", "http://127.0.0.1:1", "--token", "t", "--simulate"]
spec = importlib.util.spec_from_file_location("pub", os.path.join(ROOT, "atlas-tools", "plotart-gallery-publish.py"))
pub = importlib.util.module_from_spec(spec); spec.loader.exec_module(pub)
pub.call = lambda method, path, body=None, raw=False: {"gallery": {"artist": {"slug": "ciaran-mccoy"}, "works": []}, "images": [], "kind": "reviewed"}
r = pub.one({"id": "qtest", "artist_id": "someone-else", "kind": "reviewed", "version": 1})
check(isinstance(r, str) and "retired" in r, "R3 another artist given the retired address is refused (got %r)" % r)
seen = {}
def fake_ingest(*a, **k):
    seen["slug"] = json.load(open(os.path.join(a[0][2], "gallery.json")))["artist"]["slug"]
    raise RuntimeError("stop")
real = pub.subprocess.run
pub.subprocess.run = fake_ingest
try:
    pub.one({"id": "qtest", "artist_id": "aks1ttuiytg", "kind": "reviewed", "version": 1})
except RuntimeError:
    pass
finally:
    pub.subprocess.run = real
check(seen.get("slug") == "pigsy", "R3 PIGSY's own export under the old address is published at the new one (got %r)" % seen.get("slug"))

# 4. the launch guard refuses a changed redirect page, and anything else at the old address
def launch():
    r = subprocess.run([sys.executable, "atlas-tools/prove-plotart-launch.py", ".", "--switches", "atlas-tools/release/plotart-launch-switches.json",
                        "--manifest", "atlas-tools/release/plotart-launch-manifest.json"], cwd=ROOT, capture_output=True, text=True)
    return r.returncode, r.stdout
rc, out = launch()
check(rc == 0, "R4 the launch guard passes as published: " + out[-300:])
target = os.path.join(ROOT, "plotart/artists/ciaran-mccoy/hope.html")
keep = open(target, encoding="utf-8").read()
try:
    open(target, "w", encoding="utf-8").write(keep.replace("../pigsy/hope.html", "https://example.com/"))
    rc, out = launch()
    check(rc == 1 and "L25 artists/ciaran-mccoy/hope.html is not the exact redirect page" in out, "R4 a changed redirect page is refused")
finally:
    open(target, "w", encoding="utf-8").write(keep)
extra = os.path.join(ROOT, "plotart/artists/ciaran-mccoy/gallery.json")
try:
    shutil.copyfile(os.path.join(ROOT, "plotart/artists/pigsy/gallery.json"), extra)
    rc, out = launch()
    check(rc == 1 and "L25 a retired artist address holds files other than its redirect pages" in out, "R4 a gallery at the old address is refused")
finally:
    os.remove(extra)
rc, out = launch()
check(rc == 0, "R4 restored")

print("PLOTART REDIRECTS · %d checks, %d passed, %d failed" % (ok + bad, ok, bad))
sys.exit(1 if bad else 0)
