#!/usr/bin/env python3
"""Prove the framing addition does not change legacy rendering or checkout values."""
import copy
import json
import sqlite3
from pathlib import Path
import plotart_gallery_pages as P

root = Path(__file__).resolve().parents[1]
# Use a published package only as a read-only fixture; no artist is enrolled by this test.
pkg = None
for candidate in sorted((root / "plotart" / "artists").glob("*/gallery.json")):
    p = json.loads(candidate.read_text(encoding="utf-8"))
    if any(w["availability"] == "available" for w in p["works"]):
        pkg = p
        break
assert pkg is not None, "A published artwork fixture is required"
work = copy.deepcopy(next(w for w in pkg["works"] if w["availability"] == "available"))
work.pop("framing_option", None)
notice = "Framing available — enquire for options"
legacy = P.artwork_body(pkg, work, None, None, preview=True)
assert notice not in legacy
for option in ("framed", "unframed", "optional", "bespoke"):
    selected = {**work, "framing_option": option}
    html = P.artwork_body(pkg, selected, None, None, preview=True)
    assert (notice in html) == (option in ("optional", "bespoke"))
    assert ("<dd>Already framed</dd>" in html) == (option == "framed")
    assert ("<dd>Supplied unframed</dd>" in html) == (option == "unframed")
    assert 'data-pa-track="artwork_enquiry"' in html
    assert P.price_line(work) == P.price_line(selected)
    assert notice not in P.artwork_body(pkg, {**selected, "availability": "sold"}, None, None, preview=True)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE artworks (id TEXT PRIMARY KEY)")
db.execute("INSERT INTO artworks VALUES ('existing')")
db.executescript((root / "worker/plotart-studio/migrations/0042_artwork_framing.sql").read_text())
assert db.execute("SELECT framing_option FROM artworks").fetchone() == (None,)
for option in ("framed", "unframed", "optional", "bespoke", None):
    db.execute("UPDATE artworks SET framing_option=?", (option,))
try:
    db.execute("UPDATE artworks SET framing_option='invalid'")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("Invalid framing option accepted")
print("Framing: legacy, four options, enquiries, price independence and migration pass")
