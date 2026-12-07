# DISC-032 · The Supper Club at Home: search-focus revision

Status: prepared for founder review; not approved for production deployment. Branch `claude/wizardly-thompson-9aclj2`. Nothing merged or deployed. No Search Console indexing request has been made.

## Request and baseline

Request (6 December 2026): make the existing page answer “How can I host a supper club at home in Ireland?” for an Irish homeowner. Keep the URL, the editorial name and the Before/Possible slider.

Search Console baseline, Ireland, Web, 6 November to 3 December 2026 (founder-supplied):

- The page had 3 impressions and 0 clicks.
- The exact query “supper club at home” had 1 impression at position 6 and 0 clicks.

This revision makes no ranking claim.

## Changes

- **Title.** “Home Supper Clubs in Ireland: Hosting a Chef at Home | PlotNua” becomes “How to Host a Supper Club at Home in Ireland | PlotNua”.
- **Meta description.** Rewritten around the hosting question: a short answer, first steps, the chef’s and homeowner’s roles, and what to confirm before taking paid bookings. It is 157 characters long.
- **JSON-LD WebPage.** The name and description follow the new title. `dateModified` changes to 2026-12-06. The types are unchanged (WebPage and BreadcrumbList only).
- **H1.** There is still exactly one H1: “How to host a supper club at home in Ireland”, followed by the editorial name, “The Supper Club at Home”.
- **Discovery question.** “What if your home could become someone else’s favourite restaurant?” stays in the hero as the first sentence of the intro. This follows the precedent in GARDEN-ROOMS-IRELAND-SEARCH-FOCUS-2026-10-26.md.
- **Mobile title and slider.** The compact mobile title and the pn-compare hero are unchanged.
- **Short answer.** A new “Short answer” section (`#short-answer`) is the first section in `<main>`. It contains:
  - a concise answer;
  - a six-step first-steps checklist that links to Three ways, What makes a room work, Who brings what and Before the first ticket;
  - the qualification that several details are still being confirmed and that this is not legal, tax or insurance advice.
- **Source of the new copy.** Every statement in the new section restates guidance already on the page:
  - food registration;
  - written allergen information;
  - telling the home insurer;
  - advice on planning, fire safety and drinks;
  - home rules;
  - written agreement with the chef;
  - starting with one evening;
  - Model 2 is not yet a proven model in Ireland.

  It adds no new claim, figure, exemption or authority finding.
- **Existing content.** All other sections, cautions, provisional notes and sources are unchanged.
- **Sitemap.** The page’s `lastmod` is now 2026-12-06. The URL, priority and `index, follow` are unchanged, and so are the canonical and `robots.txt`.
- **Search index.** `search-index-v1.json` was rebuilt. Only `poss-supper-club-at-home` changed, because it takes its title and standfirst from the page. The record count is still 837.
- **Contextual link.** In The Outdoor Room (DISC-035), the Outdoor Kitchen card’s “Best for” line now ends “Thinking of cooking for paying guests? See how to host a supper club at home in Ireland.” The link text is descriptive.

## Proof changes (atlas-tools/prove-disc032-page.py)

- **S3.** S3 now expects the exact new H1, the editorial name inside it, the exact search title, and the Discovery question in the hero copy.
- **S12 (new).** The short answer must be the first section in `<main>` and must keep its checklist (five or more steps), its four in-page links and the advice qualification.
- **Pre-existing failures fixed.** Before this change, the proof already failed on the clean page in two places, because of later site-wide releases:
  - S5 required unversioned `pn-compare.css` and `pn-compare.js` URLs. It now accepts an optional `?v=` cache-busting suffix.
  - S8 counted the `mailto:` in the site-wide analytics script, which classifies click events. S8 now scans the body from `<body>` to the footer, with scripts excluded.

  Neither change stops either check catching a real fault.
- **Planted faults.** There are six new planted faults, including a body `mailto:` outside scripts. `--launch --prove`: 24 planted faults, 0 not caught.

## Validation

- `prove-disc032-page.py --launch`: OK (S1–S12). `--launch --prove`: 24/24 caught.
- `prove-disc035-page.py`: OK (O1–O19).
- `prove-compare-hero.py`: OK on 22 pages.
- Identity check OK; header check OK; premium locks OK.
- Search index `--check`: 14 guards. Search rail `--check`: 12 guards.
- Journey contract held: 93 checks, and its self-test passes.
- Results publication gate: complete. Image-rights self-test: pass.
- Site build (`--mode test`) and `prove-site.mjs`: 2294 passed, 0 failed.
- `git diff --check`: clean.
- Playwright, served statically as on GitHub Pages, at 1440, 1280 × 720, 390 (iPhone 13) and 320:
  - the title, canonical and robots meta are as expected;
  - there is one visible H1;
  - there is no horizontal overflow, no duplicate ID and no broken in-page anchor;
  - there are no script errors;
  - the slider responds to the keyboard;
  - the checklist links scroll to their sections;
  - the Outdoor Room link resolves to this page.
- Screenshots were inspected after dismissing the consent banner. On desktop the hero copy stays clear of the slider handle. On mobile the H1 sits below the image.

## Not verified

- **Live production.** Not checked: plotnua.ie is not reachable from the preparation environment.
- **Google URL Inspection.** Not checked: the connected Search Console source (performance data only) offers no URL Inspection. Google’s indexing status and selected canonical are therefore unconfirmed.

## After release

Compare like-for-like Ireland/Web periods for the page and the exact query “supper club at home”. Request indexing only after the founder approves deployment.
