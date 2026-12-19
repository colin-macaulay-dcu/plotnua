# Price-presentation hold

- Tool: atlas-tools/publish-presentation-hold.py (hold-only; downstream steps from publish-targeted-update.py)
- Built on commit `74bf743aa328`
- Register: atlas-tools/price-presentation-holds.json
- Mode: APPLY

## Products (only priceSafeForMatching, priceBasisConfidence and priceEvidence.presentationHold move)

| Product | Organisation | Safe for matching | Basis confidence |
|---|---|---|---|
| `rec45XRwQ4qqGCQbv` Premium Composite Garden Room 3m × 3m | East Coast Carpentry | False → False | UNSAFE → UNSAFE |
| `recMklMPlZN6DAmwc` Premium Composite Garden Room 4m × 3m | East Coast Carpentry | False → False | UNSAFE → UNSAFE |
| `recN0bJ1hnq0gaZ2R` Premium Composite Garden Room 5m × 3m | East Coast Carpentry | False → False | UNSAFE → UNSAFE |
| `rec8hgSQtX38xqHdZ` Premium Composite Garden Room 5m × 4m | East Coast Carpentry | False → False | UNSAFE → UNSAFE |
| `rechrLK9CR0ukDXrY` Premium Composite Garden Room 5m × 5m | East Coast Carpentry | False → False | UNSAFE → UNSAFE |

Search universe pin re-frozen `c3e72c8cbfb32902…` → `1f1512a666e00dec…`

## Validation

- OK validate_garden_room_universe
- OK validate_garden_room_detail_evidence
- OK detail partitions + index
- OK imagery guards (--prove)
- OK image-rights manifest matches records
- OK image-rights gate (scan-html)
- OK image provenance
- OK maker explorer --check
- OK search index --check
- OK maker product links --check
- OK preview-request hold --check
- OK prove-atlas-a

## Files that change

- atlas-tools/build-search-index.py
- garden-room-recommendation-universe-v1.json
- governance/SEARCH-V1-CONTRACT.md
- search-index-v1.json
