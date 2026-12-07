# Discovery Library search map, and search-focus batch 1 (6 December 2026)

Status: **prepared for founder review**. Nothing here is published. Release only through the existing release
process (`atlas-tools/release/request-release.sh`), after approval.

This record applies the homeowner-search approach from DISC-032, The Supper Club at Home (PR #180), to the
published Discovery Library. It has two parts:

1. a search map covering every published Discovery (24 pages);
2. the first batch of page changes: The Underground Swimming Pool, The Borrowed Garden and Hidden Cars.

The governed on-site search map (`atlas-tools/search-topic-map.json`) is **not** changed. It holds
founder-approved synonyms for PlotNua's own search, and it is separate from this Google search map.

## Sources and their limits

- **Search Console:** Windsor `searchconsole` connector, property `sc-domain:plotnua.ie`. Window: 6 November to
  5 December 2026 (the connector's free plan returns 30 days only; no upgrade was made). Country Ireland, all
  devices, page × query. A query with one or two impressions is weak evidence and is marked as such.
- **URL Inspection:** not available through the connector. Indexing status and Google's selected canonical are
  unverified for every page.
- **Search results:** the web-search tool available here returns US results, not Irish rankings. It was used to
  judge the **intent** of results (project research, product shopping, booking a service, public attraction) for
  the batch 1 topics only. Other pages are marked "not inspected".
- **Page evidence:** every proposed answer is drawn from what the page already says. No new claim, price,
  supplier or authority finding is proposed here.

Phrase marks: **O** = observed in Irish Search Console data (impressions / average position); **P** = proposed,
not yet observed. "Weak" = one or two impressions.

## Overlaps with the guides

| Guide | Irish impressions (30 days) | Overlap |
|---|---|---|
| `garden-room-prices-ireland.html` | 640 (3 clicks) | Ranks better than Living in the Garden for "garden rooms ireland" (26 impressions, position 14, against position 32), and takes the garden office and garden pod queries. Also receives sunroom and orangery queries (positions 70–85) that Extend the House targets. |
| `garden-saunas-ireland.html` | 132 | Ranks better for "garden sauna cabin ireland" (position 16) than Garden Retreat (position 58). |
| `garden-offices-ireland.html` | 50 | Office intent sits with this guide and the prices guide, not with a Discovery. |

Recommendation: let each guide own its buying intent (prices, office, sauna). Point each Discovery at the question
the guide does not answer. That way the Discovery and the guide link to each other rather than compete.

## The map

| # | Discovery (editorial name, canonical URL) | Primary homeowner question | Search phrases | Candidate search title / H1 | Practical answer that should come first | Overlap |
|---|---|---|---|---|---|---|
| 1 | **The Underground Swimming Pool**, `/discovery-underground-swimming-pool.html` | Can I build an underground swimming pool in Ireland? | O "underground swimming pool" (1, position 4; weak). In UK data only: "swimming pool underground" (21), "underground swimming pool" (13, position 21). P "basement swimming pool ireland" | **Batch 1:** "Can You Build an Underground Pool in Ireland?" / "Can you build an underground swimming pool in Ireland?" | An enclosed pool room below the garden or house, not an open-air in-ground pool. It has been done; it is a basement project first; planning likely; no published Irish prices | Natural Swimming Garden: an outdoor alternative, already linked descriptively. Hidden Shelter: below-ground engineering, but a different intent |
| 2 | **The Borrowed Garden**, `/discovery-the-borrowed-garden.html` | Where can I grow vegetables if I don't have a garden? | No Irish rows. P "allotments [county]", "community garden near me", "garden sharing ireland" | **Batch 1:** "Where to Grow Vegetables Without a Garden in Ireland" / "Where can you grow vegetables if you don't have a garden?" | Council allotments and community gardens first (some lists full or closed); garden sharing as another route; homeowners go straight to the things to settle | Resourceful Garden: growing in your own garden; now links here with descriptive text |
| 3 | **Hidden Cars**, `/discovery-hidden-cars.html` | How can I fit two cars in a small driveway? | O "stacking parking" (5, position 90), "residential parking lift" (1, position 8; weak), "vertical parking ireland" (1, position 1; weak), "parking garage solutions ireland" (1; weak). P "car stacker ireland", "driveway car lift" | **Batch 1:** "Car Stackers & Driveway Car Lifts in Ireland" / "How can you fit two cars in a small driveway?" | Stacker, concealed lift or underground garage; sold in Ireland, but no completed private Irish installation found; groundwater first; planning engaged; survey; no published prices | Driveway Income, Hidden Bins and Hidden Flood Barrier link in already |
| 4 | **The Supper Club at Home**, `/discovery-supper-club-at-home.html` | How can I host a supper club at home in Ireland? | O "supper club at home" (1, position 6; weak), "supperclubs" (1; weak) | **In PR #180, not repeated here:** "How to Host a Supper Club at Home in Ireland" / "How to host a supper club at home in Ireland" | PR #180's short answer and first-steps checklist | Outdoor Room links in (PR #180). Baseline 6 Nov–3 Dec 2026: 3 impressions, 0 clicks |
| 5 | **Stay in the House You Love**, `/discovery-stay-in-the-house-you-love.html` | How much does a home lift cost in Ireland? | O "home lifts" (24, position 44), "residential lifts" (21, position 33), "home lifts ireland" (19, position 46), "domestic lift cost ireland" (12, position 45) | "Home Lifts in Ireland: Costs, Grants & Types" (current, keep) / "How much does a home lift cost in Ireland?" | The advertised starting price and grant ceiling already on the page, the four lift types, and "start with your house, not the lift" | None found. Biggest impression volume (410): **batch 2 priority** |
| 6 | **Extend the House**, `/discovery-extend-the-house.html` | How much can I extend without planning permission in Ireland? | O "how much can you extend without planning permission ireland" (16, position 90), "house extension cost ireland" (5, position 62), "orangery planning permission ireland" (5, position 45) | "How Much Can You Extend Without Planning in Ireland?" / same question | The 45 m² allowance and its conditions, then the extension types and cost make-up | Garden room prices guide (sunroom, orangery); Outdoor Room (glass rooms). **Batch 2** |
| 7 | **Living in the Garden**, `/discovery-living-in-the-garden.html` | Can you live in a garden room in Ireland? | O "garden rooms ireland" (19, position 32), "garden pods ireland" (11, position 40), "garden rooms" (8, position 51) | Keep the current title. H1 already carries "Garden Rooms in Ireland". A question H1 should be decided with the guide | What changed in July 2026; garden room against garden home; the exemptions | **Prices guide ranks better.** Founder decision: the Discovery takes the "live in it / planning" question and links to the guide for prices |
| 8 | **Garden Retreat**, `/discovery-garden-retreat.html` | Hot tub, cold plunge or sauna: which suits an Irish garden? | O "turnkey garden sauna ireland" (7, position 71), "garden sauna cabin ireland" (1; weak) | Keep the current title until PR #141 is resolved | Published Irish prices from the page, the space each needs, running costs, the 30 m² limit | **Saunas guide ranks better** for sauna queries. Open PR #141 (AromaBuff feature) touches this page: do not batch until it is settled |
| 9 | **Home Exchange**, `/discovery-home-exchange.html` | How does home exchange work in Ireland? | O "house swap ireland" (3, position 32), "what is a home exchange" (3, position 29), "home exchange ireland" (2, position 12). Off-intent: "swap a lease ireland" (44, position 27) is tenancy swapping, which the page does not serve | "House Swap Ireland: How Home Exchange Works" (current) | From first message to handing back keys; insurance; letting rules | Open PR #10 (Home Exchange SEO, 26 Oct) must be resolved first |
| 10 | **The Hidden Shelter**, `/discovery-the-hidden-shelter.html` | Can you build an underground bunker in Ireland? | O "underground bunker ireland" (10, position 11), "bunkers in ireland" (4, position 9), "underground bunkers ireland" (4, position 4), "does ireland have underground bunkers" (3, position 9) | "Underground Bunkers in Ireland: Family Shelters" / "Can you build an underground bunker at home in Ireland?" | Design, the overseas prices the page reports, planning and engineering questions | Underground Swimming Pool (below-ground build). Good positions already: **batch 2 candidate** |
| 11 | **The Natural Swimming Garden**, `/discovery-natural-swimming-garden.html` | Can I have a natural swimming pool in my garden in Ireland? | O "natural swimming pool ireland" (8, 1 click, position 11), "natural pool" (5, position 7), "natural swimming pond" (2, 1 click) | Current title fits | How they work, the space needed, Irish examples, planning, safety, cost | Underground Swimming Pool (linked) |
| 12 | **The Home You Build**, `/discovery-the-home-you-build.html` | How do I build my own house in Ireland? | O "build your own house ireland" (4, position 38), "self build homes" (5, position 49), "turnkey timber frame homes" (6, position 51) | "Self-Build in Ireland: Kit, Modular & Timber Homes" (current) / "How do you build your own home in Ireland?" | The stages, methods compared, and the paperwork that sets the pace | None found |
| 13 | **The Outdoor Room**, `/discovery-the-outdoor-room.html` | What does a pergola or veranda cost in Ireland? | O "verandas" (13, position 56), "veranda" (12), "glass rooms ireland" (9, position 87), "pergola" (4, position 16) | Current title fits | Advertised prices from the page and what moves them; what needs planning | Extend the House (glass rooms, sunrooms); Supper Club (PR #180 link) |
| 14 | **A Home for Art**, `/discovery-a-home-for-art.html` | How can I have original art in my home without buying it outright? | O brand and generic only ("art host", "artist", "plotart"; weak) | Current title fits | Host, live with or buy; the three things to settle | PlotArt: preserve the PlotNua/PlotArt distinction |
| 15 | **Above and Beyond**, `/discovery-above-and-beyond.html` | Can I build a treehouse in my garden in Ireland? | No Irish rows. P "treehouse ireland", "treehouse planning permission ireland" | Current title fits / "Can you build a treehouse in an Irish garden?" | Why most ready-made options stay under 3 metres; the practical questions | Living in the Garden (garden structures) |
| 16 | **Driveway Income**, `/discovery-driveway-income.html` | Can I rent out my driveway in Ireland? | O "can i rent my driveway for parking" (2, position 10; weak), "driveway tax" (1; weak) | Current title fits / "Can you rent out your driveway in Ireland?" | Tax, insurance and what planning law does not settle | Hidden Cars (links out) |
| 17 | **The Hidden Bins**, `/discovery-hidden-bins.html` | How can I hide wheelie bins at the front of my house? | O "hidden bins" (1; weak). P "wheelie bin storage ireland" | Current title fits | The three storage options and the 2026 planning change | Hidden Cars (links out) |
| 18 | **The Hidden Flood Barrier**, `/discovery-hidden-flood-barrier.html` | How can I stop floodwater coming up my driveway? | No Irish rows. P "flood barrier for driveway ireland" | Current title fits | Start with flood risk; what self-rising barriers can and cannot do; interim options | Hidden Cars (links out) |
| 19 | **The House as a Power Station**, `/discovery-house-as-power-station.html` | How can my house make and store its own electricity? | O brand only ("tandem compute ireland"; weak). P "solar battery grant ireland", "sell electricity back to grid ireland" | **Mismatch:** the title leads on data-centre heat; the description leads on solar, batteries and SEAI grants. Founder decision on which leads | The four parts working together; what you can do now | None found |
| 20 | **The Neighbourhood Parcel House**, `/discovery-neighbourhood-parcel-house.html` | Can I receive my neighbours' parcels for them? | O "neighborhood parcel" (1; weak) | Current title fits | "Not here yet"; the responsibilities | None found |
| 21 | **The Reinvented Interior**, `/discovery-reinvented-interior.html` | Can you print a picture directly onto a wall? | O "printed walls" (2, position 36), "wall printing" (1; weak), one supplier's name | "Wall Printing in Ireland: Printed Walls & Interiors" / "Can you print directly onto a wall?" | Direct-to-wall printing first, then the other surfaces | None found. Its H1 ends with a full stop ("The Reinvented Interior."): check whether that is intended |
| 22 | **The Resourceful Garden**, `/discovery-the-resourceful-garden.html` | How can I grow more of my own food in an Irish garden? | No Irish rows. P "grow your own vegetables ireland", "underground root cellar ireland" | Current title fits | Growing, storage, composting, greenhouses, with the planning limits | Borrowed Garden (now linked with "where to grow vegetables without a garden") |
| 23 | **The Water Wall**, `/discovery-the-water-wall.html` | How can I store rainwater in a small garden? | O "stormwater storage" (1; weak) | Current title fits | How slim storage walls work and what they ask of a garden | Resourceful Garden (water butts) |
| 24 | **Your Home On Screen**, `/discovery-your-home-on-screen.html` | Can I rent my house out as a film location in Ireland? | No Irish rows. P "rent house as film location ireland" | Current title fits | How location hire works; what to agree | None found |

### Search-result intent (batch 1 topics, US results, inspected 6 December 2026)

- **Underground pool:** results mix public-pool supply (Swim Ireland), in-ground pool kits (product shopping) and
  architect-led basement projects (project research). The page serves project research, so it says plainly that
  it covers an enclosed pool room, not an open-air in-ground pool.
- **Growing space:** council allotment pages with waiting lists, community gardens and a community gardens
  network. These are local public services, so the page points to them first and offers garden sharing as one
  route. It does not present itself as an allotment provider.
- **Garden sharing:** a few Irish community schemes. The page already lists the organisations and states that
  PlotNua does not arrange matches.
- **Car stackers:** international product pages and an old Irish newspaper article about a domestic supplier.
  This is shopping intent around a project question. The page keeps to its scope: parking systems, the Irish
  market, planning, ground and cost. It promises no price or installer.

## Batch 1: what changed

Each page keeps its URL, canonical, editorial name, visual identity, Before/Possible slider, evidence, sources and
qualifications.

| Page | Title | H1 (editorial name kept as `.d-h1-sub`) | Short answer (top of `<main>`) |
|---|---|---|---|
| Underground Swimming Pool | Can You Build an Underground Pool in Ireland? | Can you build an underground swimming pool in Ireland? | An enclosed room against open to the sky; planning likely; design factors; no published Irish prices; Irish and London examples; links to the practical side, planning and cost. "General information only, not engineering, planning or legal advice." |
| Borrowed Garden | Where to Grow Vegetables Without a Garden in Ireland | Where can you grow vegetables if you don't have a garden? | Allotments and community gardens (some lists closed); garden sharing; three routes: the organisations, the six things to settle (including telling your insurer), and the noticeboard |
| Hidden Cars | Car Stackers & Driveway Car Lifts in Ireland | How can you fit two cars in a small driveway? | Stacker, lift or underground garage; no completed private Irish installation found; groundwater first; planning engaged; specialist survey; no published prices; links to the Irish market and planning, cost, and the routes |

Also changed:

- **Meta descriptions:** all three are rewritten to match. On the Underground Swimming Pool, the JSON-LD WebPage
  name and description follow the title, and `dateModified` is 2026-12-06.
- **Page-local CSS:** one rule per page sets the longer question H1 smaller on wide screens (at least 1025 px, or
  landscape from 720 px). Without it, the H1 ran under the site header and over the "Before" label at 1280 × 720
  and 1440 × 900. The Underground Swimming Pool also gains the `.d-h1-sub` style that the other two get from the
  shared stylesheet.
- **Resourceful Garden:** the existing link to The Borrowed Garden now reads "where to grow vegetables without a
  garden".
- **`sitemap.xml`:** `lastmod` is 2026-12-06 for the three pages.
- **`search-index-v1.json`:** rebuilt. Only `poss-underground-swimming-pool`, `poss-the-borrowed-garden` and
  `poss-hidden-cars` change; there are still 837 records.

No new claim, figure, supplier or authority finding was introduced. Every sentence in the short answers restates
evidence already on its page.

### How the pinned guards accept the change

`atlas-tools/seo_search_focus_exemption.py` declares the change exactly:

- the short answer is fenced by `PN-SEARCH-FOCUS v1` markers and declared by the SHA-256 of its content;
- every other edit is an exact (old, new) text pair.

The Hidden Cars and Borrowed Garden guards strip the declared change before their pinned checks, as they already
do for the journey CTA. With the change removed, each page is byte-identical to `main` at 2eb272c, so every pinned
check still runs against the real content. A partial or edited form of the change is refused.
`prove-disc015-page.py` gains S15, which requires the declared change to be complete and verbatim. No snapshot was
re-pinned.

## Checks run (all pass)

- **Exemption and page guards:**
  - `seo_search_focus_exemption.py --self-test`: OK, with six planted faults per page plus markers on an
    undeclared page.
  - `prove-disc015-page.py`: OK (S1–S15).
  - Hidden Cars editorial guard: 22 passed.
  - DISC-025 content guard: OK, and `--faults` caught 17 of 17.
  - `prove-disc036/037/038-page.py`, `prove-premium-discovery-driveway-income.py` and `prove-compare-hero.py`
    (22 pages): all OK.
- **Shared checks:**
  - `build-identity-stage1.py --check`, `pn_header.py --check` and `prove-premium-locks.py`: OK.
  - `build-search-index.py --check`, `build-search-rail.py --check`, `prove-search-guards.py` and
    `prove-discovery-library-capability.py`: OK.
  - `validate-journey-contract.js` and its `--self-test`: OK.
  - `prove-results-publication-gate.mjs`, `validate-image-rights.js --self-test` and
    `validate-image-provenance.js`: OK.
  - `check_public_correspondence.py` and `generate_image_rights_manifest.py --check`: OK.
- **Build:** `plotnua_site_build.py --mode test` followed by `prove-site.mjs`: 2294 passed, 0 failed.
  `git diff --check`: clean.
- **Browser:** Playwright, served statically as on GitHub Pages, at 1440 × 900, 1280 × 720, 390 (iPhone 13) and 320
  wide, for all three pages:
  - the title, the canonical and robots `index, follow` are as expected;
  - there is one H1;
  - there is no horizontal overflow, no duplicate ID, no broken in-page anchor, no script error and no failed
    local request;
  - the slider responds to Home and End;
  - every short-answer link lands on its section;
  - the Resourceful Garden link opens The Borrowed Garden.

  The hero geometry was also measured at 1920 × 1080, 1366 × 768 and 1024 × 768: the H1 and eyebrow clear the
  header and the Before label at every size.
- **Not applicable:** `seo-pn-repin-premium.py --check` refuses on clean `main` as well. It is a one-off tool
  for the 26 November package, already applied, and not part of this batch.

## Known limits and gaps

- **Mobile H1s:** on phones and portrait tablets, Hidden Cars and the Underground Swimming Pool show the editorial
  name above the image and keep the H1 visually hidden. This is the existing one-title pattern, unchanged. The H1
  stays in the document, and each short answer repeats the question visibly near the top.
- **Landscape phones:** at 844 × 390 and 932 × 430 the H1 or eyebrow can touch the Before label on the
  Underground Swimming Pool and The Borrowed Garden. `main` already overlaps there on The Borrowed Garden.
- **Not verified:** live production headers (including any `X-Robots-Tag`), Google's indexing status and Google's
  selected canonical.
- **Search data:** Search Console history is limited to 30 days, and Irish search results were not observable.

## Live verification (batch 1)

**Live and verified: 7 December 2026, 13:37:35 UTC** (release check). Independent public check: 13:38:13 UTC.

- **Released commit:** `bf9bbecb47ee7d8fa1c53d95ff530c1b1e48e3bc`, "Release to production" run 47825608651 (founder-approved in `website-production`).
- **Host:** the `plotnua-site` Worker deployed it in run 47829855233. No second approval was needed: the deploy authority found the range approved. `plotnua-live-commit.py` reads LIVE = `bf9bbec`.
- **Cloudflare purge:** 4 URLs purged at 13:37:29 UTC (the three pages below and The Resourceful Garden).
- **Byte-for-byte live check (H5):** passed on all four pages; site health 56 checks, 0 failed.
- **Earlier attempts:** runs 47706855231 (6 Dec) and 47714163602 (6 Dec) were rolled back because the Worker deploy was never made, not because of the content. Candidate `6bce327` (7 Dec) was superseded by this rebuild.

Public check at 13:38:13 UTC (HTTP 200, live bytes identical to the commit, single H1, canonical as below, robots `index, follow`, no `X-Robots-Tag` header):

| Page | Title | H1 | Short answer |
|---|---|---|---|
| `/discovery-underground-swimming-pool.html` | Can You Build an Underground Pool in Ireland? \| PlotNua | Can you build an underground swimming pool in Ireland? The Underground Swimming Pool | Present |
| `/discovery-the-borrowed-garden.html` | Where to Grow Vegetables Without a Garden in Ireland \| PlotNua | Where can you grow vegetables if you don't have a garden? The Borrowed Garden | Present |
| `/discovery-hidden-cars.html` | Car Stackers & Driveway Car Lifts in Ireland \| PlotNua | How can you fit two cars in a small driveway? Hidden Cars | Present |

**The Resourceful Garden** (`/discovery-the-resourceful-garden.html`): the contextual link "where to grow vegetables without a garden" to The Borrowed Garden is live.

Next (unchanged): Search Console URL inspection for the three pages, then the baseline comparison below once a comparable 28-day period exists.

## Post-release measurement (after approved merge and deployment)

1. **Check each live page:** confirm the title, the single H1, the canonical and the robots directives (meta tag and
   any `X-Robots-Tag` header).
2. **Inspect each URL in Search Console:** record the indexing status and the selected canonical. Request indexing
   if appropriate.
3. **Compare against the baseline** once Google has recrawled the pages and a comparable 28-day period of
   Ireland/Web data exists. Baseline (6 November to 5 December 2026, Ireland):

   | Page | Baseline |
   |---|---|
   | Underground Swimming Pool | 1 impression ("underground swimming pool", position 4), 0 clicks |
   | Borrowed Garden | 0 impressions |
   | Hidden Cars | 9 impressions, 0 clicks ("stacking parking" 5 at position 90; "residential parking lift" 1 at position 8) |

   Report question-led non-brand queries separately: pool below the house or garden; growing without a garden,
   allotments and community gardens; two cars, stackers and driveway lifts.

## Suggested next batches (for founder decision)

- **Batch 2:**
  - Stay in the House You Love: home-lift cost question; highest impressions.
  - Extend the House: the 45 m² question.
  - The Hidden Shelter: bunker question; already near page one.
- **Needs a decision first:**
  - Living in the Garden and Garden Retreat: guide overlap; Garden Retreat also waits on PR #141.
  - Home Exchange: PR #10.
  - The House as a Power Station: title and content mismatch.
