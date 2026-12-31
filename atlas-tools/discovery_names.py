"""Approved public names for PlotNua Discoveries. Slugs remain stable."""
import re
from html import escape

NAMES = {
    "living-in-the-garden": "Garden Rooms & Garden Homes",
    "the-hidden-shelter": "Underground Bunkers",
    "above-and-beyond": "Treehouses",
    "natural-swimming-garden": "Natural Swimming Pools",
    "underground-swimming-pool": "Underground Swimming Pools",
    "the-water-wall": "Rainwater Storage",
    "the-outdoor-room": "Pergolas, Verandas & Glass Rooms",
    "the-resourceful-garden": "Sustainable Garden Ideas",
    "the-borrowed-garden": "Garden Sharing",
    "the-home-you-build": "Self-Build Homes",
    "reinvented-interior": "The Reinvented Interior",
    "stay-in-the-house-you-love": "Home Lifts",
    "downsize-without-moving": "Downsize Without Moving",
    "extend-the-house": "Home Extensions in Ireland",
    "hidden-cars": "Car Stackers & Driveway Lifts",
    "home-exchange": "Home Exchange",
    "a-home-for-art": "Original Art for Your Home",
    "house-as-power-station": "Home Solar & Battery Storage",
    "hidden-bins": "Underground Bin Storage",
    "hidden-flood-barrier": "Flood Barriers for Homes",
    "neighbourhood-parcel-house": "The Neighbourhood Parcel House",
    "your-home-on-screen": "Your Home On Screen",
    "driveway-income": "Rent Out Your Driveway",
    "supper-club-at-home": "Start a Supper Club at Home",
    "pods-and-unusual-spaces": "Garden Pods & Unusual Spaces",
}
SEARCH_TITLES = {
    "neighbourhood-parcel-house": "The Neighbourhood Parcel House",
    "reinvented-interior": "The Reinvented Interior",
    "living-in-the-garden": "Garden Rooms Ireland – Compare Prices & Suppliers",  # founder instruction, 30 Dec 2026
    "above-and-beyond": "Treehouses & Raised Playhouses in Ireland",
    "the-water-wall": "Rainwater Storage for Gardens in Ireland",
    "the-resourceful-garden": "Sustainable Garden Ideas for Irish Homes",
    "the-borrowed-garden": "Garden Sharing & Allotment Space in Ireland",
    "the-home-you-build": "Self-Build Homes in Ireland: Kit, Modular & Timber Homes",
    "stay-in-the-house-you-love": "Home Lifts in Ireland: Costs, Grants & Types",
    "downsize-without-moving": "Downsize Without Moving: Reconfigure Your Home",
    "house-as-power-station": "Home Solar & Battery Storage in Ireland",
    "your-home-on-screen": "Your Home On Screen | Film Location Hire in Ireland",
    "driveway-income": "Rent Out Your Driveway: Driveway Income in Ireland",
    "supper-club-at-home": "How to Start a Supper Club at Home in Ireland",
}
SUBLINES = {
    "garden-retreat": "Saunas, hot tubs & cold plunges",
    "downsize-without-moving": "Reconfigure the home you already own",
}

CARD = re.compile(r'<a\b[^>]*\bclass="(?:home-discovery-card|lib-card)(?: [^"]*)?"[^>]*>.*?</a>', re.S)
ROUTE = re.compile(r'\bhref="(?:\./|/)?discovery-([a-z0-9-]+)\.html(?:#[^"]*)?"')
CARD_TITLE = re.compile(r'(<span class="(?:home-discovery-name|lib-title)">).*?(</span>)', re.S)
H1 = re.compile(r'(<h1\b[^>]*>).*?(</h1>)', re.S | re.I)
TITLE = re.compile(r'(<title\b[^>]*>).*?(</title>)', re.S | re.I)
SOCIAL_TITLE = re.compile(r'(<meta\b[^>]*\b(?:property|name)="(?:og:title|twitter:title)"[^>]*\bcontent=")[^"]*(")', re.I)


def render_discovery_listing(html):
    def rename(match):
        card = match.group()
        route = ROUTE.search(card.partition(">")[0])
        if not route:
            return card
        slug = route[1]
        if slug in NAMES:
            card = CARD_TITLE.sub(lambda tag: tag[1] + escape(NAMES[slug]) + tag[2], card, count=1)
        if slug in SUBLINES:
            line = escape(SUBLINES[slug])
            library_line = re.compile(r'(<span class="lib-line">).*?(</span>)', re.S)
            if library_line.search(card):
                card = library_line.sub(lambda tag: tag[1] + line + tag[2], card, count=1)
            else:
                card = CARD_TITLE.sub(lambda tag: tag.group() +
                                      '<span class="discovery-card-subline" style="display:block;font-size:.72em;line-height:1.15">' +
                                      line + '</span>', card, count=1)
        return card
    return CARD.sub(rename, html)


def render_discovery_name(html, path):
    slug = path.removeprefix("discovery-").removesuffix(".html")
    if slug not in NAMES:
        return html
    name = escape(NAMES[slug])
    title = escape(SEARCH_TITLES.get(slug, NAMES[slug] + " in Ireland") + " | PlotNua")
    html = H1.sub(lambda tag: tag[1] + name + tag[2], html, count=1)
    html = TITLE.sub(lambda tag: tag[1] + title + tag[2], html, count=1)
    return SOCIAL_TITLE.sub(lambda tag: tag[1] + title + tag[2], html)
