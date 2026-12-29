#!/usr/bin/env python3
"""Check the Natural Swimming Garden overview, detail pages and old deep links."""

import re
import sys
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
NAME = "discovery-natural-swimming-garden"
OVERVIEW = NAME + ".html"
TOPICS = ("plant-led", "hybrid", "compact", "before-you-dig")
PAGES = {topic: f"{NAME}-{topic}.html" for topic in (*TOPICS, "examples")}
LEGACY = "assets/discovery-gallery/ns-legacy-links.js"
HERO_SHA = "c25ddaf0f98a6bb10ce85adc2ed3a4670fe367988208b20e03ba761564016135"
IMAGE_PREFIX = "assets/disc031/img/swim-"


def check(files):
    problems = []
    overview = files[OVERVIEW]
    hero = re.search(r'<figure class="pn-compare pn-compare--hero" id="nsHeroCompare".*?</figure>', overview, re.S)
    if not hero or sha256(hero[0].encode()).hexdigest() != HERO_SHA:
        problems.append("The approved Before/Possible slider changed")
    main = overview.partition("<main")[2].partition("</main>")[0]
    nav = re.search(r'<nav class="lg-gx-switch ns-category-switch"[\s\S]*?</nav>', main)
    tiles = re.findall(r'href="([^"]+)"', nav[0]) if nav else []
    if tiles != [PAGES[topic] for topic in TOPICS]:
        problems.append("The four overview tiles must link directly to their own pages")
    if nav and (re.search(r"<(?:img|picture)\b", nav[0]) or "Open page" in nav[0]):
        problems.append("The overview navigation tiles must remain text-only")
    if not nav or main.find("ns-supplier-gallery") < nav.end():
        problems.append("The overview needs text-only navigation above its supplier gallery")
    for topic in TOPICS[:-1]:
        detail = files[PAGES[topic]].partition("<main")[2].partition("</main>")[0]
        if "ns-supplier-gallery" not in detail or "ns-detail__panel" in detail:
            problems.append(f"{topic} needs its own supplier gallery and a link to Information")
    for page in (OVERVIEW, *(PAGES[topic] for topic in TOPICS[:-1])):
        gallery = re.search(r'<section class="pn-dg ns-supplier-gallery"[^>]*>(.*?)</section>', files[page], re.S)
        cards = re.findall(r'<li class="ns-supplier-card">(.*?)</li>', gallery[1], re.S) if gallery else []
        if len(cards) != 3 or "ns-supplier-blank" in gallery[1]:
            problems.append(f"{page} must show three filled gallery cards")
        for card in cards:
            image = re.search(r'<img src="(' + re.escape(IMAGE_PREFIX) + r'supplier-[^"]+)"', card)
            links = re.findall(r'href="([^"]+)"', card)
            if (not image or not (ROOT / image[1]).is_file() or
                    "AI-generated illustration</figcaption>" not in card or
                    not any(urlsplit(link).scheme == "https" for link in links)):
                problems.append(f"{page} must show a labelled illustration and a source link on every card")

    info = files[PAGES["before-you-dig"]]
    if "<h1>Information</h1>" not in info or PAGES["examples"] not in info or 'id="how-it-works"' not in info:
        problems.append("The Information page must contain the guidance and link to built projects")

    urls = {node.text for node in ElementTree.fromstring(files["sitemap.xml"]).iterfind(".//{*}loc")}
    for page in PAGES.values():
        content = files[page]
        canonical = f"https://plotnua.ie/{page}"
        if len(re.findall(r"<h1\b", content)) != 1 or f'rel="canonical" href="{canonical}"' not in content:
            problems.append(f"{page} must have one title and its own canonical URL")
        if canonical not in urls or f'class="ns-detail__back" href="{OVERVIEW}"' not in content:
            problems.append(f"{page} needs a sitemap entry and a return link")

    legacy = dict(re.findall(r"^  '?([\w-]+)'?: '([\w#-]+)',$", files[LEGACY], re.M))
    if legacy.get("the-space-it-needs") != "before-you-dig" or f'src="{LEGACY}?' not in overview:
        problems.append("The original space-guide deep link must lead to Information")
    for old, route in legacy.items():
        topic, _, anchor = route.partition("#")
        if topic not in PAGES or (anchor and f'id="{anchor}"' not in files[PAGES[topic]]):
            problems.append(f"The legacy section {old} has no destination")

    examples = files[PAGES["examples"]]
    figures = re.findall(r'<figure>(.*?)</figure>', examples, re.S)
    if len(figures) != 4 or any(IMAGE_PREFIX not in figure or "AI-generated illustration" not in figure for figure in figures):
        problems.append("Each documented example must show its labelled AI concept image")
    if any(not (ROOT / src).is_file()
           for src in re.findall(r'src="(' + re.escape(IMAGE_PREFIX) + r'[^"]+)"', examples)):
        problems.append("A case study image is missing")
    if len([href for href in re.findall(r'href="([^"]+)"', examples.partition('<main')[2].partition('</main>')[0])
            if urlsplit(href).scheme == "https"]) != 4:
        problems.append("Each documented example must link to its source")
    return problems


def main():
    files = {path: (ROOT / path).read_text(encoding="utf-8")
             for path in (OVERVIEW, *PAGES.values(), LEGACY, "sitemap.xml")}
    problems = check(files)
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1
    if "--faults" in sys.argv:
        mutations = (
            (OVERVIEW, 'data-start="100"', 'data-start="0"'),
            (OVERVIEW, f'href="{PAGES["plant-led"]}"', 'href="#plant-led"'),
            (OVERVIEW, "Plant-led ponds</span>", 'Plant-led ponds</span><img src="tile.jpg">'),
            (PAGES["hybrid"], f'class="ns-detail__back" href="{OVERVIEW}"', 'class="ns-detail__back" href="discoveries.html"'),
            (LEGACY, "'the-space-it-needs': 'before-you-dig'", "'the-space-it-needs': 'plant-led'"),
            (PAGES["examples"], "AI-generated illustration", "Project photograph"),
            (PAGES["compact"], "AI-generated illustration", "Project photograph"),
            (PAGES["hybrid"], 'src="assets/disc031/img/swim-supplier-pond-hobby.jpg"', 'src="missing.jpg"'),
        )
        for path, old, new in mutations:
            if old not in files[path] or not check({**files, path: files[path].replace(old, new, 1)}):
                print(f"Missed fault in {path}: {old}", file=sys.stderr)
                return 1
        print(f"DISC-031 guard caught all {len(mutations)} simulated regressions")
    else:
        print("DISC-031 slider, separate detail routes, legacy links and labelled case studies verified")
    return 0


if __name__ == "__main__":
    sys.exit(main())
