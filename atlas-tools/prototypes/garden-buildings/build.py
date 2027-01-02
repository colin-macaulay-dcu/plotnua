#!/usr/bin/env python3
"""PLOTNUA · Garden Buildings gallery: release candidate (20 Dec 2026; draft PR #289, not yet released).

Builds garden-buildings.html, the first page on the reusable Discovery Gallery pattern
(assets/discovery-gallery/): one tile per maker, a range page per maker, and a details view per building,
modelled on PlotArt's Contemporary gallery and artist pages.

Read-only inputs, no Atlas writes:
  --cards     the card output of Your Plot's own functions for every eligible building (extract_cards.py:
              pnSlCard, pnPriceView, pnSlScope, pnSlSupplyOnlyFigure, pnSlExteriorStyle, the governed
              image choice), so price scope, exclusions, delivery lines and image labels are the live
              shortlist's wording, not re-derived here
  --universe  garden-room-recommendation-universe-v1.json (the published universe)
  --snapshot  a read-only Atlas read (Organisations: Website, Headquarters; Product Pricing: Known Exclusions)

Delivery-county coverage has no structured Atlas field. It is read from each maker's recorded Irish
availability evidence: confirmed Irish delivery counts as nationwide unless the evidence names a region
(REGIONAL below, each quoted from the evidence). Unconfirmed delivery never matches a county.

  python3 atlas-tools/prototypes/garden-buildings/build.py --cards CARDS.json --snapshot SNAP.json
"""
import argparse, html, json, re, unicodedata, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUT = ROOT / 'garden-buildings.html'   # the production page (founder decision, 20 Dec 2026)

ROI = ['Carlow', 'Cavan', 'Clare', 'Cork', 'Donegal', 'Dublin', 'Galway', 'Kerry', 'Kildare', 'Kilkenny', 'Laois',
       'Leitrim', 'Limerick', 'Longford', 'Louth', 'Mayo', 'Meath', 'Monaghan', 'Offaly', 'Roscommon', 'Sligo',
       'Tipperary', 'Waterford', 'Westmeath', 'Wexford', 'Wicklow']
NI = ['Antrim', 'Armagh', 'Down', 'Fermanagh', 'Derry', 'Londonderry', 'Tyrone']
LEINSTER = ['Carlow', 'Dublin', 'Kildare', 'Kilkenny', 'Laois', 'Longford', 'Louth', 'Meath', 'Offaly', 'Westmeath',
            'Wexford', 'Wicklow']
# Regional coverage, each quoted from the maker's Atlas Irish-availability evidence (universe, 20 Dec 2026).
REGIONAL = {
    'East Coast Carpentry': (['Dublin', 'Wicklow'], 'Dublin and Wicklow only (published price page).'),
    'My Garden Room (Barna Buildings)': (['Dublin', 'Wicklow', 'Kildare', 'Wexford'],
                                         'Dublin, Wicklow, Kildare and Wexford only (published coverage).'),
    'Modern Garden Rooms': (LEINSTER, 'Dublin and the wider Leinster region (named: Dublin, Wicklow, Kildare, Meath, Louth); '
                                      'confirm coverage elsewhere in Leinster.'),
}
NATIONAL_NOTES = {
    'Loghouse': 'Delivery is free in Leinster; elsewhere the maker charges €1.70 per km from Rathcoole.',
    'MyModular': 'Delivery and installation +€1,500 in Leinster, +€1,750 elsewhere.',
    'Elm Landscaping (Garden Rooms)': 'Local service in Clare, Limerick, Galway and parts of Tipperary; larger projects nationwide.',
}
KEEP_LINES = ('is-price', 'is-check', 'is-install', 'is-local', 'is-form', 'is-yes', 'is-open', 'pn-sl-excludes', 'is-why')
BANDS = [('u10', 'Under €10,000', 0, 10000), ('10-20', '€10,000–€20,000', 10000, 20000),
         ('20-30', '€20,000–€30,000', 20000, 30000), ('30p', '€30,000+', 30000, None)]


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def link_id(v):
    return v['id'] if isinstance(v, dict) else v


def location(hq):
    """(group, county, short, full) from the Atlas Headquarters text. Only the HEADQUARTERS entry and the COUNTY field
    are read: the rest of the record mentions other places (warehouses, delivery areas) that are not where the maker is."""
    t = (hq or '').strip()
    first = re.sub(r'^HEADQUARTERS:\s*', '', t.split('|')[0]).strip().rstrip('.')
    full = first or 'Not published'
    if not first or re.match(r'^Not (published|stated)', first, re.I):
        return 'unknown', None, 'Not published', full
    if re.search(r'manufacturing location not established', first, re.I):
        return 'unknown', None, 'Not established', full
    m = re.search(r'COUNTY:\s*([A-Za-z ]+?)\s*(\||$)', t)
    field = m.group(1).strip() if m else None
    if re.search(r'Northern Ireland', first) or field in NI:
        return 'ni', None, 'Northern Ireland', full
    for country in ('Estonia', 'Netherlands', 'Belgium', 'Lithuania', 'Spain', 'Germany', 'Poland', 'Latvia', 'Finland'):
        if country in first:
            return 'eu', None, country, full
    if re.search(r'England|Scotland|Wales|United Kingdom', first):
        return 'gb', None, 'Great Britain', full
    if re.search(r'United States|USA|Canada', first):
        return 'other', None, 'United States' if 'United States' in first else 'Outside Europe', full
    m2 = re.search(r'Co\.\s*([A-Z][a-z]+)', first)
    county = field if field in ROI else (m2.group(1) if m2 and m2.group(1) in ROI else ('Dublin' if re.search(r'\bDublin\b', first) else None))
    if county:
        return 'roi', county, 'Dublin' if county == 'Dublin' else 'Co. ' + county, full
    if re.search(r'\bIreland\b', first):
        return 'unknown', None, 'Ireland, address not published', full
    return 'unknown', None, 'Not published', full


def use_of(p):
    t = (p['name'] + ' ' + (p['type'] or '')).lower()
    return 'office' if 'office' in t else 'room'


def price_number(p):
    """The euro figure the card shows, or None. Only a figure the live card displays is used for budget and sort."""
    pr = p['price']
    if pr.get('sup'):
        return pr['sup'], pr['sup'], pr.get('vat')
    if pr.get('known') and pr.get('currency') == 'EUR' and pr.get('amount'):
        hi = pr.get('ceiling') or pr['amount']
        return pr['amount'], hi, pr.get('vat')
    return None, None, pr.get('vat')


INCLUDED_INSTALL = ('TURNKEY INSTALLATION INCLUDED', 'INSTALLED / ASSEMBLED INCLUDED', 'INSTALLATION INCLUDED', 'SUPPLY AND FIT',
                    'INSTALLED BY THE MAKER', 'LISTED AS DELIVERED & ASSEMBLED')
EXTRA_INSTALL = ('DIY KIT ONLY', 'SUPPLY ONLY', 'INSTALLATION AVAILABLE')


# READING ATLAS'S OWN WORDS — a faithful port of Your Plot's atlasFeatureRead / pnEvSegment / pnEvTrim
# (your-plot.html, "ISSUE 005 PIECE C"). Only Atlas's opening finding, its HOMEOWNER IMPLICATION and its
# LIMITATION (or NOT ESTABLISHED) are shown, each a verbatim slice trimmed at a whole word. Internal notes
# (research commentary, tiers, catalogue notes, comparisons with other makers) are withheld, as on Your Plot.
PN_EV_LABELS = ['HOMEOWNER IMPLICATION', 'LIMITATION', 'NOT ESTABLISHED', 'RECORD NOTE', 'INTEGRITY', 'TECHNICAL DEBT',
                'CATALOGUE ISSUE', 'VOCABULARY LIMITATION', 'SUPPLIER COMPLETION', 'EVIDENCE TIER', 'PLANNING',
                'DO NOT RANK', 'NOT FOR', 'RANGE NOTE']


def ev_segment(text, label):
    i = text.find(label + ':')
    if i < 0:
        return None
    cut = len(text)
    for lab in PN_EV_LABELS:
        j = text.find(lab, i + len(label) + 1)
        if j > -1 and j < cut:
            cut = j
    seg = text[i + len(label) + 1:cut].strip()
    return seg or None


def ev_trim(s, mx):
    if not s:
        return None
    clean = re.sub(r'\s+', ' ', str(s)).strip()
    if len(clean) <= mx:
        return clean
    cut = clean[:mx]
    sp = cut.rfind(' ')
    return re.sub(r'[,;:\-—]$', '', cut[:sp] if sp > mx * 0.6 else cut) + '…'


def ev_read(text):
    text = (text or '').strip()
    if not text:
        return None
    finding = None
    m = re.match(r"^([A-Z][A-Z0-9 ,'’\-—/&\.\(\)%]{8,160}?)\.\s", text)
    if m and len(re.findall(r'[A-Z]', m.group(1))) >= 8:
        finding = m.group(1).strip()
    if not finding:
        m = re.match(r'^(.{10,150}?)\.\s', text, re.S)
        if m:
            finding = m.group(1).strip()
    if not finding and len(text) <= 150:
        finding = re.sub(r'\.$', '', text)
    if finding and any(lab in finding for lab in PN_EV_LABELS):
        finding = None
    meaning = ev_trim(ev_segment(text, 'HOMEOWNER IMPLICATION'), 260)
    limitation = ev_trim(ev_segment(text, 'LIMITATION') or ev_segment(text, 'NOT ESTABLISHED'), 200)
    if not finding and not meaning and not limitation:
        return None
    return {k: v for k, v in {'f': ev_trim(finding, 150), 'm': meaning, 'l': limitation}.items() if v}


def costs(c, u, excl):
    """What the shown price includes, what costs extra, and what the evidence does not state. Every line comes from
    a recorded value for THIS product: the card's VAT position and scope, the Atlas Installation Model, Delivery Basis
    and Foundation / Base Requirement, the price record's Known Exclusions, and the card's own exclusion lines.
    Nothing is inferred from silence. A base is 'required' only where the product's own record says one is needed and
    not included; 'excluded' where the price leaves it out but the maker has not said whether one is needed."""
    f = u.get('features') or {}
    ft = lambda k: (((f.get(k) or {}).get('text')) or '').strip() if isinstance(f.get(k), dict) else ''
    inst, deliv, base, irl = ft('installationModel'), ft('deliveryBasis'), ft('foundationBaseRequirement'), ft('irishAvailability')
    iu, du, bu, X = inst.upper(), deliv.upper(), base.upper(), (excl or '').upper()
    tag = ''.join(l['parts'][1] for l in c['lines'] if 'is-price' in l['cls'] and len(l['parts']) > 1)
    card_notes = [(l['parts'][-1] if l['parts'] else l['text']).lstrip('\u2192!').strip() for l in c['lines']
                  if any(k in l['cls'] for k in ('is-check', 'is-local', 'pn-sl-excludes'))]
    card = ' '.join(card_notes)
    inc, add, ns = [], [], []
    vat = c['price'].get('vat')
    if vat == 'included': inc.append('VAT')
    elif vat == 'excluded': add.append({'l': 'VAT', 'd': 'The price is shown without VAT.'})
    else: ns.append('VAT')
    scope = c['scope'].get('kind')
    # installation
    if any(iu.startswith(k) for k in INCLUDED_INSTALL) or scope == 'installed': inst_s = 'inc'
    elif any(iu.startswith(k) for k in EXTRA_INSTALL) or scope in ('kit', 'supply'): inst_s = 'add'
    else: inst_s = 'ns'
    # delivery
    dlabel = None
    loghouse_out = 'delivery extra' in tag.lower()
    if loghouse_out: del_s = 'add'
    elif re.match(r'(INCLUDED|DELIVERY INCLUDED|FREE DELIVERY)', du):
        del_s = 'inc'; dq = ' within Dublin and Wicklow' if 'DUBLIN AND WICKLOW' in du[:60] else ' in Leinster' if 'LEINSTER' in du[:40] else ''
        # Kerbside-only free delivery is named as such (Monaco 28, founder request 24 Dec 2026): the Atlas Delivery Basis
        # reads 'FREE DELIVERY — kerbside delivery included …', so the line says what the homeowner actually gets.
        if du.startswith('FREE DELIVERY') and 'KERBSIDE' in du[:60]: dlabel = 'Free kerbside delivery'
    elif du.startswith('NOT INCLUDED') or re.search(r'DELIVERY( AND FITTING)?: NOT INCLUDED', X) or 'Delivery, assembly and any base are not in this price' in card:
        del_s = 'add'
    elif re.search(r'FREE (NATIONWIDE )?DELIVERY|DELIVERY AND (PROFESSIONAL )?INSTALLATION (ARE )?INCLUDED|INCLUDING DELIVERY', iu) \
            or re.search(r'FREE DELIVERY TO ALL 32 COUNTIES|DELIVERY INCLUDED UNLESS STATED', irl.upper()):
        del_s = 'inc'; dq = ''
    else: del_s = 'ns'
    if inst_s == 'inc': inc.append('Installation')
    if del_s == 'inc': inc.append(dlabel or ('Delivery' + dq))
    priced = next((n for n in card_notes if '\u20ac' in n and re.search(r'deliver|install', n, re.I)), '')
    unpriced = 'Available at an extra cost the maker does not publish.' if re.search(r'NOT PRICED|ADDITIONAL COST', X + ' ' + du + ' ' + iu) else ''
    if inst_s == 'add' and del_s == 'add' and not loghouse_out:
        add.append({'l': 'Delivery and installation', 'd': priced or unpriced})
    else:
        if inst_s == 'add':
            add.append({'l': 'Assembly or installation' if scope == 'kit' else 'Installation', 'd': priced or unpriced})
        if del_s == 'add':
            add.append({'l': 'Delivery', 'd': 'Free in Leinster; outside Leinster the maker charges by distance.' if c['org'] == 'Loghouse' and loghouse_out else priced or unpriced})
    if inst_s == 'ns': ns.append('Installation')
    if del_s == 'ns': ns.append('Delivery')
    # base or foundation
    # A price record whose Known Exclusions quote the maker's own 'Prices exclude groundworks' (Yardbox, founder-approved
    # wording 24 Dec 2026): the base is customer-provided or quoted separately by the maker, so it is named as excluded,
    # never left 'not stated'. Today that matches the three Yardbox price records only.
    groundworks_out = 'PRICES EXCLUDE GROUNDWORKS' in X
    req_src = next((n for n in card_notes if re.search(r'base required', n, re.I)), '')
    m_inst = re.search(r'[^.]*\b(concrete base (is )?required|base required and not included|BASE IS REQUIRED AND EXCLUDED)[^.]*\.', inst, re.I)
    if groundworks_out:
        base_s = 'required'; tile_extra = 'Groundworks and base not included'
        add.append({'l': 'Groundworks and base', 'd': 'Excluded from the price: the base is provided by the customer or quoted separately by the maker.'})
    elif re.match(r'(INCLUDED|CONCRETE BASE AND RADON BARRIER ARE PROVIDED|FOUNDATION IS INCLUDED|100MM SOLID BLOCK)', bu):
        base_s = 'inc'; inc.append('Base or foundation'); tile_extra = ''
    elif req_src or m_inst or re.match(r'(REQUIRES|MUST BE INSTALLED ON|SEPARATE BASE COST)', bu) or re.search(r'\b(BUYER|CUSTOMER|CLIENT) (MUST|MAY SUPPLY)', bu):
        base_s = 'required'
        if req_src: d = req_src.split('. ')[0].rstrip('.') + '.'
        elif bu.startswith('SEPARATE BASE COST'): d = next((n for n in card_notes if n.lower().startswith('base extra')), base.split('\u2014', 1)[-1].strip())
        elif m_inst: d = m_inst.group(0).strip()
        else: d = base.split('. ')[0].rstrip('.') + '.'
        concrete = 'concrete' in (req_src + ' ' + (m_inst.group(0) if m_inst else '') + ' ' + base).lower() and not bu.startswith('SEPARATE BASE COST')
        add.append({'l': 'Base or foundation (required)', 'd': d})
        tile_extra = ('Concrete base' if concrete else 'Base') + ' required, not included'
    elif bu.startswith('NOT INCLUDED') or 'any base are not in this price' in card or re.search(r'BASE: [^\n]*NOT (INCLUDED|PUBLISHED)', X):
        base_s = 'excluded'; tile_extra = ''
        add.append({'l': 'Base or foundation', 'd': 'Not included in the price. The maker has not confirmed whether one is needed.'})
    else:
        base_s = 'ns'; tile_extra = ''; ns.append('Base or foundation')
    if re.search(r'SOLELY RESPONSIBLE[^.]{0,80}ELECTRICITY MAINS', X):
        # The maker's terms put the mains connection on the customer (Yardbox T&C 7.8), so it is not 'quoted separately'.
        add.append({'l': 'Mains electrical connection', 'd': 'Arranged and paid for by the customer.'})
    elif re.search(r'mains[^.]{0,40}(extra|quoted separately|not included)', card + ' ' + inst, re.I):
        add.append({'l': 'Mains electrical connection', 'd': 'Quoted separately.'})
    return {'inc': inc, 'add': add, 'ns': ns, 'base': base_s, 'tileExtra': tile_extra}


# GARDEN HOMES (20 Dec 2026). The same governed set Your Plot's residential route publishes: Atlas's Additional Home
# category (additional-home-universe-v1.json), PUBLISHABLE and ELIGIBLE only (habitation and Irish availability
# confirmed; your-plot.html pnAhEnsure). Garden Rooms stay the published Garden Room universe. A building is never
# moved between the two here: the category is Atlas's.
AH_SIGNALS = {'KITCHEN': 'Kitchen', 'BATHROOM': 'Bathroom', 'SLEEPING_ACCOMMODATION': 'Sleeping accommodation'}
AH_VAT = {'INCLUDES_VAT': 'included', 'EXCLUDES_VAT': 'excluded'}
HOME_BANDS = [('u30', 'Under €30,000', 0, 30000), ('30-60', '€30,000–€60,000', 30000, 60000),
              ('60-100', '€60,000–€100,000', 60000, 100000), ('100p', '€100,000+', 100000, None)]


def image_ok(im):
    """Your Plot's pnImageRightsOk: url, credit, supplier, rights record and permitted prefix, https, inside the prefix."""
    return bool(im and im.get('url') and im.get('credit') and im.get('supplier') and im.get('rightsRecord')
                and im.get('permittedPrefix') and im['url'].startswith(im['permittedPrefix']) and im['url'].startswith('https://'))


def home_price(p):
    pr = p.get('price') or {}
    st, amt, typ = pr.get('state'), pr.get('amount'), pr.get('priceType') or ''
    vat = AH_VAT.get(pr.get('basis') or '', 'unknown')
    if st == 'VERIFIED_NUMERIC_PRICE' and isinstance(amt, (int, float)):
        fig = ('From ' if typ == 'Starting From' else '') + '\u20ac{:,.0f}'.format(amt)
        scope = {'Starting From': 'Starting price', 'Standard Price': 'Published price', 'Estimated Price': 'Estimated price'}.get(typ, 'Published price')
        scope += {'included': ' \u00b7 VAT included', 'excluded': ' \u00b7 excl. VAT', 'unknown': ''}[vat]
        return {'fig': fig, 'scope': scope, 'lo': amt, 'hi': amt, 'vat': vat, 'muted': False}
    if st == 'EVIDENCED_POA_QUOTE':
        return {'fig': 'Price on request', 'scope': '', 'lo': None, 'hi': None, 'vat': vat, 'muted': True}
    return {'fig': 'Price not published', 'scope': '', 'lo': None, 'hi': None, 'vat': vat, 'muted': True}


# Hotlinked images verified NOT loading in a real browser (plotnua.ie origin, 20 Dec 2026; HTTP 410 from the maker's
# server). A cleared image that does not load is not shown: the building takes the compact text tile instead.
FAILED_REMOTE = {
    'https://www.biobuilds.com/_next/static/immutable/media/wanderlust-catalog.3-furbv0o-vtc.jpg',
    'https://www.biobuilds.com/_next/static/immutable/media/serenity-catalog.2xcd8x45pacpa.jpg',
    'https://www.biobuilds.com/_next/static/immutable/media/sanctuary-yakisugi.1d2u4sny4bcpk.jpg',
    'https://www.biobuilds.com/_next/static/immutable/media/bloom-yakisugi.0160b2ky8hgph.jpg',
}


def homes_data(path, orgs_by_name, supplied=None):
    u = json.load(open(path, encoding='utf-8'))
    E = [p for p in u['products'] if p.get('publicVisibility') == 'PUBLISHABLE' and (p.get('qualification') or {}).get('state') == 'ELIGIBLE']
    makers, products = {}, []
    for p in E:
        key = slug(p['organisation'])
        if key not in makers:
            of = orgs_by_name.get(p['organisation'], {})
            grp, county, disp, full = location(of.get('Headquarters'))
            makers[key] = {'key': key, 'name': p['organisation'], 'website': of.get('Website') or '',
                           'loc': {'group': grp, 'county': county, 'display': disp, 'full': full}, 'coverage': None, 'products': []}
        im = p.get('imagery')
        img = {'src': im['url'], 'alt': im.get('alt') or '', 'kind': 'photo', 'credit': im['credit'],
               'creditLink': im.get('linkBack') or None, 'caption': None} if image_ok(im) and im['url'] not in FAILED_REMOTE else None
        # BIOBUILDS supplied the Wanderlust files themselves (supplied-media grant, 2 Dec 2026, scope "plotnua.ie
        # publication", product PROD-000523); PlotNua hosts them. That grant's credit and credit link go with them.
        if supplied and p.get('productCode') == supplied['product_code']:
            img = {'src': 'assets/suppliers/biobuilds/wanderlust/BIOBUILDS-Wanderlust-48-exterior-04.jpg', 'kind': 'photo',
                   'alt': 'The BIOBUILDS Wanderlust from outside: a black timber-clad single-storey home among trees.',
                   'credit': supplied['photo_credit'], 'creditLink': supplied['credit_url'], 'caption': None}
        irish = p.get('irish') or {}
        area = p.get('area') or {}
        area_t = ('%s m\u00b2' % ('{:g}'.format(area['number']))) if isinstance(area.get('number'), (int, float)) else None
        products.append({'id': p['id'], 'm': key, 'name': p['productName'], 'url': p.get('productUrl') or '', 'img': img,
                         'price': home_price(p), 'cov': 'all' if irish.get('state') == 'CONFIRMED' else [],
                         'signals': [AH_SIGNALS.get(x, x.replace('_', ' ').capitalize()) for x in (p.get('habitation') or {}).get('signals') or []],
                         'area': area_t, 'areaNote': ev_read(area.get('text') or '') if not area_t else None,
                         'irish': ev_read(irish.get('basis') or ''), 'desc': ev_trim(p.get('description') or '', 420)})
        makers[key]['products'].append(p['id'])
    for m in makers.values():
        ps = [p for p in products if p['m'] == m['key']]
        m['coverage'] = 'Delivers across Ireland.' if all(p['cov'] == 'all' for p in ps) else 'Delivery to Ireland not yet confirmed.'
    return {'makers': sorted(makers.values(), key=lambda m: m['name'].lower()), 'products': products, 'bands': HOME_BANDS,
            'counts': {'category': u.get('sourceCategoryCount'), 'eligible': len(E), 'held': u.get('heldCount')}}


TILE_ILLUSTRATIONS = pathlib.Path(__file__).parent / 'lg-tile-illustrations.json'


IMAGE_TYPES = pathlib.Path(__file__).parent / 'lg-image-types.json'


def apply_image_types(data, path=IMAGE_TYPES):
    """Images whose type is set by lg-image-types.json: kind becomes the row's kind ('composite': labelled
    'Photograph + drawing'; 'unconfirmed', the default: no type label is shown).
    Only the kind of the named, still-matching image changes. Returns the ids changed."""
    if not pathlib.Path(path).exists():
        return []
    done = []
    for r in json.load(open(path, encoding='utf-8'))['rows']:
        for p in data['products'] + data['homes']['products']:
            im = p.get('img')
            if p['id'] == r['productId'] and im and im.get('src') and r['src_contains'] in im['src'] and im.get('kind') != 'ai':
                im['kind'] = r.get('kind', 'unconfirmed'); done.append(p['id'])
    return done


GALLERY_HOLDS = pathlib.Path(__file__).parent / 'lg-gallery-holds.json'


def apply_gallery_holds(data, path=GALLERY_HOLDS):
    """PN-FDR-2026-12-27-LG-GALLERY-HOLDS-9: take the Garden Rooms listings named in lg-gallery-holds.json off the
    Living in the Garden gallery only. Each held building leaves the page and its maker's list; a maker left with no
    building leaves the gallery. Nothing else changes (coverage lines, prices, links and images of every other building
    stay as they are). The catalogue universe, Your Plot and search are not touched. Returns the ids removed."""
    if not pathlib.Path(path).exists():
        return []
    rows = json.load(open(path, encoding='utf-8'))['holds']
    held = {h['productId'] for h in rows if h.get('collection', 'rooms') == 'rooms'}
    held_homes = {h['productId'] for h in rows if h.get('collection') == 'homes'}
    if any(h in {p['id'] for p in data['homes']['products']} for h in held) or any(h in {p['id'] for p in data['products']} for h in held_homes):
        raise SystemExit('gallery holds: a row names the wrong collection')
    # PN-FDR-2026-12-27-LG-GALLERY-HOLDS-MYCABIN: rows with "collection": "homes" hold Garden Homes the same way.
    gone_homes = [p['id'] for p in data['homes']['products'] if p['id'] in held_homes]
    if gone_homes:
        data['homes']['products'] = [p for p in data['homes']['products'] if p['id'] not in held_homes]
        for m in data['homes']['makers']:
            m['products'] = [i for i in m['products'] if i not in held_homes]
        data['homes']['makers'] = [m for m in data['homes']['makers'] if m['products']]
        if isinstance((data['homes'].get('counts') or {}).get('eligible'), int):
            data['homes']['counts']['eligible'] = len(data['homes']['products'])
    gone = [p['id'] for p in data['products'] if p['id'] in held] + gone_homes
    data['products'] = [p for p in data['products'] if p['id'] not in held]
    for m in data['makers']:
        m['products'] = [i for i in m['products'] if i not in held]
    emptied = {m['key'] for m in data['makers'] if not m['products']}
    for k in ('leads', 'showcases', 'offers'):
        if any(key in emptied for key in (data.get(k) or {})):
            raise SystemExit('gallery holds: maker %s is referenced by %s' % (sorted(emptied), k))
    data['makers'] = [m for m in data['makers'] if m['products']]
    return gone


def apply_tile_illustrations(data, path=TILE_ILLUSTRATIONS):
    """Founder-approved AI illustrations for buildings without a cleared image (PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1).
    Each goes on its own building in its own collection only, and only while that building has no image of its own: a
    cleared supplier image always wins, so the illustration drops out on the next build once one is cleared. Fails loudly
    if a listed building is no longer in the gallery or sits in the other collection. Returns the ids applied."""
    if not pathlib.Path(path).exists():
        return []
    spec = json.load(open(path, encoding='utf-8'))
    pools = {'rooms': {p['id']: p for p in data['products']}, 'homes': {p['id']: p for p in data['homes']['products']}}
    applied = []
    for dec in spec['decisions']:
        for it in dec['items']:
            pid, coll = it['atlas_product_id'], it['collection']
            other = 'homes' if coll == 'rooms' else 'rooms'
            if pid in pools[other]:
                raise SystemExit('tile illustration %s: building %s is now in %s, not %s' % (it['id'], pid, other, coll))
            if pid not in pools[coll]:
                raise SystemExit('tile illustration %s: building %s is no longer in the gallery' % (it['id'], pid))
            prod = pools[coll][pid]
            if prod.get('img') and prod['img'].get('src'):
                continue
            img = dict(it['img'])
            if img.get('kind') != 'ai' or not img.get('caption'):
                raise SystemExit('tile illustration %s: must be kind "ai" with its caption' % it['id'])
            prod['img'] = img
            applied.append(pid)
    return applied


LIVING = ROOT / 'discovery-living-in-the-garden.html'
LG_BEGIN, LG_END = '<!-- PN-LG-GALLERY v1 · BEGIN', '<!-- PN-LG-GALLERY v1 · END -->'
# The makers with their own PlotNua showcase page (the showcases the supplier gallery linked to), by gallery key.
SHOWCASES = {'don-modular-homes': 'suppliers/don-modular-homes.html', 'elm-landscaping-garden-rooms': 'suppliers/elm-landscaping.html',
             'garden-room-ireland': 'suppliers/garden-room-ireland.html', 'gardenhouse24-ireland': 'suppliers/gardenhouse24.html',
             'the-pod-factory': 'suppliers/the-pod-factory.html', 'the-mobile-pods': 'suppliers/the-mobile-pods.html'}
# Every maker with a PlotNua showcase page that this page linked to (the supplier gallery's showcase cards), named in a
# plain line under the gallery: The Mobile Pods has no listed product but keeps its link from this page (founder
# publication decision, 3 Nov 2026).
SHOWCASE_LINE = [('Don Modular Homes', 'suppliers/don-modular-homes.html'), ('Elm Landscaping', 'suppliers/elm-landscaping.html'),
                 ('Garden Room Ireland', 'suppliers/garden-room-ireland.html'), ('Gardenhouse24', 'suppliers/gardenhouse24.html'),
                 ('The Mobile Pods', 'suppliers/the-mobile-pods.html'), ('The Pod Factory', 'suppliers/the-pod-factory.html')]
# 22 Dec 2026 (founder instruction): the BIOBUILDS Wanderlust is a standard Garden Homes listing. Its cleared photographs
# and plan (2 Dec 2026 supplied-media grant, scope "plotnua.ie publication") appear only inside its own product view.
# They are written once into the page as an inert <template> (PN-LG-WANDERLUST region): nothing is shown or loaded
# until that view copies them in, and the provenance guard still reads each file once, in a figure with its linked credit.
HOMES_MEDIA = {'recIBexeX8au55mVn': 'lg-wl-media'}
WL_BEGIN, WL_END = '<!-- PN-LG-WANDERLUST · BEGIN', '<!-- PN-LG-WANDERLUST · END -->'
WL_DIR = '/assets/suppliers/biobuilds/wanderlust/BIOBUILDS-Wanderlust-48-'
WL_CREDIT = '<a href="https://www.biobuilds.com/ie">%s: BIOBUILDS</a>'
# (file, width, height, alt, plan?) in the order the feature showed them: the winter exterior first.
WANDERLUST_MEDIA = [
    ('exterior-01.jpg', 1600, 2000, 'Wanderlust in winter, its windows lit and a timber deck set out in the snow', False),
    ('interior-10.jpg', 2000, 1333, 'Wanderlust living area with a corner sofa and floor-length curtains', False),
    ('interior-07.jpg', 1600, 2000, 'Wanderlust kitchen and dining area under a slatted timber ceiling, with full-height glazing', False),
    ('interior-09.jpg', 1682, 2000, 'Wanderlust shower room, seen from the hallway', False),
    ('interior-08.jpg', 1920, 1080, 'Wanderlust bedroom with a double bed, an armchair and a full-height window', False),
    ('plan-1-bedroom.png', 1700, 1550, 'Wanderlust one-bedroom floor plan', True),
    ('exterior-05.jpg', 2000, 1500, 'Wanderlust long elevation in dark vertical timber cladding, with a timber deck on gravel', False),
    ('exterior-04.jpg', 2000, 1191, 'Wanderlust end and side elevations, the building raised above a gravel bed', False),
    ('exterior-03.jpg', 1500, 2000, 'Wanderlust corner with a large picture window and timber steps in long grass', False),
    ('exterior-02.jpg', 2000, 1200, 'Wanderlust behind a wide timber deck among trees', False),
    ('exterior-06.jpg', 1280, 1588, 'A breakfast table and a hot tub in the snow beside the Wanderlust', False),
]


def wanderlust_region():
    figs = []
    for f, w, h, alt, plan in WANDERLUST_MEDIA:
        src = WL_DIR + f
        cap = ('One-bedroom layout \u00b7 ' + WL_CREDIT % 'Plan') if plan else WL_CREDIT % 'Photo'
        figs.append('  <figure class="wanderlust-media-item%s"><img src="%s" width="%d" height="%d" alt="%s" data-kind="%s" loading="lazy" decoding="async">'
                    '<span class="dg-chip">%s</span><figcaption>%s</figcaption>%s</figure>' % (' is-plan' if plan else '', src, w, h, html.escape(alt), 'Floor plan' if plan else 'Photograph', 'Floor plan' if plan else 'Photograph', cap,
                    '<a class="wl-plan-open" href="%s">Open the plan full size</a>' % src if plan else ''))
    return (WL_BEGIN + ' · 22 Dec 2026 (founder instruction): the BIOBUILDS Wanderlust photographs and plan, for its own product view\n'
            '     only. An inert template: not shown and not loaded until that view copies it in. Built by\n'
            '     atlas-tools/prototypes/garden-buildings/build.py; do not hand-edit. -->\n'
            '<template id="lg-wl-media">\n' + '\n'.join(figs) + '\n</template>\n' + WL_END)


EDITORIAL_LEADS = pathlib.Path(__file__).parent / 'lg-editorial-leads.json'


def editorial_leads(data, path=EDITORIAL_LEADS):
    """Founder-approved default leads (lg-editorial-leads.json): {maker key: product id} for the Garden Rooms default
    sort. Fails loudly if a listed building is no longer in that maker's Garden Rooms list, so a stale entry can never
    silently point at nothing or at another maker's building."""
    if not pathlib.Path(path).exists():
        return {}
    spec = json.load(open(path, encoding='utf-8'))
    makers = {m['key']: set(m['products']) for m in data['makers']}
    out = {}
    for e in spec.get('leads', []):
        if e.get('collection') != 'rooms':
            raise SystemExit('editorial lead %s: only the Garden Rooms collection is supported' % e.get('product'))
        if e['product'] not in makers.get(e['maker'], set()):
            raise SystemExit('editorial lead %s: not in maker %s\'s Garden Rooms list' % (e['product'], e['maker']))
        out[e['maker']] = e['product']
    return out


def active_partners(makers):
    """Maker keys with an ACTIVE commercial arrangement: the Atlas Partners records mirrored, by opaque key, in
    atlas-tools/commercial-arrangements-register.json (Partnership Status = Active). Image permission, Negotiating,
    Contacted, Paused and 'Agreed, not live' never count. Used only for the default display order, never for which
    products are listed, their facts or the price filters and sorts."""
    import hashlib
    reg = json.load(open(ROOT / 'atlas-tools' / 'commercial-arrangements-register.json', encoding='utf-8'))
    keys = {a['key'] for a in reg.get('active', [])}
    return sorted(m['key'] for m in makers if hashlib.sha256(m['name'].encode()).hexdigest()[:12] in keys)


def live_offers(makers):
    """"Get a PlotNua discount": a LIVE offer in commercial/referral-offers.json (founder-approved wording and disclosure) for
    a maker on this page, with an actual homeowner saving and a working PlotNua purchase or redemption route. A referral
    commission, a negotiation or a partnership alone never qualifies. Optional "products" narrows it to listed product ids."""
    d = json.load(open(ROOT / 'commercial' / 'referral-offers.json', encoding='utf-8'))
    names = {m['name']: m['key'] for m in makers}
    out = {}
    for o in d.get('offers', []):
        k = names.get(o.get('maker'))
        # A PlotNua route is required ("plotnuaRoute": a page on plotnua.ie where the saving is bought or redeemed). A
        # supplier's own shop with a code is a referral offer, not a PlotNua purchase or redemption route.
        route = o.get('plotnuaRoute') or ''
        if k and o.get('state') == 'LIVE' and o.get('discountPercent') and o.get('how') and route.startswith('/') and not route.startswith('//'):
            out[k] = {'pct': o['discountPercent'], 'href': route, 'how': o['how'], 'products': o.get('products') or None}
    return out


def quote_products(products):
    """Products with "Get a quote through PlotNua": ONLY while Package N is public, for a supplier on its written-agreement
    list (atlas-tools/release/plotnua-introductions.json "suppliers", mirrored by the Worker's INTRO_SUPPLIERS), and only
    for the Atlas product ids that agreement covers ("products"). Otherwise none, and the page is unchanged."""
    cfg = json.load(open(ROOT / 'atlas-tools' / 'release' / 'plotnua-introductions.json', encoding='utf-8'))
    if cfg.get('public') is not True:
        return None
    ids = {p['id'] for p in products}
    prods = {}
    for slug, sup in (cfg.get('suppliers') or {}).items():
        for pid in sup.get('products') or []:
            if pid in ids:
                prods[pid] = slug
    if not prods:
        return None
    import sys
    sys.path.insert(0, str(ROOT / 'atlas-tools'))
    import plotnua_introductions as PI       # Package N's approved wording, counties and timeframes, reused as they are
    return {'endpoint': cfg['endpoint'], 'privacy': '/' + cfg['privacy_anchor'], 'products': prods,
            'suppliers': {slug: sup['name'] for slug, sup in cfg['suppliers'].items()},
            'consent': {slug: PI.supplier_consent(sup['name']) for slug, sup in cfg['suppliers'].items()},
            'disclosure': PI.DISCLOSURE, 'counties': PI.COUNTIES, 'timeframes': PI.TIMEFRAMES}


def display_names():
    """The Maker Explorer's governed display names (build-maker-explorer.py DISPLAY_NAME_BY_ID): a product whose Atlas
    name carries a PlotNua research note is shown by the maker's own heading. One list, read from there."""
    import importlib.util, sys as _sys
    argv = _sys.argv; _sys.argv = [argv[0]]
    try:
        spec = importlib.util.spec_from_file_location('mx', ROOT / 'atlas-tools' / 'build-maker-explorer.py')
        mx = importlib.util.module_from_spec(spec); spec.loader.exec_module(mx)
    finally:
        _sys.argv = argv
    return {k: v['display'] for k, v in mx.DISPLAY_NAME_BY_ID.items()}


MODEL_DETAILS = pathlib.Path(__file__).with_name('lg-model-details.json')


def apply_model_details(data):
    """Add specifications from Atlas and exact-model supplier checks to the existing public gallery."""
    editorial = json.loads(MODEL_DETAILS.read_text(encoding='utf-8'))
    universe = json.loads((ROOT / 'garden-room-recommendation-universe-v1.json').read_text(encoding='utf-8'))
    features_by_id = {p['id']: p.get('features') or {} for p in universe['products']}
    for p in data['products'] + data['homes']['products']:
        features = features_by_id.get(p['id'], {})
        specs = {}
        area = features.get('floorArea') or {}
        if (area.get('status') == 'Verified' and area.get('feature') == 'Internal Floor Area'
                and type(area.get('number')) in (int, float) and area['number'] > 0 and area.get('unit') == 'm²'):
            specs['Internal floor area'] = f"{area['number']:g} m²"
        dimensions = features.get('externalDimensions') or {}
        size = dimensions.get('text') or ''
        if dimensions.get('status') in ('Verified', 'Published') and re.fullmatch(
                r'\d+(?:\.\d+)?\s*(?:cm|mm|m|ft)?\s*[x×]\s*\d+(?:\.\d+)?\s*(?:cm|mm|m|ft)(?: exterior)?', size):
            specs['External dimensions'] = re.sub(r'\s*[x×]\s*', ' × ', size)
        model = editorial.get(p['id'], {})
        if model:
            specs.pop('External dimensions', None)
            if 'Supplier-listed floor area' in model['specs']:
                specs.pop('Internal floor area', None)
            specs.update(model['specs'])
            p['url'] = model['source']
            if model.get('showcase'):
                p['showcase'] = model['showcase']
            if model.get('priceNote') and (p.get('price') or {}).get('lo') is None:
                p['price']['fig'] = model['priceNote']
            if model.get('image') and not p['img']:
                p['img'] = model['image']
        if specs:
            p['specs'] = specs


def write_living(data):
    """Write the on-page gallery into Living in the Garden, directly after <main>, replacing the previous build."""
    data = {k: v for k, v in data.items() if k != 'choices'}
    apply_model_details(data)
    names = display_names()
    for p in data['products'] + data['homes']['products']:
        if p['id'] in names:
            p['name'] = names[p['id']]
        # An image PlotNua hosts is addressed on the page's own origin (relative), never as https://plotnua.ie/...:
        # the same file, no cross-origin request (the deploy pipeline's privacy proof runs the page from a test origin).
        im = p.get('img') or {}
        if isinstance(im.get('src'), str) and im['src'].startswith('https://plotnua.ie/'):
            im['src'] = im['src'][len('https://plotnua.ie/'):]
    keys = {m['key'] for m in data['makers']} | {m['key'] for m in data['homes']['makers']}
    data['showcases'] = {k: v for k, v in SHOWCASES.items() if k in keys}
    data.pop('homesFeature', None)
    data['homesMedia'] = HOMES_MEDIA
    allm = data['makers'] + data['homes']['makers']
    data['partners'] = active_partners(allm)
    leads = editorial_leads(data)
    if leads: data['leads'] = leads
    else: data.pop('leads', None)
    data['offers'] = live_offers(allm)
    q = quote_products(data['products'] + data['homes']['products'])
    if q: data['intro'] = q
    else: data.pop('intro', None)
    src = LIVING.read_text(encoding='utf-8')
    sec = (pathlib.Path(__file__).parent / 'living-section.html').read_text(encoding='utf-8')
    R, Hm = data['makers'], data['homes']['makers']
    nR, nH = len(data['products']), len(data['homes']['products'])
    def az(title, makers, base, word):
        return ('<div class="lg-gx-azcol"><h3>%s</h3><ul>' % html.escape(title)) + ''.join(
            '<li><a href="discovery-living-in-the-garden-maker.html#/%s/g/%s">%s</a> <span>%d %s</span></li>' % (base, html.escape(m['key']), html.escape(m['name']), len(m['products']),
                                                                         word if len(m['products']) == 1 else word + 's')
            for m in sorted(makers, key=lambda m: m['name'].lower())) + '</ul></div>'
    for _, pg in SHOWCASE_LINE:
        assert (ROOT / pg).is_file(), pg
    show = 'Makers with their own PlotNua showcase: ' + ', '.join('<a href="%s">%s</a>' % (pg, html.escape(n)) for n, pg in SHOWCASE_LINE) + '.'
    choices = ('    <a class="lg-gx-opt" href="discovery-living-in-the-garden-garden-rooms.html"><span class="lg-gx-t">Garden Rooms</span>'
               '<span class="lg-gx-d">For work or leisure: offices, studios and extra space.</span><span class="lg-gx-n">%ROOMS_N%</span></a>\n'
               '    <a class="lg-gx-opt" href="discovery-living-in-the-garden-garden-homes.html"><span class="lg-gx-t">Garden Homes</span>'
               '<span class="lg-gx-d">Self-contained buildings designed for living.</span><span class="lg-gx-n">%HOMES_N%</span></a>\n'
               '    <a class="lg-gx-opt lg-gx-opt--pods" href="discovery-pods-and-unusual-spaces.html"><span class="lg-gx-t">Pods &amp; Unusual Spaces</span><span class="lg-gx-d">Glamping pods, A-frames and unusual garden retreats.</span><span class="lg-gx-n">Explore 9 designs<span aria-hidden="true"> \u2192</span></span></a>\n'
               '    <a class="lg-gx-opt lg-gx-opt--guide" href="discovery-living-in-the-garden-before-you-build.html"><span class="lg-gx-t">Before you build</span>'
               '<span class="lg-gx-d">Planning rules, costs and what to check.</span><span class="lg-gx-n">Read the guide<span aria-hidden="true"> \u2193</span></span></a>')
    sec = sec.replace('%CHOICES%', choices)
    mob = (pathlib.Path(__file__).parent / 'living-choices-m.html').read_text(encoding='utf-8').replace('%CHOICES%', choices)
    mob = mob.replace('%ROOMS_N%', '%d garden rooms \u00b7 %d makers' % (nR, len(R))).replace('%HOMES_N%', '%d garden homes \u00b7 %d makers' % (nH, len(Hm)))
    # The arrangement sentence stays exactly as approved while it is true. A maker with an ACTIVE arrangement, or a live
    # quote route, replaces it with the disclosure (check-commercial-disclosure.py refuses the old sentence then).
    if data['partners'] or data.get('intro'):
        arr = ('Makers are not ranked. Where PlotNua has an active commercial arrangement with a maker, PlotNua may receive a '
               'referral fee; such makers are shown first in the default order and marked, and the arrangement never changes '
               'what is listed or its facts.')
    else:
        arr = 'Makers are not ranked, and PlotNua has no commercial arrangement with any maker listed.'
    sec = sec.replace('%ARRANGEMENT%', arr)
    sec = (sec.replace('%SHOWCASES%', show).replace('%ROOMS_N%', '%d garden rooms \u00b7 %d makers' % (nR, len(R)))
              .replace('%HOMES_N%', '%d garden homes \u00b7 %d makers' % (nH, len(Hm)))
              .replace('%AZ_SUMMARY%', 'All %d garden room makers and %d garden home makers, A to Z' % (len(R), len(Hm)))
              .replace('%AZ_LISTS%', az('Garden rooms', R, 'rooms', 'building') + az('Garden homes', Hm, 'homes', 'home'))
              .replace('/*DATA*/null', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')))
    MB, ME = '<!-- PN-LG-GALLERY v1 · MOBILE CHOICES · BEGIN', '<!-- PN-LG-GALLERY v1 · MOBILE CHOICES · END -->'
    if MB in src:
        a, z = src.index(MB), src.index(ME) + len(ME)
        src = src[:a] + mob + src[z:]
    else:
        h = src.index('<div class="d-hero-copy in" id="dHeroCopy">'); e = src.index('</h1>', h) + len('</h1>')
        src = src[:e] + '\n    ' + mob + src[e:]
    if LG_BEGIN in src:
        a, z = src.index(LG_BEGIN), src.index(LG_END) + len(LG_END)
        src = src[:a] + sec.rstrip('\n') + src[z:]
    else:
        m = '<main id="pn-main">\n'
        assert src.count(m) == 1
        src = src.replace(m, m + sec, 1)
    if WL_BEGIN in src:
        a, z = src.index(WL_BEGIN), src.index(WL_END) + len(WL_END)
        src = src[:a] + wanderlust_region() + src[z:]
    else:
        e = src.index(LG_END) + len(LG_END)
        src = src[:e] + '\n' + wanderlust_region() + src[e:]
    LIVING.write_text(src, encoding='utf-8')
    print('wrote the Living in the Garden gallery: %d makers, %d buildings; homes %d makers, %d homes; %d bytes of data'
          % (len(R), nR, len(Hm), nH, len(json.dumps(data, ensure_ascii=False, separators=(',', ':')))))


def room_entries(cards, uni, orgs, prod_org, pricing):
    """The Garden Rooms makers and products for the given cards, exactly as the full build makes them. Shared by the
    full build and by --add-products (26 Dec 2026), so an added building is built by the same code as every other."""
    makers, products = {}, []
    for c in cards:
        u = uni[c['id']]
        org_id = prod_org.get(c['id'])
        of = orgs.get(org_id, {})
        key = slug(c['org'])
        if key not in makers:
            grp, county, disp, full = location(of.get('Headquarters'))
            makers[key] = {'key': key, 'name': c['org'], 'website': of.get('Website') or '', 'loc': {'group': grp, 'county': county, 'display': disp, 'full': full},
                           'coverage': None, 'products': []}
        rec_ids = (u.get('priceEvidenceRef') or {}).get('recordIds') or []
        excl = next((pricing[r]['Known Exclusions'] for r in rec_ids if r in pricing and pricing[r].get('Known Exclusions')), '')
        f = u.get('features') or {}
        ft = lambda k: ((f.get(k) or {}).get('text') or '') if isinstance(f.get(k), dict) else ''
        lo, hi, vat = price_number(c)
        lines = [{'c': l['cls'].replace('pn-sl-line ', '').strip(), 'p': l['parts'] or [l['text']]} for l in c['lines']
                 if any(k in l['cls'] for k in KEEP_LINES)]
        if c['st'] == 'confirmed':
            reg = REGIONAL.get(c['org'])
            cov = reg[0] if reg else ROI
        else:
            cov = []
        pe = u.get('priceEvidence') or {}
        hold = pe.get('presentationHold') or {}
        # Your Plot's regional reader (pnSlRegionalPrice): a verified, VAT-inclusive Dublin and Wicklow price counts only
        # for an address there and only while hold.freshUntil holds. Mirrored here for the delivery-county filter.
        reg = None
        if hold.get('region') == 'Dublin and Wicklow' and hold.get('vatBasis') == 'included' and pe.get('status') == 'Verified' \
                and pe.get('evidenceScope') == 'Product-Specific' and (hold.get('freshUntil') or '') >= '2026-12-20' and pe.get('base'):
            reg = {'amt': pe['base'], 'cov': ['Dublin', 'Wicklow'], 'tag': c['scope']['tag'] or 'Installed price'}
        if reg:
            reg['fu'] = hold.get('freshUntil')
        # LAST DAY A FIGURE MAY BE SHOWN (21 Dec 2026): an R-MATCH price until its priceFreshUntil; Your Plot's supply-only
        # figure (pnSlSupplyOnlyFigure) until 180 days after its last price check. The page drops a figure after that day
        # (lg-gallery.js) and the daily price-expiry job rewrites it (atlas-tools/lg_gallery_expiry.py).
        fu = None
        if (c['price'] or {}).get('known') or (c['price'] or {}).get('sup'):
            if (c['price'] or {}).get('sup'):
                chk = (u.get('priceEvidenceRef') or {}).get('lastPriceCheck')
                if isinstance(chk, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', chk):
                    import datetime as _dt
                    fu = (_dt.date.fromisoformat(chk) + _dt.timedelta(days=180)).isoformat()
            elif u.get('priceState') == 'eligible' and u.get('priceFreshUntil'):
                fu = u['priceFreshUntil']
        cst = costs(c, u, excl)
        prod = {'id': c['id'], 'fu': fu, 'reg': reg, 'cost': cst, 'scope': c['scope'], 'm': key, 'name': c['name'], 'type': c['type'], 'use': use_of(c), 'style': c['style'] or '',
                'url': c['url'], 'st': c['st'], 'lo': lo, 'hi': hi, 'vat': vat, 'img': c['image'], 'lines': lines,
                'excl': excl, 'cov': 'all' if cov == ROI else cov,
                'ev': {k: v for k, v in {k: ev_read(v) for k, v in {'Installation': ft('installationModel'), 'Delivery': ft('deliveryBasis'),
                       'Base or foundation': ft('foundationBaseRequirement'), 'Irish availability': ft('irishAvailability')}.items()}.items() if v}}
        products.append(prod)
        makers[key]['products'].append(c['id'])
    for m in makers.values():
        reg = REGIONAL.get(m['name'])
        ps = [p for p in products if p['m'] == m['key']]
        conf = any(p['st'] == 'confirmed' for p in ps)
        m['coverage'] = (reg[1] if reg else ('Delivers across Ireland. ' + NATIONAL_NOTES.get(m['name'], '')).strip()) if conf else \
            ('Delivery to Ireland not confirmed: published delivery covers the UK only.' if all(p['st'] == 'no-published-irish-route' for p in ps)
             else 'Delivery to Ireland not yet confirmed.')
    return makers, products


def add_products():
    """--add-products (26 Dec 2026): add NEW Garden Rooms buildings to the gallery already on the page, without
    rebuilding any other listing. The added buildings are built by room_entries() -- the full build's own code -- from
    Your Plot's card output for those buildings only (--cards), the published universe and a scoped Atlas read of their
    organisations and pricing (--snapshot). Every existing maker, building and home is carried over unchanged; the run
    refuses if a card names a building that is already listed, that the published universe does not hold, or that would
    join a maker already in the gallery (that maker's range needs a full build). Founder-approved tile illustrations
    are then applied by apply_tile_illustrations() exactly as in the full build."""
    import copy
    ap = argparse.ArgumentParser()
    ap.add_argument('--add-products', action='store_true', required=True)
    ap.add_argument('--cards', required=True)
    ap.add_argument('--snapshot', required=True)
    ap.add_argument('--universe', default=str(ROOT / 'garden-room-recommendation-universe-v1.json'))
    # --join-maker (26 Dec 2026, founder instruction, Batch 23): add exactly ONE named building to ONE named maker that is
    # already in the gallery. The maker's own record may change only by its products list gaining that one building at the
    # end; its name, website, location and coverage are carried over unchanged. Every other maker, building and home is
    # still carried over byte-for-byte (the boundary check below is unchanged except for that one list).
    ap.add_argument('--join-maker', default=None, help='existing maker key that the single added building joins')
    a = ap.parse_args()
    src = LIVING.read_text(encoding='utf-8')
    m = re.search(r'<script type="application/json" id="dg-data">(.*?)</script>', src, re.S)
    data = json.loads(m.group(1).replace('<\\/', '</'))
    before = copy.deepcopy(data)
    cards = json.load(open(a.cards, encoding='utf-8'))
    uni = {p['id']: p for p in json.load(open(a.universe, encoding='utf-8'))['products']}
    snap = json.load(open(a.snapshot, encoding='utf-8'))
    orgs = {r['id']: r['fields'] for r in snap['organisations']}
    prod_org = {r['id']: link_id((r['fields'].get('Organisation') or [None])[0]) for r in snap['products'] if r['fields'].get('Organisation')}
    pricing = {r['id']: r['fields'] for r in snap['pricing']}
    listed = {p['id'] for p in data['products']} | {p['id'] for p in data['homes']['products']}
    keys = {mk['key'] for mk in data['makers']}
    for c in cards:
        if c.get('err'):
            raise SystemExit('add: card %s could not be built by Your Plot (%s)' % (c['id'], c['err']))
        if c['id'] in listed:
            raise SystemExit('add: %s is already in the gallery; a change to a listed building needs a full build' % c['id'])
        if c['id'] not in uni:
            raise SystemExit('add: %s is not in the published universe' % c['id'])
        if c['id'] not in prod_org:
            raise SystemExit('add: %s is not in the Atlas read' % c['id'])
    new_makers, new_products = room_entries(cards, uni, orgs, prod_org, pricing)
    clash = sorted(set(new_makers) & keys)
    joined = None
    if a.join_maker:
        if len(cards) != 1 or len(new_products) != 1:
            raise SystemExit('add: --join-maker adds exactly one building; %d given' % len(cards))
        if sorted(new_makers) != [a.join_maker] or clash != [a.join_maker]:
            raise SystemExit('add: --join-maker %s: the building belongs to %s, not to that existing maker'
                             % (a.join_maker, sorted(new_makers)))
        joined = (a.join_maker, new_products[0]['id'])
        for mk in data['makers']:
            if mk['key'] == a.join_maker:
                mk['products'] = mk['products'] + [joined[1]]
        new_makers = {}
    elif clash:
        raise SystemExit('add: maker(s) %s are already in the gallery; adding to an existing range needs a full build' % clash)
    data['makers'] = sorted(data['makers'] + list(new_makers.values()), key=lambda mk: mk['name'].lower())
    data['products'] = data['products'] + new_products
    # An illustration already applied on the page is not applied twice: only buildings without an image are touched.
    apply_tile_illustrations(data)
    # BOUNDARY: everything that was on the page is unchanged, and only the new makers and buildings were added.
    old_m = {mk['key']: mk for mk in before['makers']}
    old_p = {p['id']: p for p in before['products']}
    for mk in data['makers']:
        if mk['key'] in old_m and mk != old_m[mk['key']]:
            if joined and mk['key'] == joined[0] and mk == dict(old_m[mk['key']], products=old_m[mk['key']]['products'] + [joined[1]]):
                continue
            raise SystemExit('add: existing maker %s would change' % mk['key'])
    if joined and len(data['makers']) != len(before['makers']):
        raise SystemExit('add: --join-maker must not add or remove a maker')
    for p in data['products']:
        if p['id'] in old_p and p != old_p[p['id']]:
            raise SystemExit('add: existing building %s would change' % p['id'])
    if data['homes'] != before['homes'] or any(data.get(k) != before.get(k) for k in before if k not in ('makers', 'products', 'choices')):
        raise SystemExit('add: something outside the Garden Rooms makers and buildings would change')
    print('added %d maker(s), %d building(s): %s%s' % (len(new_makers), len(new_products), ', '.join(sorted(new_makers)),
          (' (joined existing maker %s: %s)' % joined) if joined else ''))
    return write_living(data)


def from_page():
    """--from-page: rewrite the gallery and the Wanderlust region from the data already on the page (no Atlas read), so a
    presentation change cannot alter any listing, price or approved tile image (e.g. the Batch 1 and 2 illustrations)."""
    src = LIVING.read_text(encoding='utf-8')
    m = re.search(r'<script type="application/json" id="dg-data">(.*?)</script>', src, re.S)
    return write_living(json.loads(m.group(1).replace('<\\/', '</')))


def apply_illustrations_only():
    """--apply-illustrations (27 Dec 2026, Batch 33): place founder-approved tile illustrations on buildings ALREADY in the
    gallery that have no image, from the data already on the page (no Atlas read, no catalogue change). BOUNDARY: the run
    refuses unless the only difference from the page as it stood is an 'img' gained by a building that had none and that
    lg-tile-illustrations.json names; every maker, price, link and other image is carried over unchanged."""
    import copy
    import sys as _sys
    src = LIVING.read_text(encoding='utf-8')
    m = re.search(r'<script type="application/json" id="dg-data">(.*?)</script>', src, re.S)
    data = json.loads(m.group(1).replace('<\\/', '</'))
    before = copy.deepcopy(data)
    # --refresh-home ID (27 Dec 2026, Batch 33 option B): after a targeted Additional Home correction
    # (atlas-tools/publish-targeted-home-update.py), rebuild that ONE home's entry from the published universe
    # with homes_data() -- the full build's own code -- carrying over everything else. Only its 'url' and 'desc'
    # may change (the two fields that correction can move); any other difference refuses.
    refresh = [x for i, x in enumerate(_sys.argv) if i and _sys.argv[i - 1] == '--refresh-home']
    if refresh:
        fresh = {p['id']: p for p in homes_data(ROOT / 'additional-home-universe-v1.json', {})['products']}
        for hid in refresh:
            cur = [p for p in data['homes']['products'] if p['id'] == hid]
            if len(cur) != 1 or hid not in fresh:
                raise SystemExit('apply: --refresh-home %s is not a listed home in both the page and the universe' % hid)
            cur, new = cur[0], dict(fresh[hid], img=cur[0].get('img'))
            if {k: v for k, v in new.items() if k not in ('url', 'desc')} != {k: v for k, v in cur.items() if k not in ('url', 'desc')}:
                raise SystemExit('apply: --refresh-home %s would change more than its url and description' % hid)
            cur['url'], cur['desc'] = new['url'], new['desc']
        # The illustration boundary below then holds against the page as refreshed.
        before = copy.deepcopy(data)
    # --drop-held-homes (27 Dec 2026, Batch 35): after a founder publication hold has been published into
    # additional-home-universe-v1.json (atlas-tools/publish-targeted-home-update.py --hold), take those homes off the
    # page exactly as the full build's homes_data() would (it lists only PUBLISHABLE, ELIGIBLE records): drop the
    # building, drop it from its maker's list, recompute that maker's coverage line with homes_data()'s rule and the
    # eligible count. Only the held homes' maker may change, and a maker left with no home refuses.
    if '--drop-held-homes' in _sys.argv[1:]:
        uni = {p['id']: p for p in json.load(open(ROOT / 'additional-home-universe-v1.json', encoding='utf-8'))['products']}
        held = [p['id'] for p in data['homes']['products']
                if (uni.get(p['id']) or {}).get('publicVisibility') != 'PUBLISHABLE'
                or ((uni.get(p['id']) or {}).get('qualification') or {}).get('state') != 'ELIGIBLE']
        if not held:
            raise SystemExit('apply: --drop-held-homes found no held home on the page')
        mk_before = {m['key']: copy.deepcopy(m) for m in data['homes']['makers']}
        data['homes']['products'] = [p for p in data['homes']['products'] if p['id'] not in held]
        for m in data['homes']['makers']:
            if any(h in m['products'] for h in held):
                m['products'] = [i for i in m['products'] if i not in held]
                if not m['products']:
                    raise SystemExit('apply: --drop-held-homes would leave %s with no home' % m['name'])
                ps = [p for p in data['homes']['products'] if p['m'] == m['key']]
                m['coverage'] = 'Delivers across Ireland.' if all(p['cov'] == 'all' for p in ps) else 'Delivery to Ireland not yet confirmed.'
        for m in data['homes']['makers']:
            o = mk_before[m['key']]
            if {k: v for k, v in m.items() if k not in ('products', 'coverage')} != {k: v for k, v in o.items() if k not in ('products', 'coverage')}:
                raise SystemExit('apply: --drop-held-homes would change maker %s beyond its list and coverage' % m['name'])
        if isinstance((data['homes'].get('counts') or {}).get('eligible'), int):
            data['homes']['counts']['eligible'] = len(data['homes']['products'])
        print('dropped %d held home(s) from the page: %s' % (len(held), ', '.join(held)))
        before = copy.deepcopy(data)
    # --apply-gallery-holds (27 Dec 2026, PN-FDR-2026-12-27-LG-GALLERY-HOLDS-9): remove the Garden Rooms listings named in
    # lg-gallery-holds.json from the page as it stands, exactly as the full build's apply_gallery_holds() would. Only those
    # buildings, their makers' lists and any maker left empty may change; anything else refuses.
    if '--apply-gallery-holds' in _sys.argv[1:]:
        mk_before = {m['key']: copy.deepcopy(m) for m in data['makers']}
        gone = apply_gallery_holds(data)
        if not gone:
            raise SystemExit('apply: --apply-gallery-holds found no held listing on the page')
        held = set(gone)
        hb = before['homes']
        if [p for p in hb['products'] if p['id'] not in held] != data['homes']['products'] \
                or [dict(m, products=[i for i in m['products'] if i not in held]) for m in hb['makers'] if [i for i in m['products'] if i not in held]] != data['homes']['makers']:
            raise SystemExit('apply: --apply-gallery-holds would change a Garden Home that is not held')
        if [p for p in before['products'] if p['id'] not in held] != data['products']:
            raise SystemExit('apply: --apply-gallery-holds would change a building that is not held')
        for m in data['makers']:
            o = mk_before[m['key']]
            if dict(m, products=None) != dict(o, products=None) or m['products'] != [i for i in o['products'] if i not in held]:
                raise SystemExit('apply: --apply-gallery-holds would change maker %s beyond its list' % m['name'])
        removed = sorted(set(mk_before) - {m['key'] for m in data['makers']})
        print('gallery holds: removed %d listing(s) %s; makers removed: %s' % (len(gone), ', '.join(gone), ', '.join(removed) or 'none'))
        before = copy.deepcopy(data)
    if '--apply-image-types' in _sys.argv[1:]:
        changed = apply_image_types(data)
        kinds = {r['productId']: r.get('kind', 'unconfirmed') for r in json.load(open(IMAGE_TYPES, encoding='utf-8'))['rows']}
        keep = copy.deepcopy(before)
        for p in keep['products'] + keep['homes']['products']:
            if p['id'] in changed: p['img']['kind'] = kinds[p['id']]
        if keep != data:
            raise SystemExit('apply: --apply-image-types would change more than the named images\' kind')
        print('image types: %d image(s) given a register type: %s' % (len(changed), ', '.join(changed) or 'none'))
        before = copy.deepcopy(data)
    applied = apply_tile_illustrations(data)
    named = {it['atlas_product_id'] for dec in json.load(open(TILE_ILLUSTRATIONS, encoding='utf-8'))['decisions'] for it in dec['items']}
    for coll in ('rooms', 'homes'):
        old = before['products'] if coll == 'rooms' else before['homes']['products']
        new = data['products'] if coll == 'rooms' else data['homes']['products']
        if [p['id'] for p in old] != [p['id'] for p in new]:
            raise SystemExit('apply: the %s buildings would change' % coll)
        for o, n in zip(old, new):
            if o == n:
                continue
            if (o.get('img') or {}).get('src') or o['id'] not in named or dict(n, img=o.get('img')) != o:
                raise SystemExit('apply: building %s would change beyond gaining its approved illustration' % o['id'])
    if data['makers'] != before['makers'] or data['homes']['makers'] != before['homes']['makers'] \
            or any(data.get(k) != before.get(k) for k in before if k not in ('products', 'homes')) \
            or any(data['homes'].get(k) != before['homes'].get(k) for k in before['homes'] if k != 'products'):
        raise SystemExit('apply: something other than the named buildings\' images would change')
    print('applied %d illustration(s) to buildings already listed: %s' % (len(applied), ', '.join(applied)))
    return write_living(data)


def main():
    import sys as _s
    if '--from-page' in _s.argv[1:]:
        return from_page()
    if '--apply-illustrations' in _s.argv[1:]:
        return apply_illustrations_only()
    if '--add-products' in _s.argv[1:]:
        return add_products()
    ap = argparse.ArgumentParser()
    ap.add_argument('--cards', required=True)
    ap.add_argument('--snapshot', required=True)
    ap.add_argument('--universe', default=str(ROOT / 'garden-room-recommendation-universe-v1.json'))
    ap.add_argument('--homes', default=str(ROOT / 'additional-home-universe-v1.json'))
    # 21 Dec 2026 (founder instruction): the gallery is part of Living in the Garden; this writes it into that page. (The
    # standalone garden-buildings.html of held draft PR #289 is not part of this release; its template stays on that branch.)
    ap.add_argument('--target', choices=['living'], default='living')
    a = ap.parse_args()
    cards = json.load(open(a.cards, encoding='utf-8'))
    uni = {p['id']: p for p in json.load(open(a.universe, encoding='utf-8'))['products']}
    snap = json.load(open(a.snapshot, encoding='utf-8'))
    orgs = {r['id']: r['fields'] for r in snap['organisations']}
    prod_org = {r['id']: link_id((r['fields'].get('Organisation') or [None])[0]) for r in snap['products'] if r['fields'].get('Organisation')}
    pricing = {r['id']: r['fields'] for r in snap['pricing']}
    assert len(cards) == len(uni), (len(cards), len(uni))

    makers, products = room_entries(cards, uni, orgs, prod_org, pricing)
    orgs_by_name = {(f.get('Organisation Name') or '').strip(): f for f in orgs.values()}
    reg = json.load(open(ROOT / 'image-provenance-records.json', encoding='utf-8'))
    ai_label = reg['labels']['AI_ILLUSTRATION']
    rights = json.load(open(ROOT / 'image-rights-manifest.json', encoding='utf-8'))
    rrows = rights if isinstance(rights, list) else next(v for v in rights.values() if isinstance(v, list) and v and isinstance(v[0], dict))
    bb = next(r for r in rrows if r['organisation_name'] == 'BIOBUILDS')
    # The two opening choices. Garden Rooms: DISC-008's generic AI illustration (no maker, no product); the master is the
    # <img src> and its recorded 480w/960w derivatives are offered in srcset (P12: a derivative is shown with its source).
    # Garden Homes: a BIOBUILDS Wanderlust photograph supplied under the 2 Dec 2026 supplied-media grant (scope
    # "plotnua.ie publication"), with that grant's credit and credit link. Both are page-level image uses that still need
    # the founder's approval on this page: the provenance guard currently pins the hosted Wanderlust files to
    # discovery-living-in-the-garden.html and DISC-008 to discovery and library-card surfaces.
    choices = [
        {'key': 'rooms', 'title': 'Garden Rooms', 'desc': 'Offices, studios and extra space for everyday use.', 'action': 'Browse garden rooms',
         'img': {'src': 'assets/disc008/img/DISC-008-POSSIBLE-20261111.webp',
                 'srcset': 'assets/disc008/img/DISC-008-POSSIBLE-480w-20261111.webp 480w, assets/disc008/img/DISC-008-POSSIBLE-960w-20261111.webp 960w, assets/disc008/img/DISC-008-POSSIBLE-20261111.webp 1672w',
                 'sizes': '(max-width: 720px) 100vw, 50vw', 'width': 1672, 'height': 941, 'kind': 'ai', 'label': ai_label, 'caption': ai_label,
                 'alt': 'AI-generated illustration: a contemporary charcoal-timber garden room at the end of an Irish back garden.'}},
        {'key': 'homes', 'title': 'Garden Homes', 'desc': 'Self-contained buildings designed for living.', 'action': 'Browse garden homes',
         'img': {'src': 'assets/suppliers/biobuilds/wanderlust/BIOBUILDS-Wanderlust-48-exterior-05.jpg', 'width': 2000, 'height': 1500, 'kind': 'photo',
                 'credit': bb['wanderlust_supplied_media']['photo_credit'], 'creditLink': bb['wanderlust_supplied_media']['credit_url'],
                 'alt': 'The BIOBUILDS Wanderlust, a dark timber-clad single-storey home on a timber deck.'}},
    ]
    data = {'makers': sorted(makers.values(), key=lambda m: m['name'].lower()), 'products': products,
            'bands': BANDS, 'roi': ROI, 'built': '20 Dec 2026', 'choices': choices, 'homes': homes_data(a.homes, orgs_by_name, bb.get('wanderlust_supplied_media'))}
    apply_gallery_holds(data)
    apply_image_types(data)
    # PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1: founder-approved tile illustrations, for buildings with no cleared image only.
    apply_tile_illustrations(data)
    if a.target == 'living':
        return write_living(data)
    tpl = (pathlib.Path(__file__).parent / 'template.html').read_text(encoding='utf-8')
    import sys
    sys.path.insert(0, str(ROOT / 'atlas-tools'))
    import pn_header
    page = 'garden-buildings.html'
    # Shared header (PN-FDR-2026-12-21-GARDEN-BUILDINGS-PAGE-USE): rendered exactly as pn_header renders it for an approved
    # page. The page has no banner of its own, so by the shared rule the PlotNua bar is the page's <header>.
    banner = not pn_header.has_own_banner(tpl[tpl.index('<body'):])
    out = tpl.replace('<!--HEAD-->', pn_header.head_block(page)).replace('<!--BAR-->', pn_header.bar(page, pn_header.RAIL_BEGIN in tpl, banner)) \
             .replace('<!--ROW-->', pn_header.row(page)) \
             .replace('/*DATA*/null', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
    OUT.write_text(out, encoding='utf-8')
    n_img = sum(1 for m in makers.values() if any((p['img'] or {}).get('src') for p in products if p['m'] == m['key']))
    print('wrote %s: %d makers (%d with an approved image), %d buildings; homes %d makers, %d buildings; %d bytes' % (OUT.name, len(makers), n_img, len(products),
          len(data['homes']['makers']), len(data['homes']['products']), len(out)))


if __name__ == '__main__':
    main()
