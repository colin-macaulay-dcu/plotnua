# PN-FDR-2026-12-05-D5-POSSIBILITY-REVEAL-BEFORE · Founder decision: remove the Possibility Reveal BEFORE image

**Date:** 5 December 2026  **Decided by:** Colin MacAulay (founder)  **Surface:** none (the image was no longer on any page)

## Decision
Remove the October 2026 Possibility Reveal BEFORE image (the locked composite "L1-plus-L2A", 18 Oct 2026) from the website. Third-party reference photographs were used in developing it, no licence for them is recorded, and the decision record that would have approved its publication was never signed.

## What this change removes
- `assets/possibility-reveal/img/`, which held:
  - `house-L1-L2A-1376`, `house-L1-L2A-2064` and `house-L1-L2A-2752`, each in `.avif`, `.jpg` and `.webp` (9 files);
  - `encodings.json`, which described them.
  These were added in commit `d0b5456`, had no provenance record, and were still publicly served even though no page linked to them.
- `assets/possibility-reveal/stage-snippet.part`, the only file that embedded those images. The component has not been mounted on any page since H6 replaced it on 26 Oct 2026.

## Also in this change
- `atlas-tools/build-possibility-reveal-component.py` and `atlas-tools/build-possibility-reveal-images.py` now refuse to run, so the image and the component cannot be recreated or remounted.
- `assets/possibility-reveal/component-record.json` records the retirement.
- The layers in `assets/possibility-reveal/layers/` stay. The staged TimberIN composite and its containment proofs depend on them.
- The historical governance drafts that name these files are left unchanged as records.

## Not changed
- **The H6 v7 homepage hero stays exactly as it is.** The founder stated on 5 Dec 2026 that no third-party property-listing photograph was used to make it. Its 22 records gain that statement as `reference_disclosure.founder_statement`. Their status stays UNCERTAIN, because the prompts and other conversation inputs are still unrecorded, and the founder-attested form requires that status.
- No safeguard, validator rule, payment, privacy or personal-data restriction is changed.

## Limits
- The files remain in the repository's git history. Rewriting history is not done here (force-pushes are prohibited); any further step is a separate founder decision.
- Release follows the normal founder-approved release process.
