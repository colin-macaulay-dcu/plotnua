# PN-FDR-2027-01-02-GARDEN-OFFICE-PRICE-SUMMARY

**Founder instruction, 2 January 2027:** prepare one reviewable pull request for the existing Garden Offices in Ireland page (`garden-offices-ireland.html`): a price-led title, a compact summary sourced from the five current comparison records, and a prominent link to the full comparison on Living in the Garden. Preserve all price qualifications and test the link on mobile. Do not publish.

**What was prepared**
- Same address and canonical. New search title and description; the main heading leads with prices.
- A summary of the five rooms, written by `atlas-tools/build-lg-office-compare.py` from `atlas-tools/lg-office-compare.json`, the same records and rules as the full comparison. Each qualification is carried word for word, the longer ones under "Conditions".
- The full comparison is unchanged and stays on Living in the Garden (PN-FDR-2026-12-31-LG-OFFICE-COMPARISON).

**When a price passes its last day** (first: 5 May 2027): the browser refuses the figure at once, as on Living in the Garden. The daily price job cannot commit this page, because its workflow names the files it may change and a workflow file needs the founder's own merge. The check warns until the page is rebuilt.

**Not covered:** release. Production waits for the founder's approval; this record sits under `governance/`, a protected path, so the change is never classified as routine.
