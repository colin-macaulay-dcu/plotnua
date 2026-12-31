"""Render standalone tile destinations from the existing Discovery content."""
import argparse
from dataclasses import dataclass, field
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())


@dataclass
class Element:
    tag: str
    attrs: dict
    start: int
    inner: int
    end: int
    children: list = field(default_factory=list)


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=False)
        self.text = path.read_text()
        self.lines = [0, *(m.end() for m in re.finditer('\n', self.text))]
        self.elements = []
        self.stack = []
        self.feed(self.text)

    def position(self):
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def handle_starttag(self, tag, attrs):
        start = self.position()
        inner = start + len(self.get_starttag_text())
        node = Element(tag, dict(attrs), start, inner, inner)
        self.elements.append(node)
        if self.stack:
            self.stack[-1].children.append(node)
        if tag not in VOID:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.stack.pop()

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index].tag == tag:
                self.stack[index].end = self.text.index('>', self.position()) + 1
                del self.stack[index:]
                return

    def find(self, key, value):
        return next(e for e in self.elements if e.attrs.get(key) == value)

    def by_class(self, name):
        return next(e for e in self.elements if name in e.attrs.get('class', '').split())

    def html(self, node):
        return self.text[node.start:node.end]

    def by_id(self, name):
        return self.html(self.find('id', name))

    def css(self):
        head = next(e for e in self.elements if e.tag == 'head')
        return '\n'.join(self.html(e) for e in head.children if e.tag == 'style'
                         or (e.tag == 'link' and e.attrs.get('rel') in {'stylesheet', 'icon', 'preconnect'}))

    def chrome(self):
        body = next(e for e in self.elements if e.tag == 'body')
        hero = self.by_class('d-hero')
        footer = next((self.html(e) for e in self.elements if e.tag == 'footer'), '')
        return self.text[body.start:hero.start], footer


def article(content):
    return '<div class="article">' + content + '</div>'


def gallery(content, classes=''):
    return f'<section class="lg-gx {classes}"><div class="pn-dg lg-dg">{content}</div></section>'


def plan_pages(doc):
    for slug, label, route in [
        ('rent-upstairs', 'Live downstairs, rent upstairs', 'route-upstairs'),
        ('divide-side-by-side', 'Divide it side by side', 'route-side'),
        ('let-a-wing', 'Let an attached wing', 'route-wing'),
    ]:
        diagram = doc.by_id(route).replace(' is-again', '')
        details = doc.html(doc.find('aria-labelledby', route + '-h'))
        yield slug, label, '<section class="pd-section dw-detail"><div class="pd-wrap">' + diagram + details + '</div></section>', ''


def art_pages(doc):
    for slug, label, panel in [
        ('open-your-home-to-art', 'Open your home to art', 'host-panel'),
        ('live-with-art', 'Live with art', 'live-panel'),
        ('discover-and-own', 'Discover & own', 'own-panel'),
        ('before-anything-arrives', 'Practical guide', 'guide-panel'),
    ]:
        dialog = doc.find('id', panel)
        content = next(e for e in dialog.children if e.attrs.get('class') == 'dialog-body')
        yield slug, label, '<div class="hfa-route">' + doc.html(content) + '</div>', ''


def catalog(doc, element_id, category, family, source):
    content = doc.by_id(element_id)
    content = re.sub(r'(<nav\b[^>]*>)(.*?)(</nav>)',
                     lambda m: m[1]+m[2].replace('aria-current="true"', '').replace(' is-on', '')+m[3],
                     content, count=1, flags=re.S)
    if family == 'buildings':
        content = re.sub(r'<script\b.*?</script>', '', content, flags=re.S)
        content = content.replace('id="lg-dg"', f'id="lg-dg" data-start-collection="{category}"')
    else:
        content = content.replace('id="retreat-gallery"', f'id="retreat-gallery" data-start-category="{category}"')
    return content + (f'<p class="pn-tile-load" data-discovery-catalog="{family}" data-source="{source}" '
                      'role="status">Loading the gallery…</p>'), '<script src="assets/discovery-gallery/load-discovery-catalog.js" defer></script>'


def route_pages(stem, doc):
    if stem in STATIC:
        for slug, title, ids in STATIC[stem]:
            content = ''.join(doc.by_id(i) for i in ids)
            yield slug, title, article(content) if stem == 'discovery-garden-retreat' else content, ''
    if stem == 'discovery-downsize-without-moving':
        yield from plan_pages(doc)
    if stem == 'discovery-a-home-for-art':
        yield from art_pages(doc)
    if stem == 'discovery-living-in-the-garden':
        yield 'before-you-build', 'Before You Build', doc.html(doc.by_class('lg-byb')), ''
        for category, label in [('rooms', 'Garden Rooms'), ('homes', 'Garden Homes')]:
            yield 'garden-' + category, label, *catalog(doc, 'explore-makers', category, 'buildings', stem + '.html')
        for slug, label in [('maker', 'Garden Building Maker'), ('building', 'Garden Building Details')]:
            yield slug, label, *catalog(doc, 'explore-makers', 'rooms', 'buildings', stem + '.html')
    if stem == 'discovery-garden-retreat':
        for category, label in [('saunas', 'Saunas'), ('hot-tubs', 'Hot Tubs'), ('cold-plunges', 'Cold Plunges')]:
            yield category, label, *catalog(doc, 'retreat-gallery', category, 'retreat', stem + '.html')
    if stem == 'discovery-the-hidden-shelter':
        info = doc.find('id', 'information')
        content = ''.join(doc.html(e) for e in info.children if e.tag != 'nav' and
                          not {'hs-information-head', 'pd-nav'}.intersection(e.attrs.get('class', '').split()))
        yield 'information', 'Shelter Information', content, ''
    if stem == 'discovery-above-and-beyond':
        for slug, label, panel in [('custom-treehouses', 'Custom Treehouses', 'custom'),
                                   ('raised-playhouses', 'Raised Playhouses', 'ready')]:
            yield slug, label, gallery(doc.by_id('raised-' + panel), 'ab-gallery'), '<script src="assets/discovery-gallery/ab-gallery.js?v=3" defer></script>'
        content = ''.join(doc.by_id(i) for i in ('practical-questions', 'the-one-number', 'who-builds-these', 'your-garden-brief'))
        tool = next(doc.html(e) for e in doc.elements if e.tag == 'script'
                    and 'var root = document.querySelector("[data-gb]");' in doc.html(e))
        yield 'information', 'Treehouse Information', article(content), tool
    if stem == 'discovery-the-resourceful-garden':
        for slug, label, panel in [('grow-food', 'Grow Food', 'food'), ('make-compost', 'Make Compost', 'soil'),
                                   ('store-the-harvest', 'Store the Harvest', 'store'),
                                   ('make-room-for-wildlife', 'Make Room for Wildlife', 'wild')]:
            yield slug, label, gallery(doc.by_id('rg-gallery-' + panel), 'rg-gallery'), ''
    if stem == 'discovery-the-water-wall':
        for slug, label, panel, ids in [
            ('modular-tanks', 'Modular Tanks', 'modular', ('whats-out-there',)),
            ('slimline-tanks', 'Slimline Tanks', 'slimline', ('more-than-a-water-butt',)),
            ('water-butts', 'Water Butts', 'butts', ('how-it-works',)),
        ]:
            yield slug, label, gallery(doc.by_id('rain-' + panel), 'rain-gallery') + ''.join(doc.by_id(i) for i in ids), ''
    if stem == 'discovery-the-outdoor-room':
        grid = doc.find('id', 'or-installer-gallery')
        for slug, label, category in [
            ('covered-patios', 'Covered Patios', 'covered'), ('louvred-pergolas', 'Louvred Pergolas', 'louvred'),
            ('glass-rooms', 'Glass Rooms', 'glass'), ('outdoor-kitchens', 'Outdoor Kitchens', 'kitchen'),
        ]:
            cards = ''.join(doc.html(e) for e in grid.children if category in e.attrs.get('data-or-services', '').split())
            cards = cards.replace('<p class="or-gallery-credit">Photograph &copy; Superior Pergola Ireland</p>', '<p class="or-gallery-credit">Image: Superior Pergola Ireland</p>')
            content = '<section class="or-gallery"><div class="or-gallery-wrap"><h2>Installer examples</h2><div class="or-gallery-grid">' + cards + '</div></div></section>'
            yield slug, label, content, ''


STATIC = {
    'discovery-driveway-income': [('where-to-list', 'Where to List', ('suppliers',))],
    'discovery-hidden-cars': [('suppliers-and-projects', 'Suppliers & Projects', ('suppliers',))],
    'discovery-the-home-you-build': [('suppliers-and-projects', 'Suppliers & Projects', ('suppliers',))],
    'discovery-underground-swimming-pool': [('suppliers-and-projects', 'Suppliers & Projects', ('suppliers',))],
    'discovery-the-hidden-shelter': [
        ('life-below', 'Life Below Ground', ('life-below',)),
        ('international-examples', 'International examples', ('makers',)),
        ('where-ireland-stands', 'Where Ireland stands', ('ireland',)),
        ('before-you-enquire', 'Before you enquire', ('hs-questions',)),
    ],
    'discovery-home-exchange': [
        ('what-you-exchange', 'What you exchange', ('hx-unlocks',)),
        ('types-of-exchange', 'Types of exchange', ('hx-routes',)),
        ('before-you-commit', 'Before you commit', ('hx-before',)),
        ('check-your-own-plans', 'Check your own plans', ('discover-your-property',)),
    ],
    'discovery-garden-retreat': [('before-you-install', 'Before You Install', ('compare', 'the-practical-part', 'where-this-comes-from'))],
    'discovery-the-outdoor-room': [('before-you-build', 'Before You Build', ('what-it-costs', 'planning', 'sources'))],
    'discovery-the-water-wall': [('before-you-install', 'Before You Install', ('the-practical-side', 'sources'))],
}
SOURCES = (*STATIC, 'discovery-above-and-beyond', 'discovery-the-resourceful-garden',
           'discovery-living-in-the-garden', 'discovery-downsize-without-moving', 'discovery-a-home-for-art')


def render(doc, source, slug, label, content, scripts):
    filename = source + '-' + slug + '.html'
    parent = source + '.html'
    title = escape(label)
    header, footer = doc.chrome()
    target_ids = set(re.findall(r'\bid="([^"]+)"', content))
    # Keep links to supporting sections when those sections belong to the parent.
    if source in {'discovery-the-resourceful-garden', 'discovery-the-water-wall'}:
        content = content.replace('<span class="dg-chip">AI concept illustration</span>',
                                  '<span class="dg-chip">AI-generated illustration</span>')
    content = re.sub(r'href="#([^"]+)"', lambda m: m[0] if m[1] in target_ids
                     or m[1].startswith('/') else f'href="{parent}#{m[1]}"', content)
    return filename, f'''<!doctype html>
<!-- Generated by atlas-tools/discovery_tile_pages.py from {parent}. -->
<html lang="en-IE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | PlotNua</title>
<link rel="canonical" href="https://plotnua.ie/{filename}">
{doc.css()}
<link rel="stylesheet" href="assets/discovery-gallery/discovery-tile-page.css">
<script src="/assets/consent/site-consent.js?v=1" data-site="PlotNua" data-key="pn-consent" data-version="PN-CK-2026-12" data-ga="G-PKKJ0RK6N8" data-domain="plotnua.ie" data-policy="/cookie-policy.html" data-content-group="PlotNua"></script>
</head>
{header}
<main id="pn-main" class="pn-tile-page">
  <div class="pn-tile-page-intro">
    <a href="{parent}">← Back to the Discovery</a>
    <h1>{title}</h1>
  </div>
{content}
</main>
{footer}
<script src="assets/identity/pn-premium.js" defer></script>
{scripts}
</body>
</html>
'''


def outputs(root):
    for source in SOURCES:
        doc = Document(root / (source + '.html'))
        for slug, label, content, scripts in route_pages(source, doc):
            filename, page = render(doc, source, slug, label, content, scripts)
            yield filename, re.sub(r"[ \t]+(?=\n)", "", page)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    stale = []
    count = 0
    for filename, page in outputs(ROOT):
        dest = ROOT / filename
        count += 1
        if args.check:
            if not dest.exists() or dest.read_text() != page:
                stale.append(filename)
        else:
            dest.write_text(page)
    if stale:
        parser.exit(1, 'Regenerate: ' + ', '.join(stale) + '\n')
    print(f'{count} Discovery tile pages')


if __name__ == '__main__':
    main()
