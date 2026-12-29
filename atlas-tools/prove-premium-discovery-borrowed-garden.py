#!/usr/bin/env python3
"""Verify the Borrowed Garden hero, gallery, homepage thumbnail, dedicated guide and listing views."""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DISCOVERY = "discovery-the-borrowed-garden.html"
BOARD = "borrowed-garden-board.html"
GUIDE = "borrowed-garden-information.html"
ROUTES = [BOARD + "?view=have", BOARD + "?view=want", GUIDE]
INTAKE = ["#post-have", "#post-want"]
GUIDE_IDS = ["short-answer", "bg-sharing", "bg-grow", "bg-agree", "bg-settle", "explore-providers", "bg-future", "bg-checks"]
HERO_IMAGES = ["assets/img/faeb58a1d6a8ed1a.jpg", "assets/disc025/img/DISC-025-HERO-BEFORE.jpg"]


class Content(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags = []
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def routes(self, cls):
        return [attr["href"] for tag, attr in self.tags
                if tag == "a" and cls in attr.get("class", "").split()]


def check(discovery, board, guide, homepage):
    issues = []
    landing_main = re.search(r'<main\b.*?</main>', discovery, re.S)
    if not landing_main:
        return ["Discovery: main is absent"]
    tree = Content(landing_main[0])
    nav = [a for t, a in tree.tags if t == "nav" and a.get("id") == "pn-route-gallery"]
    if len(nav) != 1 or tree.routes("bg-gallery-tile") != ROUTES:
        issues.append("Discovery: the three tiles must link to their own views")
    if any(t in ("img", "picture", "video", "canvas", "form") or "data-slot" in a for t, a in tree.tags):
        issues.append("Discovery: the landing gallery must have no media or posting cards")
    if any(a.get("id") in GUIDE_IDS for _, a in tree.tags):
        issues.append("Discovery: information belongs on the standalone page")
    hero = re.search(r'<header class="d-hero bg-hero.*?</header>', discovery, re.S)
    if (not hero or hero.start() >= landing_main.start() or 'id="bgHeroCompare"' not in hero[0]
            or 'type="range"' not in hero[0] or 'data-to="0"' not in hero[0]
            or "pn-compare.js" not in discovery):
        issues.append("Discovery: the Before/Possible hero must precede the gallery")
    if hero:
        media = [a.get("src") for t, a in Content(hero[0]).tags if t == "img"]
        if media != HERO_IMAGES:
            issues.append("Discovery: the hero must use the approved image pair")
    home_tile = re.search(r'<a class="home-discovery-card" href="' + re.escape(DISCOVERY) + r'">.*?</a>', homepage, re.S)
    if not home_tile or not any(t == "img" and a.get("src") == HERO_IMAGES[0] for t, a in Content(home_tile[0]).tags):
        issues.append("Homepage: the tile must use the Possible hero image")
    if any(f'id="{key}"' not in guide for key in GUIDE_IDS) or GUIDE not in guide:
        issues.append("Information: the standalone page must have the complete guide")
    if any(f'id="{key}"' in board for key in GUIDE_IDS):
        issues.append("Noticeboard: the guide must open as a separate page")
    if re.findall(r'<li class="bg-slot"[^>]*><a href="([^"]+)"', board) != INTAKE:
        issues.append("Noticeboard: both blank cards must link to the form")
    if not all(board.count(f'data-example-kind="{kind}"') == 2 for kind in ("have", "want")) or board.count("Example only") != 4:
        issues.append("Noticeboard: show two clearly labelled examples for each side")
    if 'id="post"' not in board or "workers.dev/v1/garden-listings" not in board or "<form" in guide:
        issues.append("Noticeboard: the existing moderated intake must stay on the noticeboard")
    for name, page in ((DISCOVERY, discovery), (BOARD, board), (GUIDE, guide)):
        if sum(t == "h1" for t, _ in Content(page).tags) != 1:
            issues.append(f"{name}: expected one top-level page title")
    return issues


def main():
    pages = tuple((ROOT / path).read_text(encoding="utf-8") for path in (DISCOVERY, BOARD, GUIDE, "index.html"))
    issues = check(*pages)
    if issues:
        print("\n".join(issues))
        return 1
    if "--faults" in sys.argv:
        faults = (
            (0, ROUTES[0], "#wrong"),
            (0, "</main>", '<img src="garden.jpg"></main>'),
            (0, 'type="range"', 'type="text"'),
            (1, 'href="#post-have"', 'href="#post"'),
            (1, '/v1/garden-listings', '/v1/wrong'),
            (1, 'Example only', 'Live listing'),
            (2, 'id="bg-agree"', 'id="wrong"'),
            (3, f'src="{HERO_IMAGES[0]}"', 'src="different.jpg"'),
        )
        for index, old, new in faults:
            broken = list(pages)
            broken[index] = broken[index].replace(old, new, 1)
            if not check(*broken):
                print(f"Borrowed Garden guard failed to catch a planted regression: {old}")
                return 1
    print("Borrowed Garden · hero and thumbnail, three destinations, four example notices and the full guide.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
