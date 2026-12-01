#!/usr/bin/env python3
"""The day supplier prices are judged on in the release gate (founder instruction, 1 Dec 2026).

    python3 atlas-tools/price_as_of.py            prints YYYY-MM-DD (Europe/Dublin)

WHY. Price expiry (introductory offers in atlas-tools/maker-product-notes.json, R-MATCH priceFreshUntil in the
garden-room universe) is a property of the supplier data, judged on a calendar day. Judged on the day the gate
happens to run, an offer ending at midnight refused EVERY release the next morning (1 Dec 2026: PlotArt artist
publications blocked by an Irish Sauna Company price), although none of them touched a price.

THE RULE. The gate judges prices as of the day the published price data last changed: the newest commit, in the
release's own history, that touches any file below. Therefore:
  - a release that changes price data (a supplier update, a rebuilt explorer or search index) is judged as of its
    own commit day, so an expired or not-yet-current price can never be newly published;
  - a release that does not touch price data (an artist publication, a website repair) is judged exactly as the
    live pages were built, and is never blocked by a supplier price expiring in between.
Visitors never see an expired figure in between either: the explorer and search refuse a figure after its "fu" day
at the time of use, and the daily price-expiry refresh (atlas-tools/price-expiry.py) rebuilds and releases the
fallback automatically.

FAIL-SAFE. If the history is not available (a shallow checkout) or cannot be read, the answer is TODAY: the strict
judgement, exactly as before this rule.
"""
import datetime as dt
import os
import subprocess
import sys

# every file whose published content depends on the price day (outputs), and the price sources they are built from
PRICE_PATHS = (
    "atlas-tools/maker-product-notes.json",
    "garden-room-recommendation-universe-v1.json",
    "wellness-universe-v1.json",
    "additional-home-universe-v1.json",
    "search-index-v1.json",
    "discovery-garden-retreat.html",
    "discovery-living-in-the-garden.html",
    "garden-saunas-ireland.html",
    "atlas-tools/price-presentation-holds.json",
    "atlas-tools/price-currency-corrections.json",
    "atlas-tools/build-maker-explorer.py",
    "atlas-tools/build-search-index.py",
    "maker-explorer.js",
)


def dublin(d):
    try:
        from zoneinfo import ZoneInfo
        return d.astimezone(ZoneInfo("Europe/Dublin")).date().isoformat()
    except Exception:
        return d.astimezone(dt.timezone.utc).date().isoformat()


def today():
    return dublin(dt.datetime.now(dt.timezone.utc))


def git(*a):
    return subprocess.run(("git",) + a, capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def as_of():
    shallow = git("rev-parse", "--is-shallow-repository")
    if shallow.returncode or shallow.stdout.strip() != "false":
        return today(), "shallow or unreadable history: judged as of today (strict)"
    r = git("log", "-1", "--format=%cI", "HEAD", "--", *PRICE_PATHS)
    if r.returncode or not r.stdout.strip():
        return today(), "no commit found for the price files: judged as of today (strict)"
    day = dublin(dt.datetime.fromisoformat(r.stdout.strip()))
    # never later than today (a commit clock ahead of real time must not postpone an expiry)
    return min(day, today()), "price data last changed on %s" % day


if __name__ == "__main__":
    day, why = as_of()
    print(day)
    print("PRICE AS OF · %s (%s)" % (day, why), file=sys.stderr)
