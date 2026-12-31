#!/usr/bin/env python3
"""A Home for Art release guard.

28 December 2026: Colin approved the artwork comparison and four tile
panels. This pins the approved local content, images, card actions and
presentation, while leaving shared site furniture under its own checks.
The historical source snapshot remains verified for traceability.
"""
import hashlib, html as H, json, re, subprocess, sys, pathlib
from collections import Counter
TOOLS = pathlib.Path(__file__).resolve().parent
ROOT = pathlib.Path(sys.argv[sys.argv.index("--dir") + 1]).resolve() if "--dir" in sys.argv else TOOLS.parent
PAGE = "discovery-a-home-for-art.html"
BASE = "0cb456d9b0263e54cdcbbf9363fa4b9dc39ce576"
SNAP = TOOLS / "premium-discovery" / "a-home-for-art-base.json"
BASE_SNAPSHOT_SHA256 = "6855b4d804b830fea5c4fad5db15f469e9c642768ae2147de16497cb35888e39"

COOKIEBOT_OLD, COOKIEBOT_NEW = "8a5219c1-0f84-4a7e-9c17-d22fab76adc1", "b8abbc45-15b0-4d27-8f95-83ebd240a305"
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import seo_pn_consent

def cookiebot_id(v):
    """Analytics restore (26 Nov 2026): the Cookiebot domain group moved from the suspended trial account
    (8a5219c1…) to the active account (b8abbc45…). Declared mapping applied to the BASE head only; this
    snapshot is fingerprinted against a historical commit, so it is not edited. Nothing else is relaxed."""
    if isinstance(v, list): return [cookiebot_id(x) for x in v]
    return v.replace(COOKIEBOT_OLD, COOKIEBOT_NEW) if isinstance(v, str) else v

class Refused(Exception): pass

def die(m): raise Refused(m)

# ---------------------------------------------------------------- extraction
def body(t):
    b = t[t.index("<body"):]
    b = re.sub(r"<!-- PLOTNUA IDENTITY v1 · (HEADER|SKIP) · BEGIN.*?<!-- PLOTNUA IDENTITY v1 · \1 · END -->", "", b, flags=re.S)
    b = re.sub(r"<!-- PLOTNUA HEADER v2 · (BAR|ROW) · BEGIN.*?<!-- PLOTNUA HEADER v2 · \1 · END -->", "", b, flags=re.S)   # the global header (prove-global-header.py)
    b = re.sub(r"<!-- PLOTNUA SEARCH RAIL.*?SEARCH RAIL v1 · END -->", "", b, flags=re.S)
    b = re.sub(r"<!--.*?-->", "", b, flags=re.S)
    return re.sub(r"<(script|style)\b.*?</\1>", "", b, flags=re.S)

def visible(t, outside_details=False):
    b = body(t)
    b = re.sub(r'<[^>]*aria-hidden="true"[^>]*>[^<]*</[a-z]+>', " ", b)
    if outside_details: b = re.sub(r"<details\b.*?</details>", " ", b, flags=re.S)
    b = re.sub(r"<br\s*/?>", "\n", b)
    b = re.sub(r"</?(p|li|h[1-6]|div|section|summary|dt|dd|figcaption|span|a|strong|aside|header|nav|ul|ol|dl|figure|main|footer|em)\b[^>]*>",
               lambda m: "\n" if m.group(1) not in ("strong", "em", "a") else " ", b)
    return H.unescape(re.sub(r"<[^>]+>", " ", b))

def paragraphs(t):
    out = []
    for m in re.finditer(r"<(p|li|dd)\b[^>]*>(.*?)</\1>", body(t), re.S):
        out.append(re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", " ", m.group(2)))).strip())
    return out

def sentences(txt):
    out = []
    for line in txt.split("\n"):
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            out += [s.strip() for s in re.split(r"(?<=[.?!:])\s+(?=[A-Z“‘(])", line) if s.strip()]
    return out

def norm(s): return re.sub(r"\s+", " ", s.replace("’", "'")).strip()

def head(t):
    h = re.sub(r"<!-- PLOTNUA IDENTITY v1 · HEAD.*?HEAD · END -->\n", "", t[:t.index("</head>")], flags=re.S)
    h = re.sub(r'<meta name="theme-color"[^>]*>', "", h)
    return {"title": re.findall(r"<title>.*?</title>", h, re.S), "meta": re.findall(r"<meta\b[^>]*>", h),
            "canonical": re.findall(r'<link[^>]+rel="canonical"[^>]*>', h),
            "jsonld": re.findall(r'<script[^>]+ld\+json.*?</script>', h, re.S), "scripts": re.findall(r"<script\b[^>]*src=[^>]*>", h)}

def imgs(t):
    b = re.sub(r"<!-- PLOTNUA HEADER v2 · (BAR|ROW) · BEGIN.*?<!-- PLOTNUA HEADER v2 · \1 · END -->", "", t[t.index("<body"):], flags=re.S)
    return sorted(re.sub(r"\s+", " ", x) for x in re.findall(r"<img\b[^>]*>", re.sub(r"<!--.*?-->", "", b, flags=re.S)))
def hero(t):
    m = re.search(r'<header class="d-hero(?: [^"]*)?">.*?</header>', t, re.S)
    if not m: die("P2 the hero is missing")
    return m.group(0)
def hrefs(t): return sorted(re.findall(r'href="([^"]+)"', body(t)))

def snapshot(t):
    return {"base": BASE, "page": PAGE, "head": head(t), "img": imgs(t), "hero": hero(t),
            "href": hrefs(t), "sentences": sentences(visible(t))}

def snap_sha(s): return hashlib.sha256(json.dumps(s, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()

def load_base():
    s = json.loads(SNAP.read_text(encoding="utf-8"))
    if snap_sha(s) != BASE_SNAPSHOT_SHA256: die("P0 the BASE snapshot no longer matches its pinned fingerprint")
    p = subprocess.run(["git", "-C", str(TOOLS.parent), "show", "%s:%s" % (BASE, PAGE)], capture_output=True, text=True)
    if p.returncode != 0:   # CI checks out shallow: the pinned snapshot is the reference
        return s, "pinned snapshot"
    if snapshot(p.stdout) != s: die("P0 the BASE snapshot does not equal %s:%s" % (BASE[:7], PAGE))
    return s, "pinned snapshot = git %s" % BASE[:7]


APPROVED_HERO = "a105bc3351a61514e0d2549e74fee88233ef3e1695f5f743215637072126a6f7"
APPROVED_TILES = "0491382cbbe3ed2b4dff248ae76221078c9a118f5e68210480ad9816a199d2f3"
APPROVED_BEHAVIOUR = "44f5d492baee1c60a6a55e29e5ee69388943b48408973427b0df1db3628bb71d"
APPROVED_STYLE = "56f477878805695b8c981a188c017cb594fee4b02e105df4de58fe9b77f8a4e8"

def pin(s, pattern, expected, label):
    matches = re.findall(pattern, s, re.S)
    if len(matches) != 1 or hashlib.sha256(matches[0].encode("utf-8")).hexdigest() != expected:
        die(label + " differs from the approved release")

def main():
    if "--snapshot" in sys.argv:
        old = subprocess.run(["git", "-C", str(TOOLS.parent), "show", "%s:%s" % (BASE, PAGE)],
                             capture_output=True, text=True, check=True).stdout
        s = snapshot(old)
        SNAP.write_text(json.dumps(s, ensure_ascii=False, sort_keys=True, indent=1) + "\n", encoding="utf-8")
        print("snapshot written; BASE_SNAPSHOT_SHA256 = %s" % snap_sha(s))
        return 0
    try:
        base, how = load_base()
        new = (ROOT / PAGE).read_text(encoding="utf-8")
        for key, actual in head(new).items():
            expected = cookiebot_id(base["head"][key])
            if key == "scripts":
                expected = seo_pn_consent.swap_tags(expected)
            if actual != expected:
                die("P1 head changed: " + key)
        pin(new, r'<header class="d-hero hfa-hero[\s\S]*?</header>', APPROVED_HERO, "P2 comparison")
        pin(new, r'<main id="pn-main">[\s\S]*?</main>', APPROVED_TILES, "P3 tile content")
        pin(new, r'<script>\n\(\(\) => \{\n  const aliases =[\s\S]*?</script>', APPROVED_BEHAVIOUR, "P4 tile interaction")
        pin(new, r'<style>\n\.hfa-options\{[\s\S]*?</style>', APPROVED_STYLE, "P5 tile layout")
        tail = re.sub(r'<script\b[^>]*>[\s\S]*?</script>', '', new.split('</main>', 1)[1])
        if tail.strip() != '</body>\n</html>':
            die("P6 content below the four tiles")
        if "PN-JOURNEY-CTA" in new or "What if a room you rarely use" in new:
            die("P7 retired opener or duplicate check bar restored")
    except Refused as e:
        print("PREMIUM-HFA · REFUSED: %s" % e)
        return 2
    print("PREMIUM-HFA · OK (%s) · approved comparison, four panels, interaction and page ending" % how)
    return 0

if __name__ == "__main__":
    sys.exit(main())
