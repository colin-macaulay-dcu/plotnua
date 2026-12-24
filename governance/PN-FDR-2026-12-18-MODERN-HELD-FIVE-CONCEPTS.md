# PN-FDR-2026-12-18-MODERN-HELD-FIVE-CONCEPTS

**Decision-maker:** Colin MacAulay (founder) · **Date:** 18 December 2026 · **Status: PREVIEW, awaiting founder review**

## Instruction

Pick up the separate five-image batch (`modern-garden-rooms-held-five/`). Use `generation-prompts.json` to match the PNGs to their card IDs and record the prompts and hashes. Preview the three Adman renders and the Steeltech combo wherever those cards still appear. Keep the Concept Modular Signature Office in preview until its exterior is verified.

## Provenance

- **Generation:** OpenAI ImageGen in ChatGPT, 18 Dec 2026, from **text prompts only**. Every entry in `generation-prompts.json` (SHA-256 `81984a39f7ff79790fcf79a8d98471dd2e141f31055e3e94e361d7fbade58d58`) gives `reference_inputs: []`.
- **Credentials:** each original PNG carries an OpenAI C2PA credential (trainedAlgorithmicMedia) with no ingredients.
- **Matching:** each prompt was matched to its image by original filename and card ID, and each original's SHA-256 was verified against the file.
- **Derivatives:** Pillow LANCZOS 1536×1024 → 1200×800, WebP q86 m6.

| Original | Card | Original SHA-256 | WebP | WebP SHA-256 |
|---|---|---|---|---|
| adman-multiroom-3x3.2.png | recagT4dAtSxxdqv4 | `db84dc27348793ac7b27384e0344160b17b8f09f4a7917843794899704791b28` | `assets/img/b620cbca1f559f4d.webp` | `b620cbca1f559f4d53c35ef7f5c7cc92a58b5ecd89a7228fc6e4f8e4c345a03f` |
| adman-multiroom-3x4.2.png | recXi7u4Hv7tTcB80 | `fe1b9f7527af37fa66b2cbc80d9a347eb50dff50b7239f5ab531b69e0c9af9b0` | `assets/img/814376cef75bf8ac.webp` | `814376cef75bf8ac180468604a73713eb317248a196031a897211018a73b0441` |
| adman-multiroom-4x9.2.png | recUpbnPlPJO7N2wa | `62f8085a842dc898b93c80e63adf426b3622ef3f8e2aa4b074e83634b2f746c7` | `assets/img/8591e7dccae969a1.webp` | `8591e7dccae969a1c3f7522f9a44a4b4b9d973f4bbfed27ff403b07ed9e24387` |
| steeltech-office-combo-6x3-grey.png | recMoOtahhXPEK7xM | `3254f4922368976e35929e238ee62dc408b3a22478ecee7c7d3105de015a5a37` | `assets/img/03ecc78a0bc62de6.webp` | `03ecc78a0bc62de653eba92e22fce66811d0b9bb69fa8518b99d9ddeb17b169b` |
| concept-signature-office.png | rec0lmoob3jo4FfNg | `c22a0d4fe51b2120ce4f03243ec86d9d375a7a5116dedc17957793f5a70902f0` | `assets/img/c24b39f4276e8b01.webp` | `c24b39f4276e8b0172e7616b49c4c3eacd32a5e877fb879a7620c14678503594` |

## Scope

- **Release candidates (commit 1):** Adman 3 × 3.2, Adman 3 × 4.2, Adman 4 × 9.2 and Steeltech 6 × 3 combo.
  - The 3 × 4.2, 4 × 9.2 and combo images replace "Image pending verification".
  - The 3 × 3.2 image replaces 6edf28bc, which is superseded and its file removed.
- **Preview only (commit 2, to be dropped before any release):** Concept Modular Signature Office. Its exterior (roof, colour, openings) is not verified.

## Guard

`FOUNDER_HELDFIVE_CARDS` pins each card's WebP and original SHA-256, path, Atlas id, product-card surface, exact caption, empty `reference_inputs` and permission NOT_GRANTED. These are standard recorded-prompt records for original concepts.

**Withdrawal, 24 Dec 2026 (PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-3):** `recMoOtahhXPEK7xM` Steeltech Home Office 6 m x 3 m Shed/Office Combo - grey (`03ecc78a0bc62de6.webp`) withdrawn by the founder after the visual accuracy audit. Provenance record and pinned card removed; the listing is text-only on Living in the Garden and, where used, on the Your Plot shortlist. The image file is kept on disk for now (deletion is a separate step).
