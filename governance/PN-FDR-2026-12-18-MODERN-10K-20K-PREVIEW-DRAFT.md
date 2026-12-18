# Modern · €10,000–€20,000 Garden Room preview (DRAFT, not a founder decision)

**Status: preview only. Not authorised for production.** Prepared 18 December 2026 from the handover archive `PlotNua-Modern-10k-20k.zip` (shortlist.md and six JPGs), which Colin asked to be passed straight to Claude.

## What the preview does

- It runs only with `?preview=modern-10k-20k`, on the garden-room shortlist, for Modern + €10,000–€20,000. Without the parameter the journey is unchanged: four verified cards from Concept Modular, Steeltech, Adman and East Coast Carpentry.
- It shows six curated cards. Five are modern options and the sixth is the Loghouse glamping pod in the existing pink card treatment, labelled "Plot Twist".
- Every image carries an "AI illustration" chip on the image and a caption beneath it. Each caption names any material difference from the supplier's listed product.
- Each card shows the published price and what that price buys, with a "Check before you budget" list of exclusions.
- Only East Coast Carpentry's €18,950 is presented as an installed, VAT-inclusive price.
- None of the six is presented as a verified budget match. The five makers not yet in Atlas have no Save or Details actions.

## Six images: what is known and what is missing

| Card | Web asset | SHA-256 (WebP) | Source JPG SHA-256 |
|---|---|---|---|
| SteelFrame Garden Room | assets/img/73d06afe65d0c6fd.webp | 73d06afe65d0c6fdb593074a498fb78eeb11b5beab28de22e065e3d805ca7c4f | 267554848e5c5c2f46b57877f0534f696b2f14df804c9a20e0c722c5e0bc42e7 |
| East Coast Carpentry 4 × 3 m Premium Composite | assets/img/e262c8dd3c456fce.webp | e262c8dd3c456fcec005c1287f2f40641d119a1db763a0b1a3e0557da7b63193 | 679ed2356beafef0b461dcf5726f6b41bfebbb44faa8f086f557db297ef855ab |
| MyModular Moderno 8 | assets/img/564aef94faef4cfb.webp | 564aef94faef4cfbf1d7e1e2a3342f7d0e6730ed901194047b545e62b8889023 | 7ccd20b9fe23dc5230594adf5936d46bca8b6fb988f1f4592e6f6dd0f9e702b9 |
| Future Gaff Florence 15 m² | assets/img/b4f62abc726bf865.webp | b4f62abc726bf865954e1acb3427b66d389851142f674c5d37bf7e385b18a6e3 | d903b2c88ea393ca2ebfa364ab2dcbda187fb1c0c0ba69cf8debd46e83c067a2 |
| Shed Factory Ireland 16 × 10 Ultimate OMG | assets/img/72a1f2aefd17de23.webp | 72a1f2aefd17de239ace416612c80a66eea80a5f92fbab93188a903761dda64f | 38c879ab73ee3c72724335fa0c5bf8dc45553cfcc9fc94bc60675b26a13cdd70 |
| Loghouse 4 × 6 m Glamping Pod (Plot Twist) | assets/img/24807af4be1b0a9b.webp | 24807af4be1b0a9bc436e6651d8dc38e60f36d72c86e367632cd733a7bbe5766 | 1819e9d77bcf6d2e898fdd3b5a6b39c0e972c610f30a9b36623f8abd19f2848e |

- **Known.** The handover describes all six as "representative AI illustrations". On 18 Dec each was compared with the supplier's own product images, and none is a recreation of a supplier photograph. The scenes, viewpoints and settings all differ.
- **Missing.** The handover gives no generator tool, generation date, prompt or reference inputs, and the JPGs carry no embedded metadata.
- **Consequence.** The register's rule is "Establish what made the image, from real knowledge. If that is not available, do not declare it." So the six images are **not declared**, and `validate-image-provenance.js` fails P1 on this branch. That is the correct result.
- **Before production:** record each image's tool, date, verbatim prompt and reference inputs, and make a founder decision for the product-card surface. That decision would be pinned by hash, as for PN-FDR-2026-12-17-GARDEN-ROOM-COVERAGE-CONCEPTS.
