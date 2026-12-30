#!/usr/bin/env python3
"""Verify the approved Home Extensions Discovery, separate galleries and build guide."""
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
LANDING = "discovery-extend-the-house.html"
GALLERIES = tuple(f"discovery-extend-the-house-{kind}-extensions.html"
                  for kind in ("rear", "side", "wraparound"))
GUIDE = "discovery-extend-the-house-before-you-build.html"
PAGES = (LANDING, *GALLERIES, GUIDE)
BEFORE = "assets/disc036/img/DISC-036-BEFORE-1024.jpg"
POSSIBLE = "assets/disc036/img/DISC-036-POSSIBLE-1024.jpg"


class Document(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags = []
        self.feed(source)

    def handle_starttag(self, name, attrs):
        self.tags.append((name, dict(attrs)))

    def all(self, name):
        return [attrs for tag, attrs in self.tags if tag == name]


def verify(pages):
    for filename, source in pages.items():
        doc = Document(source)
        assert len(doc.all("h1")) == 1, filename
        assert f'rel="canonical" href="https://plotnua.ie/{filename}"' in source, filename
        assert source.count('id="pn-main"') == 1, filename
        assert 'name="robots" content="index, follow"' in source, filename
    landing = pages[LANDING]
    doc = Document(landing)
    tiles = [a["href"] for a in doc.all("a") if "tile" in a.get("class", "").split()]
    assert tiles == [*GALLERIES, GUIDE], "four standalone tile routes"
    main = Document(landing.split("<main", 1)[1].split("</main>", 1)[0])
    assert not main.all("article") and not main.all("details"), "landing contains only the slider and tiles"
    assert 'id="ehHeroCompare"' in landing and "pn-compare.js" in landing, "hero"
    assert {"0", "100"} <= {b.get("data-to") for b in doc.all("button")}, "slider endpoints"
    assert {BEFORE, POSSIBLE} <= {img.get("src") for img in doc.all("img")}, "hero image pair"
    for filename in GALLERIES:
        source = pages[filename]
        cards = re.findall(r'<article class="card">[\s\S]*?</article>', source)
        assert len(cards) == 2, filename
        for card in cards:
            assert re.search(r'src="assets/disc036/img/extension-[a-z0-9-]+\.jpg" alt="[^"]+"', card), filename
            assert "AI-generated illustration by PlotNua" in card, filename
            assert "Original project" in card and "Reference image" in card, filename
    guide = pages[GUIDE]
    assert len(Document(guide.split("<main", 1)[1].split("</main>", 1)[0]).all("details")) == 5, "guide sections"
    assert 'id="extension-brief"' in guide and "var JOURNEY = 'disc036-extension-brief';" in guide, "existing brief"


pages = {name: (ROOT / name).read_text(encoding="utf-8") for name in PAGES}
verify(pages)
sitemap = {el.text for el in ElementTree.parse(ROOT / "sitemap.xml").iterfind(".//{*}loc")}
assert all(f"https://plotnua.ie/{name}" in sitemap for name in PAGES)
asset_names = [a["src"] for page in GALLERIES for a in Document(pages[page]).all("img")
               if a.get("src", "").startswith("assets/disc036/img/extension-")]
assert len(set(asset_names)) == 6 and all((ROOT / x).is_file() for x in asset_names)
assert all((ROOT / x).is_file() for x in (BEFORE, POSSIBLE))
if "--self-test" in sys.argv:
    for name, old, new in (
        (LANDING, f'href="{GUIDE}"', 'href="#guide"'),
        (LANDING, 'id="ehHeroCompare"', 'id="no-compare"'),
        (GALLERIES[0], "AI-generated illustration by PlotNua", "Supplier photograph"),
        (GALLERIES[1], "Reference image", "More"),
        (GUIDE, 'id="extension-brief"', 'id="missing-brief"'),
    ):
        changed = dict(pages, **{name: pages[name].replace(old, new, 1)})
        assert changed[name] != pages[name], name
        try:
            verify(changed)
        except AssertionError:
            continue
        raise AssertionError(f"Undetected fault in {name}: {old}")
print("Home Extensions: hero, four page links, six sourced illustrations and guide passed.")
