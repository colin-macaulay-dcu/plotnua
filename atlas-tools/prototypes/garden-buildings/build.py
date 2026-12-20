#!/usr/bin/env python3
"""PLOTNUA · Garden Buildings gallery: REVIEW PROTOTYPE (20 Dec 2026, not for release).

Builds prototype-garden-buildings.html, the first page on the reusable Discovery Gallery pattern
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
OUT = ROOT / 'prototype-garden-buildings.html'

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
    loghouse_out = 'delivery extra' in tag.lower()
    if loghouse_out: del_s = 'add'
    elif re.match(r'(INCLUDED|DELIVERY INCLUDED|FREE DELIVERY)', du):
        del_s = 'inc'; dq = ' within Dublin and Wicklow' if 'DUBLIN AND WICKLOW' in du[:60] else ' in Leinster' if 'LEINSTER' in du[:40] else ''
    elif du.startswith('NOT INCLUDED') or re.search(r'DELIVERY( AND FITTING)?: NOT INCLUDED', X) or 'Delivery, assembly and any base are not in this price' in card:
        del_s = 'add'
    elif re.search(r'FREE (NATIONWIDE )?DELIVERY|DELIVERY AND (PROFESSIONAL )?INSTALLATION (ARE )?INCLUDED|INCLUDING DELIVERY', iu) \
            or re.search(r'FREE DELIVERY TO ALL 32 COUNTIES|DELIVERY INCLUDED UNLESS STATED', irl.upper()):
        del_s = 'inc'; dq = ''
    else: del_s = 'ns'
    if inst_s == 'inc': inc.append('Installation')
    if del_s == 'inc': inc.append('Delivery' + dq)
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
    req_src = next((n for n in card_notes if re.search(r'base required', n, re.I)), '')
    m_inst = re.search(r'[^.]*\b(concrete base (is )?required|base required and not included|BASE IS REQUIRED AND EXCLUDED)[^.]*\.', inst, re.I)
    if re.match(r'(INCLUDED|CONCRETE BASE AND RADON BARRIER ARE PROVIDED|FOUNDATION IS INCLUDED|100MM SOLID BLOCK)', bu):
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
    if re.search(r'mains[^.]{0,40}(extra|quoted separately|not included)', card + ' ' + inst, re.I):
        add.append({'l': 'Mains electrical connection', 'd': 'Quoted separately.'})
    return {'inc': inc, 'add': add, 'ns': ns, 'base': base_s, 'tileExtra': tile_extra}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cards', required=True)
    ap.add_argument('--snapshot', required=True)
    ap.add_argument('--universe', default=str(ROOT / 'garden-room-recommendation-universe-v1.json'))
    a = ap.parse_args()
    cards = json.load(open(a.cards, encoding='utf-8'))
    uni = {p['id']: p for p in json.load(open(a.universe, encoding='utf-8'))['products']}
    snap = json.load(open(a.snapshot, encoding='utf-8'))
    orgs = {r['id']: r['fields'] for r in snap['organisations']}
    prod_org = {r['id']: link_id((r['fields'].get('Organisation') or [None])[0]) for r in snap['products'] if r['fields'].get('Organisation')}
    pricing = {r['id']: r['fields'] for r in snap['pricing']}
    assert len(cards) == len(uni), (len(cards), len(uni))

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
        cst = costs(c, u, excl)
        prod = {'id': c['id'], 'reg': reg, 'cost': cst, 'scope': c['scope'], 'm': key, 'name': c['name'], 'type': c['type'], 'use': use_of(c), 'style': c['style'] or '',
                'url': c['url'], 'st': c['st'], 'lo': lo, 'hi': hi, 'vat': vat, 'img': c['image'], 'lines': lines,
                'excl': excl, 'cov': 'all' if cov == ROI else cov,
                'ev': {k: v[:900] for k, v in {'Installation': ft('installationModel'), 'Delivery': ft('deliveryBasis'),
                       'Base or foundation': ft('foundationBaseRequirement'), 'Irish availability': ft('irishAvailability')}.items()}}
        products.append(prod)
        makers[key]['products'].append(c['id'])
    for m in makers.values():
        reg = REGIONAL.get(m['name'])
        ps = [p for p in products if p['m'] == m['key']]
        conf = any(p['st'] == 'confirmed' for p in ps)
        m['coverage'] = (reg[1] if reg else ('Delivers across Ireland. ' + NATIONAL_NOTES.get(m['name'], '')).strip()) if conf else \
            ('Delivery to Ireland not confirmed: published delivery covers the UK only.' if all(p['st'] == 'no-published-irish-route' for p in ps)
             else 'Delivery to Ireland not yet confirmed.')
    data = {'makers': sorted(makers.values(), key=lambda m: m['name'].lower()), 'products': products,
            'bands': BANDS, 'roi': ROI, 'built': '20 Dec 2026'}
    tpl = (pathlib.Path(__file__).parent / 'template.html').read_text(encoding='utf-8')
    import sys
    sys.path.insert(0, str(ROOT / 'atlas-tools'))
    import pn_header
    page = 'prototype-garden-buildings.html'
    out = tpl.replace('<!--HEAD-->', pn_header.head_block(page)).replace('<!--BAR-->', pn_header.bar(page, False, False)) \
             .replace('<!--ROW-->', pn_header.row(page)) \
             .replace('/*DATA*/null', json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
    OUT.write_text(out, encoding='utf-8')
    n_img = sum(1 for m in makers.values() if any((p['img'] or {}).get('src') for p in products if p['m'] == m['key']))
    print('wrote %s: %d makers (%d with an approved image), %d buildings, %d bytes' % (OUT.name, len(makers), n_img, len(products), len(out)))


if __name__ == '__main__':
    main()
