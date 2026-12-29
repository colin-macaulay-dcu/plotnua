#!/usr/bin/env python3
"""Verify the approved Car Stackers & Driveway Lifts gallery and stand-alone guide."""
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parent.parent
OVERVIEW = "discovery-hidden-cars.html"
GUIDE = "discovery-hidden-cars-before-you-build.html"
ORIGIN = "https://plotnua.ie/"
AI_HERO = "Illustrative AI-generated visualisation. Not an actual property."
GALLERY_ASSET = r"assets/disc022/img/driveway-[a-z]+\.jpg"
SLIDER_ASSETS = ["PlotNua_Hidden_Cars_BEFORE.png", "PlotNua_Underground_Car_Lift_Possible.png"]
MISSING = []


def require(result, description):
    if not result:
        MISSING.append(description)


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def verify_document(page, title, source):
    require(source.count("<h1") == 1 and title in source, f"{page}: approved heading")
    require(f'<link rel="canonical" href="{ORIGIN}{page}">' in source
            and '<meta name="robots" content="index, follow">' in source, f"{page}: canonical and index status")
    require(len(re.findall(r"<title>[^<]+</title>", source)) == 1, f"{page}: one title")
    require(not re.search(r"<(form|select|textarea)\b", source), f"{page}: no enquiry form")
    require("assets/discovery-gallery/driveway-parking.css" in source, f"{page}: scoped Discovery styling")
    markup = re.sub(r"<!--.*?-->", "", source, flags=re.S)
    references = set(re.findall(r'(?:href|src)="([^"#?]+)', markup))
    references.update(
        value.strip().split()[0]
        for srcset in re.findall(r'(?:srcset|imagesrcset)="([^"]+)', markup)
        for value in srcset.split(",") if value.strip()
    )
    for reference in references:
        if not urlsplit(reference).scheme and not reference.startswith("//"):
            require((ROOT / reference.lstrip("/")).exists(), f"{page}: missing {reference}")


def main():
    home, guide = read(OVERVIEW), read(GUIDE)
    verify_document(OVERVIEW, "<h1>Car Stackers &amp; Driveway Lifts</h1>", home)
    verify_document(GUIDE, ">Before You Build</h1>", guide)

    hero = re.search(r'<figure class="pn-compare pn-compare--hero" id="hcHeroCompare".*?</figure>', home, re.S)
    slider = hero.group(0) if hero else ""
    for asset in SLIDER_ASSETS:
        require(f"assets/disc022/img/{asset}" in slider, f"Original slider image: {asset}")
    for text in ('data-start="52"', 'type="range" min="0" max="100" step="1" value="52"',
                 'id="hcHeroCompareKeys"', '>Before</p>', '>Possible</p>', AI_HERO):
        require(text in slider, f"Interactive comparison markup: {text}")
    require(AI_HERO in home[home.index("</header>"):home.index('<main id="pn-main"')], "Visible hero image disclosure")
    require('href="disc022-hidden-cars-check.html?start=1"' in home, "Existing Property Check entry point")

    overview = re.search(r'<main id="pn-main" class="driveway-parking">(.*?)</main>', home, re.S)
    markup = overview.group(1) if overview else ""
    require(f'href="{GUIDE}"' in markup and f'href="{OVERVIEW}#suppliers"' in guide, "Separate guide and return link")
    require(re.findall(r'<h3 class="group-head"[^>]*>([^<]+)</h3>', markup) == [
        "Car stackers", "Concealed parking and basement access", "Vehicle access and turning"
    ], "Three gallery groups")
    require(re.findall(r'<details id="([^"]+)"', guide) == [
        "the-driveway", "planning", "quotes", "operation", "gallery-labels"
    ], "Five guide sections")
    require("<details" not in markup and not re.search(r'<article class="card"', guide),
            "Practical guidance stays separate from the supplier gallery")
    for url in ("https://www.localgov.ie/services/planning-and-building/planning-permission",
                "https://www.localgov.ie/services/planning-and-building/building-regulations",
                "https://www.floodinfo.ie/map/floodmaps/"):
        require(f'href="{url}"' in guide, f"Official guidance link: {url}")

    registry = json.loads(read("image-provenance-records.json"))
    records = {record["asset"]: record for record in registry["records"]}
    cards = re.findall(r'<article class="card">(.*?)</article>', markup, re.S)
    images = []
    for card in cards:
        assets = re.findall(r'src="(' + GALLERY_ASSET + r')"', card)
        require(len(assets) == 1 and '<h4>' in card and '>AI-generated illustration</figcaption>' in card,
                "Each gallery card has its image, name and visible disclosure")
        for asset in assets:
            images.append(asset)
            record = records.get(asset, {})
            require(record.get("class") == "AI_ILLUSTRATION" and record.get("permitted_surfaces") == ["discovery"]
                    and (ROOT / asset).exists()
                    and hashlib.sha256((ROOT / asset).read_bytes()).hexdigest() == record.get("sha256"),
                    f"Image fingerprint: {asset}")
            require(f'href="{record.get("product_source")}"' in card, f"Supplier reference: {asset}")
    require(len(cards) == len(images) == len(set(images)) == 7, "Seven different illustrated suppliers")

    sitemap = ElementTree.fromstring(read("sitemap.xml"))
    locations = [node.text for node in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    for page in (OVERVIEW, GUIDE):
        require(locations.count(ORIGIN + page) == 1, f"One sitemap entry for {page}")
    if MISSING:
        print("HIDDEN CARS DISCOVERY GUARD · FAILED")
        raise SystemExit("\n".join(MISSING))
    print("HIDDEN CARS DISCOVERY GUARD · OK")


if __name__ == "__main__":
    main()
