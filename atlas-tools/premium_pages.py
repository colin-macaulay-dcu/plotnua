"""PLOTNUA · PREMIUM PAGE REGISTRY and the legacy-builder lock (founder decision, 23 Oct 2026).

ONE list of the pages that carry the approved Premium design. Two things read it:

  * atlas-tools/build-identity-stage1.py loads the Premium layer
    (assets/identity/pn-premium-discovery.css, body class pn-pd) on exactly these pages;
  * every legacy LAYOUT builder that can rewrite one of the garden-room family's pages
    calls refuse_if_premium() before it reads or writes anything, so it can never
    regenerate an earlier design over a Premium page (the pattern proven by the
    A Home for Art merge builder's L1 lock, 23 Oct 2026).

Builders that maintain a fenced data region inside a page (the garden-room price
builder, the maker explorer, the search rail, the global header, the identity layer)
are NOT locked: they keep working on Premium pages, and each Premium page's own
content guard proves the result.

Testing: PN_PREMIUM_EXTRA="page.html[,page.html]" adds pages to the registry for one
run (atlas-tools/prove-premium-locks.py uses it to prove every lock refuses).
"""
import os, sys

PREMIUM_PAGES = {
    "discovery-reinvented-interior.html",
    "shomera-garden-rooms.html", # noindex review draft; no publication grant
    "concept-modular-garden-offices.html",   # Maker guide: founder-approved, 26 Oct 2026
    "all-in-one-cabins-garden-rooms.html",   # Maker guide: founder-approved, 26 Oct 2026
    "garden-offices-ireland.html",           # SEO GR7-GR14 garden offices guide (founder approval, 9 Nov 2026)
    "garden-saunas-ireland.html",            # Garden Saunas in Ireland guide (founder instruction, 12 Nov 2026; local build, not released)
    "discovery-a-home-for-art.html",       # Stage 2c, live 23 Oct 2026
    "borrowed-garden-board.html",          # The Borrowed Garden noticeboard (release candidate, 4 Nov 2026; noindex)
    "borrowed-garden-information.html",
    "garden-room-prices-ireland.html",     # Batch 1 · 1, founder approval 23 Oct 2026
    "discovery-living-in-the-garden.html", # Batch 1 · Garden Living (founder direction 23 Oct 2026)
    "discovery-garden-retreat.html",       # Batch 1 · Garden Living
    "triq-cube.html",                      # Batch 1 · Garden Living (product page)
    "discovery-hidden-bins.html",            # Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "discovery-the-borrowed-garden.html",    # Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "discovery-driveway-income.html",        # Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "discovery-hidden-cars.html",            # Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "discovery-home-exchange.html",          # Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "discovery-neighbourhood-parcel-house.html",# Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "discovery-your-home-on-screen.html",    # Batch 2 · standard Discoveries (founder direction 23 Oct 2026)
    "about.html",                            # Batch 3 · brand and conversion pages (founder direction 24 Oct 2026)
    "contact.html",                          # Batch 3 · brand and conversion pages (founder direction 24 Oct 2026)
    "artist-register.html",                  # Batch 3 · brand and conversion pages (founder direction 24 Oct 2026)
    "discovery-house-as-power-station.html", # Batch 4 · signature Discoveries (Pass 1, 24 Oct 2026)
    "discovery-house-as-power-station-solar-and-batteries.html",
    "discovery-house-as-power-station-heat-pumps.html",
    "discovery-house-as-power-station-ev-charging.html",
    "discovery-house-as-power-station-future-energy.html",
    "discovery-house-as-power-station-before-you-upgrade.html",
    "discovery-house-as-power-station-full-guide.html",
    "discovery-above-and-beyond.html",       # Batch 4 · signature Discoveries (Pass 1, 24 Oct 2026)
    "discovery-natural-swimming-garden.html",# DISC-031, built Premium from the start (founder build instruction, 26 Oct 2026)
    "discovery-hidden-flood-barrier.html",   # DISC-033, built Premium from the start (release candidate, 27 Oct 2026)
    "discovery-underground-swimming-pool.html", # DISC-015, built Premium from the start (founder Phase 2 build authorisation, 1 Nov 2026)
    "discovery-stay-in-the-house-you-love.html", # DISC-020, built Premium from the start (founder Phase 2 build authorisation, 4 Nov 2026)
    "discovery-stay-in-the-house-you-love-through-floor-lifts.html",
    "discovery-stay-in-the-house-you-love-enclosed-and-glass-lifts.html",
    "discovery-stay-in-the-house-you-love-stairlifts-and-platform-lifts.html",
    "discovery-stay-in-the-house-you-love-before-you-install.html",
    "discovery-stay-in-the-house-you-love-full-guide.html",
    "discovery-the-water-wall.html", # DISC-034, built Premium from the start (founder build authorisation, private preview only, 4 Nov 2026)
    "discovery-extend-the-house.html", # DISC-036, built Premium from the start (PLOTNUA-BUILD-001 Stage 1, private preview only, 5 Nov 2026)
    "discovery-the-resourceful-garden.html", # DISC-037, built Premium from the start (Stage 3 private preview only, 8 Nov 2026)
    "discovery-the-home-you-build.html", # DISC-040, built Premium from the start (release candidate prepared 10 Nov 2026)
    "discovery-the-hidden-shelter.html", # DISC-038, built Premium from the start (Stage 3/4 private preview only, noindex, unlinked, 8-10 Nov 2026)
    "discovery-downsize-without-moving.html", # rebuilt on the Discovery shell (PN-FDR-2026-12-28-DOWNSIZE-WITHOUT-MOVING-GUIDE)
    "discovery-the-outdoor-room.html", # DISC-035, built Premium from the start (founder build authorisation, private preview only, 4 Nov 2026)
    "discovery-supper-club-at-home.html",    # DISC-032, built Premium from the start (founder Phase 2 authorisation, 27 Oct 2026)
}


def premium_pages():
    extra = {p.strip() for p in os.environ.get("PN_PREMIUM_EXTRA", "").split(",") if p.strip()}
    return PREMIUM_PAGES | extra


def refuse_if_premium(builder, targets):
    """Exit 2, before anything is read or written, if any target page is Premium."""
    # --check reads and reports only; it never writes, so it may still run its content guards
    # on a Premium page (the gate runs build-garden-retreat-restructure.py --check). Every
    # writing mode, including a builder's default, still refuses.
    if sys.argv[1:] == ["--check"]:
        return
    hit = sorted(set(targets) & premium_pages())
    if hit:
        print("%s · REFUSED: PREMIUM %s carries the approved Premium design; this legacy builder "
              "would regenerate an earlier layout over it -- nothing written" % (builder, ", ".join(hit)))
        sys.exit(2)
