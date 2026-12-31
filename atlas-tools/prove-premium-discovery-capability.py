#!/usr/bin/env python3
"""Capability proof for prove-premium-discovery-a-home-for-art.py (Stage 2c).

Plants one fault at a time in a scratch copy of discovery-a-home-for-art.html and
requires the guard to refuse each; the unmodified copy must pass. Also refuses a
tampered BASE snapshot (P0). Nothing in the repository is written.

  python3 atlas-tools/prove-premium-discovery-capability.py
"""
import pathlib, shutil, subprocess, sys, tempfile

TOOLS = pathlib.Path(__file__).resolve().parent
ROOT = TOOLS.parent
GUARD = TOOLS / "prove-premium-discovery-a-home-for-art.py"
PAGE = "discovery-a-home-for-art.html"
fails = 0

def run(d, guard=GUARD):
    p = subprocess.run([sys.executable, str(guard), "--dir", str(d)], capture_output=True, text=True)
    return p.returncode, (p.stdout + p.stderr).strip().splitlines()[0][:120]

def scratch():
    d = pathlib.Path(tempfile.mkdtemp(prefix="pnpd-")); shutil.copy2(ROOT / PAGE, d / PAGE); return d

def sub(d, a, b, count=1):
    t = (d / PAGE).read_text(encoding="utf-8")
    if a not in t: raise SystemExit("proof setup: %r not on the page" % a[:60])
    (d / PAGE).write_text(t.replace(a, b, count), encoding="utf-8")

def ok(c, m):
    global fails
    if not c: fails += 1
    print("  [%s] %s" % ("PASS" if c else "FAIL", m))

d = scratch(); rc, line = run(d); shutil.rmtree(d)
ok(rc == 0, "control: the unmodified page passes (%s)" % line[:70])

MUT = [
 ("P1 title edited", lambda d: sub(d, "<title>A Home for Art", "<title>A Home For Art")),
 ("P2 the hero painting swapped", lambda d: sub(d, 'src="assets/disc023/img/polsmak-protestant-row.jpg"', 'src="assets/disc023/img/old.webp"')),
 ("P3 the Live with art tile image swapped", lambda d: sub(d, 'art-room-possible.webp', 'old-artwork.webp')),
 ("P3 a tile image tooltip restored", lambda d: sub(d, '<div class="cards" data-image-info-managed>', '<div class="cards">')),
 ("P3 the space check route changed", lambda d: sub(d, 'disc024-open-your-home-to-art.html?start=1', 'disc024-open-your-home-to-art.html')),
 ("P3 the private arrangement caution removed", lambda d: sub(d, 'PlotNua does not currently arrange artwork loans, rentals or placements.', '')),
 ("P4 standalone tile replaced with anchor scrolling", lambda d: sub(d, 'href="discovery-a-home-for-art-live-with-art.html"', 'href="#live-with-art"')),
 ("P5 centring removed from the pop-ups", lambda d: sub(d, 'position:fixed;inset:0;margin:auto;background:', 'position:fixed;inset:0;margin:0;background:')),
 ("P6 older article added below the tiles", lambda d: sub(d, '</main>', '</main><section><p>More content</p></section>')),
 ("P7 legacy opener restored", lambda d: sub(d, '<!-- PN-HFA-TILES START -->', '<!-- What if a room you rarely use -->')),
]
for name, f in MUT:
    d = scratch(); f(d); rc, line = run(d); shutil.rmtree(d)
    ok(rc != 0, "%s -> refused: %s" % (name, line))

# P0: a tampered snapshot is refused (run a copy of the guard beside a tampered snapshot)
t = pathlib.Path(tempfile.mkdtemp(prefix="pnpd-snap-")); (t / "premium-discovery").mkdir()
shutil.copy2(GUARD, t / GUARD.name)
shutil.copy2(TOOLS / "seo_pn_consent.py", t / "seo_pn_consent.py")
shutil.copy2(TOOLS / "seo_pn_analytics.py", t / "seo_pn_analytics.py")
snap = (TOOLS / "premium-discovery" / "a-home-for-art-base.json").read_text(encoding="utf-8")
(t / "premium-discovery" / "a-home-for-art-base.json").write_text(snap.replace("Three people are better off.", "Three people benefit."), encoding="utf-8")
d = scratch(); rc, line = run(d, t / GUARD.name); shutil.rmtree(d); shutil.rmtree(t)
ok(rc != 0, "P0 BASE snapshot tampered -> refused: %s" % line)

print("\n  %s · %d planted faults, %d not caught\n" % ("PROOF OK" if not fails else "PROOF FAILED", len(MUT) + 1, fails))
sys.exit(1 if fails else 0)
