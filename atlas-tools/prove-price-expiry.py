#!/usr/bin/env python3
"""Proof: supplier price expiry (founder instruction, 1 Dec 2026). Runs in a throwaway worktree of HEAD.

  E1  before a (synthetic) offer ends the explorer shows the figure, its introductory note as a time-limited
      note, and its last day ("fu" 2026-11-30)
  E2  after it ends the build is NOT refused: the product shows "Price not currently verified", no note, no "fu"
  E3  far later (2027) the explorer still builds: no expired note can stop a build
  E4  the browser refuses the figure and the time-limited note after "fu" (maker-explorer.js)
  E5  Search: before the end the product carries its figure and "fu"; after it, no figure and "ps": "nv", still indexed
  E6  price_as_of: a release that touches only PlotArt is judged as of the day price data last changed; a release that
      changes price data is judged as of its own day; a shallow history means today (strict)
  E7  the committed pages are current as of the price date the gate computes for HEAD
"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UNTIL, BEFORE, AFTER = "2030-06-30", "2030-06-29", "2030-07-01"   # a synthetic offer, so the proof never depends on live data
res = []


def check(n, ok, d=""):
    res.append(bool(ok))
    print("  %s  %s%s" % ("PASS" if ok else "FAIL", n, "" if ok or not d else "  [%s]" % str(d)[:400]))


def run(cmd, cwd, env=None, ok=True):
    r = subprocess.run(cmd, cwd=cwd, env=dict(os.environ, **(env or {})), capture_output=True, text=True)
    if ok and r.returncode:
        raise SystemExit("%s failed: %s%s" % (" ".join(cmd), r.stdout[-800:], r.stderr[-800:]))
    return r


def row_of(wt, pid):
    s = (wt / "discovery-garden-retreat.html").read_text(encoding="utf-8")
    k = s.find('["%s",' % pid)
    if k < 0:
        return None, {}
    row, _ = json.JSONDecoder().raw_decode(s[k:])
    return (row[4] if len(row) > 4 else None), (row[5] if len(row) > 5 else {})


tmp = Path(tempfile.mkdtemp(prefix="price-expiry-"))
wt = tmp / "wt"
run(["git", "worktree", "add", "--detach", str(wt), "HEAD"], ROOT)
try:
    print("PROVE · supplier price expiry")
    # a wellness product that shows a verified euro figure today gets a synthetic time-limited offer (worktree only)
    W = json.loads((wt / "wellness-universe-v1.json").read_text(encoding="utf-8"))
    reg_p = wt / "atlas-tools" / "maker-product-notes.json"
    reg = json.loads(reg_p.read_text(encoding="utf-8"))
    pid = next(q["id"] for q in W["products"] if (q.get("qualification") or {}).get("state") == "ELIGIBLE"
               and q.get("publicVisibility") == "PUBLISHABLE" and (q.get("price") or {}).get("state") == "VERIFIED_NUMERIC_PRICE"
               and q["price"].get("currency") == "EUR" and q["id"] not in (reg.get("productNotes") or {}))
    reg.setdefault("productNotes", {})[pid] = [{"text": "Introductory price until 29 June 2030", "validUntil": UNTIL, "evidence": "proof only"}]
    reg_p.write_text(json.dumps(reg, ensure_ascii=False, indent=2), encoding="utf-8")
    run(["python3", "atlas-tools/build-maker-explorer.py", "--apply"], wt, {"PLOTNUA_PRICE_AS_OF": BEFORE})
    price, nav = row_of(wt, pid)
    check("E1 before the offer ends: figure, time-limited note and its last day", price and "€" in price and nav.get("fu") == UNTIL
          and nav.get("tnotes") == ["Introductory price until 29 June 2030"] and "Introductory price until 29 June 2030" not in (nav.get("notes") or []),
          (pid, price, nav.get("fu"), nav.get("tnotes")))
    r = run(["python3", "atlas-tools/build-maker-explorer.py", "--apply"], wt, {"PLOTNUA_PRICE_AS_OF": AFTER}, ok=False)
    price, nav = row_of(wt, pid)
    check("E2 after it ends the build is not refused, and shows no figure, no note, no expiry", r.returncode == 0 and price == "Price not currently verified"
          and "fu" not in nav and "tnotes" not in nav, (r.returncode, r.stdout[-300:], price, nav))
    r = run(["python3", "atlas-tools/build-maker-explorer.py", "--apply"], wt, {"PLOTNUA_PRICE_AS_OF": "2031-06-30"}, ok=False)
    check("E3 a year later the explorer still builds (no expired price can stop a build)", r.returncode == 0, r.stdout[-300:] + r.stderr[-300:])
    js = (ROOT / "maker-explorer.js").read_text(encoding="utf-8")
    check("E4 the browser refuses the figure and the time-limited note after 'fu'",
          "X.fu && mxToday() > X.fu) ? 'Price not currently verified'" in js and "X.tnotes && !(X.fu && mxToday() > X.fu)" in js)
    recs = {}
    for day in (BEFORE, AFTER):
        run(["python3", "atlas-tools/build-search-index.py"], wt, {"PLOTNUA_PRICE_AS_OF": day})
        recs[day] = next(r for r in json.loads((wt / "search-index-v1.json").read_text(encoding="utf-8"))["records"] if r["id"] == "prod-" + pid)
    check("E5 Search: figure and 'fu' before the end; no figure and 'Price not currently verified' after it, still indexed",
          recs[BEFORE].get("price") and recs[BEFORE].get("fu") == UNTIL and "price" not in recs[AFTER] and recs[AFTER].get("ps") == "nv", recs)
    run(["git", "checkout", "-q", "--", "."], wt)
    # E6: price_as_of on a scratch history
    h = tmp / "hist"
    h.mkdir()
    (h / "atlas-tools").mkdir()
    shutil.copy(ROOT / "atlas-tools" / "price_as_of.py", h / "atlas-tools" / "price_as_of.py")
    g = lambda *a, date=None: run(["git", *a], h, {"GIT_COMMITTER_DATE": date, "GIT_AUTHOR_DATE": date} if date else None)
    g("init", "-q"); g("config", "user.email", "p@example.test"); g("config", "user.name", "p")
    (h / "search-index-v1.json").write_text("{}")
    g("add", "-A"); g("commit", "-qm", "price", date="2026-11-27T12:00:00+00:00")
    (h / "plotart.html").write_text("artist")
    g("add", "-A"); g("commit", "-qm", "artist", date="2026-11-30T12:00:00+00:00")
    a1 = run(["python3", "atlas-tools/price_as_of.py"], h).stdout.strip()
    (h / "search-index-v1.json").write_text('{"x":1}')
    g("add", "-A"); g("commit", "-qm", "price2", date="2026-11-30T23:30:00+00:00")   # 23:30 UTC = 23:30 in Dublin (winter)
    a2 = run(["python3", "atlas-tools/price_as_of.py"], h).stdout.strip()
    sh = tmp / "shallow"
    run(["git", "clone", "-q", "--depth", "1", "file://" + str(h), str(sh)], tmp)
    a3 = run(["python3", "atlas-tools/price_as_of.py"], sh).stdout.strip()
    import datetime as dt
    try:
        from zoneinfo import ZoneInfo
        today = dt.datetime.now(ZoneInfo("Europe/Dublin")).date().isoformat()
    except Exception:
        today = dt.date.today().isoformat()
    check("E6 price date: an artist-only release keeps the last price day; a price release uses its own day; shallow means today",
          a1 == "2026-11-27" and a2 == "2026-11-30" and a3 == today, (a1, a2, a3))
    # E7: the repository itself, judged as the gate judges it
    day = run(["python3", "atlas-tools/price_as_of.py"], ROOT).stdout.strip()
    r1 = run(["python3", "atlas-tools/build-maker-explorer.py", "--check"], ROOT, {"PLOTNUA_PRICE_AS_OF": day}, ok=False)
    r2 = run(["python3", "atlas-tools/build-search-index.py", "--check"], ROOT, {"PLOTNUA_PRICE_AS_OF": day}, ok=False)
    check("E7 the committed explorer and search index are current as of the gate's price date (%s)" % day, r1.returncode == 0 and r2.returncode == 0,
          r1.stdout[-200:] + r2.stdout[-200:])
finally:
    run(["git", "worktree", "remove", "--force", str(wt)], ROOT, ok=False)
    shutil.rmtree(tmp, ignore_errors=True)
print("PRICE EXPIRY · %s — %d/%d" % ("OK" if all(res) else "FAIL", sum(res), len(res)))
sys.exit(0 if all(res) else 1)
