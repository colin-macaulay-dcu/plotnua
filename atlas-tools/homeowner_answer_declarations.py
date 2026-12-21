"""Exact editorial additions for the homeowner-answer release.

The existing page proofs still validate the complete original editorial material.
Each declared addition must occur once, immediately after the page's main tag (or the anchor its entry names).
"""

DECLARED = {
    "discovery-a-home-for-art.html": {
        "main": "<main id=\"pn-main\">",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">How can you live with original art without buying it outright?</h2>\n  <p>You can discuss hosting an artist’s work or living with a piece by arrangement. Before it comes into your home, agree who is responsible for transport, installation, insurance and collection, and how long the arrangement will last.</p>\n</section>\n</div>"
    },
    "discovery-neighbourhood-parcel-house.html": {
        "main": "<main id=\"pn-main\">",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">Can you receive your neighbours’ parcels for them?</h2>\n  <p>Neighbours can agree informally to take in deliveries for one another. A regular collection point brings more responsibilities, including safe storage, access and what happens when nobody is home. Check the practical limits before offering to take parcels regularly.</p>\n</section>\n</div>"
    },
    "discovery-house-as-power-station.html": {
        "main": "<main id=\"pn-main\">",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">How can your house make and store its own electricity?</h2>\n  <p>Solar panels can generate electricity for use in your home. A battery can store some of that energy for later, and surplus electricity can be exported where you have a suitable arrangement. Start with when your household uses electricity, then look at sizing and grant eligibility. The guide also explains the separate idea of reusing heat from computing.</p>\n</section>\n</div>"
    },
    "discovery-living-in-the-garden.html": {
        # 21 Dec 2026 (founder instruction, draft): on Living in the Garden the answer opens the "Before you build" guide,
        # which follows the on-page gallery and the Wanderlust feature; it comes directly after the guide's heading.
        "main": "<!-- PN-LG-GUIDE · HEAD · END -->",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">Can you live in a garden room in Ireland?</h2>\n  <p>Start by deciding whether you need an extra room for the existing home or a separate place to live. A garden office or studio and an independent dwelling have different planning considerations. Check which use fits your plans before you ask a maker for a quote. For buying and price comparisons, see the <a href=\"garden-room-prices-ireland.html\">Irish garden room prices guide</a>.</p>\n</section>\n</div>"
    },
    "discovery-natural-swimming-garden.html": {
        "main": "<main id=\"pn-main\">",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">Can you have a natural swimming pool in your garden in Ireland?</h2>\n  <p>A natural swimming pool or swimming pond uses a designed biological filtration system. Compare the three approaches below and check how much of the garden the swimming and treatment areas need. Talk to a specialist about the site, water quality, safety and maintenance before choosing a design.</p>\n</section>\n</div>"
    },
    "discovery-above-and-beyond.html": {
        "main": "<main id=\"pn-main\">",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">Can you build a treehouse in an Irish garden?</h2>\n  <p>A treehouse can be supported by a suitable tree or built on its own posts. Start with the tree or ground conditions, the intended height and access, and how the structure will affect neighbours. Check site safety and planning requirements before buying a kit or commissioning a build.</p>\n</section>\n</div>"
    },
    "discovery-your-home-on-screen.html": {
        "main": "<main id=\"pn-main\">",
        "block": "<div class=\"article\">\n<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">Can you rent your house out as a film location in Ireland?</h2>\n  <p>You can put your home forward as a potential filming location. Productions look at access, parking and space for crew and equipment as well as how the property looks on camera. Before accepting a booking, agree the areas and dates of use, the fee, insurance, and who makes good any damage.</p>\n</section>\n</div>"
    },
    "discovery-home-exchange.html": {
        "main": "<main class=\"article\" id=\"pn-main\">",
        "block": "<section class=\"article-section pn-brief\" id=\"homeowner-answer\" aria-labelledby=\"homeowner-answer-heading\">\n  <h2 id=\"homeowner-answer-heading\">How does home exchange work in Ireland?</h2>\n  <p>You agree to let another household stay in your home in return for a stay in theirs or an arrangement through an exchange platform. Before confirming dates, agree who can stay, how keys and damage are handled, and what your insurer covers. Check any short-term letting rules that apply to your circumstances.</p>\n</section>"
    }
}


def strip_homeowner_answer(page_name, page):
    declaration = DECLARED[page_name]
    main = declaration["main"]
    inserted = main + "\n" + declaration["block"] + "\n"
    if page.count(inserted) != 1 or page.count('id="homeowner-answer"') != 1:
        raise ValueError(f"{page_name}: expected the exact declared homeowner answer at the start of main")
    return page.replace(inserted, main, 1)
