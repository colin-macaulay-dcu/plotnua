#!/usr/bin/env python3
"""Verify the image-free Borrowed Garden gallery and its listing routes."""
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
GUIDE_IDS = ["short-answer", "bg-sharing", "bg-agree", "bg-settle", "explore-providers", "bg-checks"]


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
        (DISCOVERY, discovery, [BOARD + fragment for fragment in ROUTES[:2]] + ["#bg-sharing"]),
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
        if any(t == "img" and not a.get("src", "").startswith(("assets/brand/", "/assets/brand/"))
               for t, a in Content(page).tags):
            issues.append(f"{name}: only site branding may load images")
        blank = re.findall(r'<li class="bg-slot"[^>]*><a href="([^"]+)"', main[0])
        if blank != ([BOARD + route for route in INTAKE] if name == DISCOVERY else INTAKE):
            issues.append(f"{name}: both blank cards must link to the form")
        if sum(t == "h1" for t, _ in tree.tags) != 1:
            issues.append(f"{name}: expected one top-level page title")
    guide = discovery.partition('<details class="bg-guidance" id="board-information">')
    if not guide[1] or any(f'id="{key}"' in guide[0] or f'id="{key}"' not in guide[2] for key in GUIDE_IDS):
        issues.append("Discovery: the practical information must live behind Information")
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
        if not all(check(*case) for case in broken):
            print("Borrowed Garden guard failed to catch a planted regression.")
            return 1
    print("Borrowed Garden · one gallery, three routes, two blank cards, no garden images, guidance inside Information.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
