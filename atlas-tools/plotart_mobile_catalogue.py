"""Export the artworks currently listed in PlotArt's public catalogue."""
import argparse
import json
import re
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote

ORIGIN = "https://plotart.ie"
GALLERIES = {"gallery": "Contemporary", "spaces": "Spaces", "being": "Being", "everyday": "Everyday"}


class Catalogue(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = {}

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "li" and "pa-coll-work" in values.get("class", "").split():
            self.entries[(values["data-artist"], values["data-work"])] = None


def export(plotart):
    catalogue = Catalogue()
    catalogue.feed((plotart / "artworks/index.html").read_text(encoding="utf-8"))
    placements = defaultdict(list)
    memberships = defaultdict(list)
    curated = {}
    for folder, gallery in GALLERIES.items():
        page = (plotart / folder / "index.html").read_text(encoding="utf-8")
        for artist, work in re.findall(r'data-pa-(?:opening|curated)="([a-z0-9-]+):([a-z0-9]+)"', page):
            key = (artist, work)
            if key in catalogue.entries:
                placements[key].append(gallery)
                curated[key] = None
        member_list = re.search(r"<!-- pa-members:([a-z0-9,-]*) -->", page)
        if member_list:
            for artist in filter(None, member_list[1].split(",")):
                memberships[artist].append(gallery)
    packages = {}
    works = []
    for artist, work_id in dict.fromkeys([*curated, *catalogue.entries]):
        folder = plotart / "artists" / artist
        if artist not in packages:
            package = json.loads((folder / "gallery.json").read_text(encoding="utf-8"))
            packages[artist] = (package["artist"], {work["id"]: work for work in package["works"]})
        profile, by_id = packages[artist]
        work = by_id[work_id]
        image = next((image for image in work["images"] if image.get("role") == "main"), work["images"][0])
        candidates = [entry for entry in image["derivatives"] if (folder / "img" / entry["file"]).is_file()]
        picture = min(candidates, key=lambda entry: abs(entry["long_edge"] - 600))
        page = work["slug"] + ".html"
        if not (folder / page).is_file():
            raise ValueError(f"Missing listing: {artist}/{page}")
        base = f"{ORIGIN}/artists/{quote(artist)}/"
        entry = {
            "id": f"{artist}:{work_id}", "artistId": artist, "artist": profile["display_name"],
            "groups": placements[(artist, work_id)] or memberships[artist],
            "title": work["title"], "medium": work.get("medium") or "",
            "alt": image.get("alt") or work["title"], "availability": work.get("availability"),
            "image": base + "img/" + quote(picture["file"]), "url": base + quote(page),
        }
        width, height = work.get("w_cm"), work.get("h_cm")
        if all(type(value) in (int, float) and 1 <= value <= 500 for value in (width, height)):
            entry.update(widthCm=width, heightCm=height)
        works.append(entry)
    if not works:
        raise ValueError("The published catalogue contains no artworks")
    return {"schema": 1, "works": works}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plotart", type=Path, help="Path to the published PlotArt directory")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(json.dumps(export(args.plotart), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
