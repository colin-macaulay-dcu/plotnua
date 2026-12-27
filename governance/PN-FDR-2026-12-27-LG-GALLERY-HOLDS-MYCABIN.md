# PN-FDR-2026-12-27-LG-GALLERY-HOLDS-MYCABIN

**Decision (Colin MacAulay, founder, 27 Dec 2026):** "MyCabin.ie declined the pilot, so add the Laois listing to the reversible Garden Rooms gallery-only holds, ensuring the maker card no longer appears there, and retain Atlas records. Do not generate imagery or follow up with MyCabin."

**Change:** three rows added to `atlas-tools/prototypes/garden-buildings/lg-gallery-holds.json`. These are all three MyCabin.ie Garden Rooms listings in the gallery:
- Laois Garden Room 3m x 3m (Compact) `recTM01YMlTcsXklz`, which was the card's lead;
- Longford Log Cabin 5.9m x 4m `recwd3uklYw7vQtRA`;
- Donegal Garden Room 5.9m x 5.9m `recvUQBsJHuZkZpKq`.

Holding all three is the only way to keep the maker card off the gallery. Holding Laois alone would let Longford lead the card.

**Not changed:**
- Atlas records, the catalogue universe, Your Plot and search.
- The image decline IPO-MYCABIN-20260917.

**Reversible:** remove the rows and rebuild.

**Basis:** MyCabin's 17 Sep 2026 reply, read restrictively as declining both the image request and the enquiry pilot.

**Garden Homes (later the same day):** "Colin also authorizes removing the MyCabin.ie maker card from the public Garden Homes gallery, in addition to Garden Rooms."
- Added row: Two Bedroom H Log Cabin `recI11umptgnSn2zE`, `"collection": "homes"`. It is MyCabin's only Garden Home, so the card leaves the Garden Homes gallery (10 → 9 makers).
- `build.py` now supports homes rows.
