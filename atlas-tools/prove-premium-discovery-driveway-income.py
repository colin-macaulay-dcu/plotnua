#!/usr/bin/env python3
"""Verify the approved driveway listing gallery and standalone guide."""
import json
from pathlib import Path
import re
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
landing = "discovery-driveway-income.html"
guide = "discovery-driveway-income-before-you-list.html"
overview = (root / landing).read_text()
instructions = (root / guide).read_text()

for page, heading, source in (
    (landing, "Rent Out Your Driveway", overview),
    (guide, "Before You List", instructions),
):
    assert source.count("<h1") == 1 and heading in source, page
    assert f'rel="canonical" href="https://plotnua.ie/{page}"' in source, page
    assert source.count('id="pn-main"') == 1, page

assert 'id="diHeroCompare" data-start="70"' in overview
assert 'data-to="100"' in overview and 'data-to="0"' in overview
for part in ("BEFORE", "POSSIBLE"):
    hero = f"assets/disc014/img/DISC-014-HERO-{part}-full.webp"
    assert hero in overview and (root / hero).is_file(), hero

assets = re.findall(r'src="(assets/disc014/img/listing-[a-z]+\.jpg)"', overview)
assert len(assets) == len(set(assets)) == 6
assert overview.count('<figcaption class="badge">AI-generated illustration</figcaption>') == 6
registry = json.loads((root / "image-provenance-records.json").read_text())
declared = {entry["asset"] for entry in registry["records"]}
for asset in assets:
    assert asset in declared and (root / asset).is_file(), asset

assert overview.count(f'href="{guide}"') == 2
assert f'href="{landing}#suppliers"' in instructions
assert instructions.split("<main", 1)[1].split("</main>", 1)[0].count("<summary>") == 5
assert 'href="disc014-driveway-income.html"' in overview
assert any(loc.text == f"https://plotnua.ie/{guide}"
           for loc in ElementTree.parse(root / "sitemap.xml").iterfind(".//{*}loc"))
print("Driveway Income slider, six illustrated cards and standalone guide passed")
