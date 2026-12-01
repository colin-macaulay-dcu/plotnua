#!/usr/bin/env python3
"""Prepare an artist-requested public address change in ONE commit's worth of files (30 Nov 2026).

    python3 atlas-tools/plotart-artist-address.py <old slug> <new slug> <artist id> "<public name>" "<reason>"

Writes, without contacting anything:
  1. worker/plotart-site/redirects.json: the new retired address (append-only), collapsing any earlier entry for this
     artist that pointed at <old slug> so every old address still answers in one hop;
  2. the gallery under plotart/artists/<new slug>/ (same images, same provenance fingerprints), re-rendered by the content
     pipeline's own renderer, and every generated region, collection and the sitemap regenerated with the existing
     generators (visible order unchanged: the recorded collection order is renamed in place);
  3. the exact redirect pages at the old address (GitHub Pages);
  4. worker/plotart-studio/migrations/NNNN_artist_address_<new>.sql: the verified correction (release/studio/correction.py)
     that moves the Studio record by id and expected previous value, with its audit row.
Released through the normal route, the trusted classifier judges the result ROUTINE (no approval): the website first,
then the Studio correction automatically (studio-auto-release.yml), with backups, preflight and verification.
Stops, changing nothing, if the old gallery does not belong to that artist or the new address is taken or retired.
"""
import glob, importlib.util, json, os, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AT = ROOT / "atlas-tools"
sys.path.insert(0, str(AT)); sys.path.insert(0, str(AT / "release")); sys.path.insert(0, str(AT / "release" / "studio"))
import retired_addresses as RA  # noqa: E402
import correction as CORR  # noqa: E402

old, new, artist_id, name, reason = sys.argv[1:6]
RED = ROOT / "worker" / "plotart-site" / "redirects.json"
A = ROOT / "plotart" / "artists"
g = lambda *a: subprocess.run(("git", "-C", str(ROOT)) + a, check=True, capture_output=True, text=True).stdout

# --- refuse before writing anything
if not (RA.SLUG.match(old) and RA.SLUG.match(new) and RA.ARTIST_ID.match(artist_id)) or old == new:
    sys.exit("REFUSED: addresses must be gallery slugs and differ; the artist id must be a Studio id")
pkg = json.loads((A / old / "gallery.json").read_text(encoding="utf-8"))
if pkg["publication"].get("permission_ref") != "PA-PERM-" + artist_id:
    sys.exit("REFUSED: the gallery at %s does not belong to artist %s" % (old, artist_id))
if (A / new).exists():
    sys.exit("REFUSED: %s is already in use" % new)
data = json.loads(RED.read_text(encoding="utf-8")) if RED.exists() else {"artists": []}
entries = RA.parse(json.dumps(data))
if new in {e["from"] for e in entries}:
    sys.exit("REFUSED: %s is a retired address and is never reissued" % new)
base_text = json.dumps(data)

# --- 1. the retired address (append-only; earlier addresses of this artist now point at the new one: one hop)
pages_old = sorted(p.name for p in (A / old).glob("*.html"))
for e in data["artists"]:
    if e["artist_id"] == artist_id and e["to"] == old:
        e["to"] = new
data["artists"].append({"from": old, "to": new, "artist_id": artist_id, "name": name,
                        "since": subprocess.run(["date", "-u", "+%Y-%m-%d"], capture_output=True, text=True).stdout.strip(),
                        "reason": reason, "pages": pages_old})
RA.changes(base_text, json.dumps(data))                # raises unless append-only / chain collapse
RED.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

# --- 2. the gallery under the new address, and everything generated from it
sys.argv = ["x", "--studio", "http://127.0.0.1:1", "--token", "t", "--simulate"]
spec = importlib.util.spec_from_file_location("pub", str(AT / "plotart-gallery-publish.py"))
pub = importlib.util.module_from_spec(spec); spec.loader.exec_module(pub)
g("mv", "plotart/artists/%s" % old, "plotart/artists/%s" % new)
pkg["artist"]["slug"] = new
json.dump(pkg, open(A / new / "gallery.json", "w", encoding="utf-8"), indent=1, ensure_ascii=False, sort_keys=True)
for f in (A / new).glob("*.html"):
    f.unlink()
for path, doc in pub.P.gallery_pages(pkg, pub.S.artist_page, enquiry_endpoint=pub.ENDPOINT, basket_origin=pub.BASKET):
    (ROOT / "plotart" / path).write_text(doc, encoding="utf-8")
rp = ROOT / "image-provenance-records.json"
r = json.loads(rp.read_text(encoding="utf-8"))
for x in r["records"]:
    if x.get("class") == "ARTIST_SUPPLIED_ARTWORK" and x.get("artist_slug") == old:
        x["artist_slug"] = new
        x["asset"] = x["asset"].replace("plotart/artists/%s/" % old, "plotart/artists/%s/" % new, 1)
rp.write_text(json.dumps(r, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
# the recorded collection order keeps the artist's place under the new address (generator and its independent guard)
for f, pat in ((AT / "plotart_search_content.py", r'^(\s*)"%s",' % re.escape(old)), (AT / "prove-plotart-artworks.py", r'"%s"' % re.escape(old))):
    t = f.read_text(encoding="utf-8")
    t2 = re.sub(pat, lambda m: m.group(0).replace('"%s"' % old, '"%s"' % new), t, flags=re.M)
    f.write_text(t2, encoding="utf-8")
import importlib; importlib.reload(pub.C)
pkgs = pub.published()
for rel in [pub.FEAT.PAGE] + list(pub.NEW_PAGES.values()):
    path = ROOT / "plotart" / rel
    doc = path.read_text(encoding="utf-8")
    if pub.P.vg_region(doc) is None or not pub.FEAT.REGION.search(doc):
        continue
    arr = pub.RD.canon_deep(pub.FEAT.arrangement_in(doc), {old: new})
    arr = pub.FEAT.check_arrangement({k: arr[k] for k in ("opening", "rest", "held", "members", "outside") if arr.get(k) is not None})
    path.write_text(pub.FEAT.update(doc, arr, pkgs), encoding="utf-8")
sm = ROOT / "sitemap.xml"
sm.write_text(pub.SEO.update_sitemap(sm.read_text(), pkgs, pub.SEO.switches()))
pub.C.refresh(str(ROOT), pkgs)
pub.home_from_opening()
pub.OPP.refresh(str(ROOT), pkgs)

# --- 3. the redirect pages at the old address, and at every earlier address of this artist (now retargeted: one hop)
for rel, doc in RA.pages([e for e in RA.parse(RED.read_text(encoding="utf-8")) if e["artist_id"] == artist_id]).items():
    p = ROOT / "plotart" / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(doc, encoding="utf-8")

# --- 4. the verified Studio correction
nums = [int(os.path.basename(f)[:4]) for f in glob.glob(str(ROOT / "worker/plotart-studio/migrations/[0-9][0-9][0-9][0-9]_*.sql"))]
num = "%04d" % (max(nums) + 1)
mig = ROOT / "worker/plotart-studio/migrations" / ("%s_artist_address_%s.sql" % (num, new.replace("-", "_")))
mig.write_text("-- PlotArt Studio · migration %s · verified data correction (release/studio/correction.py): artist %s public address\n"
               "-- %s -> %s, with its audit row. %s\n\n" % (num, artist_id, old, new, reason.replace("\n", " "))
               + CORR.render(num, "artists", "slug", artist_id, old, new), encoding="utf-8")
assert CORR.parse(mig.read_text(encoding="utf-8"), mig.name), "the correction does not parse back"
left = subprocess.run(["grep", "-rlF", "artists/%s/" % old, "plotart", "sitemap.xml", "--include=*.html", "--include=*.json", "--include=*.xml"], cwd=ROOT, capture_output=True, text=True).stdout.split()
left = [f for f in left if not any(f.startswith("plotart/artists/%s/" % e["from"]) for e in RA.parse(RED.read_text(encoding="utf-8")))]
print("PLOTART ARTIST ADDRESS · %s -> %s prepared · correction %s · pages still linking the old address: %s" % (old, new, mig.name, left or "none"))
if left:
    sys.exit(1)
