#!/usr/bin/env python3
"""Verify the Borrowed Garden hero, gallery, shared guidance and listing routes."""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

from seo_search_focus_exemption import strip_search_focus

ROOT = Path(__file__).resolve().parent.parent
DISCOVERY = "discovery-the-borrowed-garden.html"
BOARD = "borrowed-garden-board.html"
ROUTES = ["#space-to-share", "#looking-for-space", "#board-information"]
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


def check(discovery, board):
    issues = []
    for name, page, expected in (
        (DISCOVERY, discovery, [BOARD + fragment for fragment in ROUTES[:2]] + ROUTES[2:]),
        (BOARD, board, ROUTES),
    ):
        main = re.search(r'<main\b.*?</main>', page, re.S)
        if not main:
            issues.append(f"{name}: main is absent")
            continue
        tree = Content(main[0])
        nav = [a for t, a in tree.tags if t == "nav" and a.get("id") == "pn-route-gallery"]
        if len(nav) != 1 or tree.routes("bg-gallery-tile") != expected:
            issues.append(f"{name}: there must be exactly three gallery routes")
        if any(t in ("img", "picture", "video", "canvas") for t, _ in tree.tags):
            issues.append(f"{name}: the noticeboard is text-only")
        media = [a.get("src", "") for t, a in Content(page).tags
                 if t == "img" and not a.get("src", "").startswith(("assets/brand/", "/assets/brand/"))]
        if media != (HERO_IMAGES if name == DISCOVERY else []):
            issues.append(f"{name}: garden imagery belongs only in the Discovery hero")
        if name == DISCOVERY:
            hero = re.search(r'<header class="d-hero bg-hero.*?</header>', page, re.S)
            if (not hero or hero.start() >= main.start() or 'id="bgHeroCompare"' not in hero[0]
                    or 'type="range"' not in hero[0] or 'data-to="0"' not in hero[0]
                    or "pn-compare.js" not in page):
                issues.append("Discovery: the working Before/Possible hero must precede the gallery")
        blank = re.findall(r'<li class="bg-slot"[^>]*><a href="([^"]+)"', main[0])
        if blank != ([BOARD + route for route in INTAKE] if name == DISCOVERY else INTAKE):
            issues.append(f"{name}: both blank cards must link to the form")
        if sum(t == "h1" for t, _ in Content(page).tags) != 1:
            issues.append(f"{name}: expected one top-level page title")
    guide_contents = []
    for name, page in ((DISCOVERY, discovery), (BOARD, board)):
        marker = '<details class="bg-guidance" id="board-information">'
        before, opening, rest = page.partition(marker)
        if not opening or any(f'id="{key}"' in before or f'id="{key}"' not in rest for key in GUIDE_IDS):
            issues.append(f"{name}: the complete guide must live behind Information")
        body = re.search(r'<div class="bg-guidance-body">.*?(?=\n  </details>)', rest, re.S)
        if body:
            guide_contents.append(body.group().strip())
    if len(guide_contents) != 2 or guide_contents[0] != guide_contents[1]:
        issues.append("The two Information tiles must present the same guide")
    if "<form" in discovery or "workers.dev/v1/garden-listings" not in board:
        issues.append("The existing moderated intake must stay on the noticeboard")
    for route in ROUTES + INTAKE:
        if f'id="{route[1:]}"' not in board:
            issues.append(f"Noticeboard: missing target {route}")
    try:
        strip_search_focus(DISCOVERY, discovery)
    except ValueError as exc:
        issues.append(str(exc))
    return issues


def main():
    discovery = (ROOT / DISCOVERY).read_text(encoding="utf-8")
    board = (ROOT / BOARD).read_text(encoding="utf-8")
    issues = check(discovery, board)
    if issues:
        print("\n".join(issues))
        return 1
    if "--faults" in sys.argv:
        broken = (
            (discovery.replace(BOARD + "#space-to-share", "#wrong", 1), board),
            (discovery.replace("</main>", '<img src="garden.jpg"></main>', 1), board),
            (discovery.replace('id="bg-agree"', 'id="wrong"', 1), board),
            (discovery, board.replace('id="post-have"', 'id="wrong"', 1)),
            (discovery, board.replace('href="#post-have"', 'href="#post"', 1)),
            (discovery, board.replace('/v1/garden-listings', '/v1/wrong', 1)),
        )
        broken += (
            (discovery.replace('type="range"', 'type="text"', 1), board),
            (discovery, board.replace('id="bg-future"', 'id="missing-future"', 1)),
        )
        if not all(check(*case) for case in broken):
            print("Borrowed Garden guard failed to catch a planted regression.")
            return 1
    print("Borrowed Garden · Before/Possible hero, one photo-free gallery, two blank cards and the full shared guide.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
