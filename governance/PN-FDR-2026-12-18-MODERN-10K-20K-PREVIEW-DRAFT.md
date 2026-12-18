# Modern · €10,000–€20,000 Garden Room preview (DRAFT, not a founder decision)

**Status: preview only. Not authorised for production.** This is the 18 December 2026 revision of draft PR #255.

## Six cards

The preview opens only with `?preview=modern-10k-20k`, for Modern + €10,000–€20,000. Without the parameter the journey is unchanged.

| Slot | Product | Basis |
|---|---|---|
| 1 | Adman Multiroom 3 m × 4.2 m (`recXi7u4Hv7tTcB80`) | Atlas price record `rec6P2loZeEV7cPAj`: €11,250, VAT included, Standard Price, Verified, checked 17 Dec. Installed. Base and mains connection excluded. |
| 2 | Steeltech Home Office 3 m × 3 m grey (`recyZV6ZptbMTyXvC`) | Atlas `recQoUhNKE71GoREz`: €11,490, VAT included, Standard Price, Verified, checked 17 Dec. Concrete base required; installation scope not stated. |
| 3 | East Coast Carpentry Premium Composite 4 m × 3 m (`recMklMPlZN6DAmwc`) | Atlas `recIszql4JDtqnQmH`: €18,950, VAT included, Standard Price, Verified. Installed. Dublin and Wicklow only; SWA connection separate. |
| 4 | Shed Factory Ireland 16 × 10 ft Ultimate OMG | Published price, not an Atlas record, so not a budget match. |
| 5 | SteelFrame Garden Room | Published price range, not an Atlas record, so not a budget match. |
| Plot Twist | Loghouse 4 × 6 m glamping pod | Catalogue price with options, 2026 booklet p. 59. |

Slots 1–3 are rendered by the standard shortlist card and use their founder-approved concept images:
- Adman: `7a30f666bc424662`
- Steeltech: `c42f5b222da8e843`
- East Coast Carpentry: `c54ff25e413b6ae7`, prompt "one anthracite glazed entrance door and one separate window"

**Removed from the first revision:**
- Future Gaff Florence: its modern finish has no separate price.
- MyModular Moderno 8: unit-only price, and the page contradicts itself on delivery.
- The six handover JPGs: no generation record.

**Excluded from the main slots:**
- Concept Modular: its Atlas records are "Starting From" prices excluding VAT.
- Loghouse Hybrid: Loghouse is already the Plot Twist maker.

## New images (slots 4, 5 and Plot Twist)

No supplier-approved image exists for these three makers. Each new image is a deterministic vector drawing, made from the supplier's published written specification only. The drawing script is `atlas-tools/draw-modern-10k-20k-spec-illustrations.py`, SHA-256 `0c485d146ea58e13a9624b15067ceed1691552a45f33e3fa7e9582accadcf377`. Claude (Anthropic, `claude-opus-5-5`) wrote the script on 18 Dec 2026 and ran it with Python and cairocffi; no image model was used. Reference inputs: none.

| Asset | SHA-256 (WebP) | Drawn from |
|---|---|---|
| assets/img/ae21b3ecdfdb6885.webp | ae21b3ecdfdb6885926a22d1d08e3fd2f7f0ff49f146024d2e748b09dba95cf2 | Shed Factory listing: 4880 × 3050 mm, pent roof 2450 to 2300 mm, anthracite uPVC, one PVC double door, two windows, no decking |
| assets/img/d6eca2ff58ce8dcf.webp | d6eca2ff58ce8dcf9587cebbfe1377d118f69cc0aa3771b372ca94ca6c4ee2a6 | SteelFrame listing: 4 × 3 m option, 40 mm panels, composite front, one half-glass PVC door, one large window |
| assets/img/f2020b9335f411c2.webp | f2020b9335f411c2fdf293ffb71fe0a0de50146bb737bc88755d8c1f0524ada0 | Loghouse catalogue: curved shingle shell, timber end walls, double door, block-pad foundation option |

The verbatim prompt (the written specification passed to the script) is recorded in `image-provenance-records.json` for each image.

**Guard status:** the provenance guard refuses these three images on P5, P6 and P7. The records correctly say they show a named product on a product card and have no named human review. Release needs a founder decision, pinned by hash as for earlier batches.
