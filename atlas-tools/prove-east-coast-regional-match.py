#!/usr/bin/env python3
"""Regression proof: East Coast Carpentry's Dublin and Wicklow installed prices
in the Modern Garden Rooms shortlist (19 Dec 2026, founder batch on PR #274).

Runs the real journey in Chromium against a local copy of your-plot.html: the
Eircode is typed and the actual Find button (#findPlotBtn) is clicked. The
geocoder is replaced by recorded responses from the PlotNua geocode Worker, so
no live service is called. Nothing else leaves the machine.

Checked, desktop and mobile (founder rules of 19 Dec 2026):
  * Dublin (D01 F5P2) and Wicklow (A67 FW96), with the price check recorded
    (hold.freshUntil 2027-06-17): the 4 x 3 m (EUR 18,950) and 5 x 3 m
    (EUR 22,950) cards show the installed price, count as verified budget
    matches, say installation is included in Dublin and Wicklow, and their
    image loads. In EUR 30k+ the 5 x 5 m (EUR 28,450) is listed below budget.
  * Cork (T12 T997), a confirmed county elsewhere: East Coast is not on the
    shortlist at all, and the counts drop accordingly.
  * Unknown locality (no county in the address): the card stays, with the
    regional wording, and no verified-match label or count.
  * Dublin with the regional price undated, or expired (freshUntil
    2026-12-18): the card stays with the regional wording and is not counted
    as a verified match (PlotNua's R-MATCH freshness policy).
  * Dublin, then "Try another location", then Cork in the same page: the Cork
    result has no East Coast card and no stale Dublin count.
  * EUR 30k+ (all locations): the Sprout Pod 6 x 3 m is labelled as a guide
    price and no Shed/Office Combo is listed below budget.

Usage: python3 atlas-tools/prove-east-coast-regional-match.py
Needs: pip install playwright && python3 -m playwright install chromium
"""
import functools, http.server, json, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = {
    'dublin':  ('D01 F5P2', {'lat': 53.3493328, 'lon': -6.2606589, 'formattedAddress': 'North City, Dublin 1, Co. Dublin, D01 F5P2, Ireland', 'isRooftop': False}),
    'wicklow': ('A67 FW96', {'lat': 52.9855121, 'lon': -6.0505566, 'formattedAddress': 'Glebe, Wicklow, Co. Wicklow, A67 FW96, Ireland', 'isRooftop': False}),
    'cork':    ('T12 T997', {'lat': 51.8970608, 'lon': -8.4657933, 'formattedAddress': 'Ballintemple, Cork, Co. Cork, T12 T997, Ireland', 'isRooftop': False}),
    'unset':   ('D02 X285', {'lat': 53.3382, 'lon': -6.2591, 'formattedAddress': '', 'isRooftop': False}),
}
BUDGET = {'10k-20k': '€10,000 – €20,000', '20k-30k': '€20,000 – €30,000', '30k-plus': '€30,000+'}
EC = {'10k-20k': ('Premium Composite Garden Room 4m × 3m', '€18,950'),
      '20k-30k': ('Premium Composite Garden Room 5m × 3m', '€22,950')}
EC55 = 'Premium Composite Garden Room 5m × 5m'
READ = '''() => ({
  sub: document.querySelector('#pnSlSub').textContent.trim(),
  main: document.querySelectorAll('#pnSlGrid .pn-sl-card:not(.is-wildcard)').length,
  cards: [...document.querySelectorAll('#pnSlGrid .pn-sl-card, #pnSlLowerGrid .pn-sl-card')].map(c => ({
    below: !!c.closest('#pnSlLowerGrid'), name: c.querySelector('h3').textContent.trim(),
    price: (c.querySelector('.is-price') || {}).textContent || '',
    text: c.textContent.replace(/\\s+/g, ' '),
    img: (() => { const i = c.querySelector('img'); return i ? { ok: i.complete && i.naturalWidth > 0, src: i.currentSrc || i.src } : null; })() })),
  overflow: document.documentElement.scrollWidth > innerWidth + 1 })'''

failures, passes = [], 0
def check(ok, label):
    global passes
    if ok: passes += 1
    else: failures.append(label)
    print(('PASS ' if ok else 'FAIL ') + label)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve():
    httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, 'http://127.0.0.1:%d/your-plot.html' % httpd.server_address[1]

UNI = os.path.join(ROOT, 'garden-room-recommendation-universe-v1.json')
EC_IDS = {'rec45XRwQ4qqGCQbv', 'recMklMPlZN6DAmwc', 'recN0bJ1hnq0gaZ2R', 'rec8hgSQtX38xqHdZ', 'rechrLK9CR0ukDXrY'}
def universe(fresh):
    """The published universe, or a copy whose East Coast regional dates are removed or expired."""
    d = json.load(open(UNI, encoding='utf-8'))
    for p in d['products']:
        h = (p.get('priceEvidence') or {}).get('presentationHold')
        if p['id'] in EC_IDS and h:
            if fresh == 'undated': h.pop('freshUntil', None); h.pop('checked', None)
            elif fresh == 'expired': h['freshUntil'] = '2026-12-18'
    return json.dumps(d)

def page(browser, url, state, mobile, fresh='recorded'):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1366, 'height': 900},
                              is_mobile=mobile, has_touch=mobile)
    pg = ctx.new_page(); pg._errs = []
    pg.on('pageerror', lambda e: pg._errs.append(str(e)))
    def route(r):
        u = r.request.url
        if u.startswith('http://127.0.0.1'): return r.continue_()
        if 'plotnua-geocode' in u:
            h = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST'}
            if r.request.method == 'OPTIONS': return r.fulfill(status=204, headers=h)
            return r.fulfill(status=200, content_type='application/json', headers=h, body=json.dumps(GEO[state['loc']][1]))
        return r.abort()
    pg.route('**/*', route)
    if fresh != 'recorded':
        body = universe(fresh)
        pg.route('**/garden-room-recommendation-universe-v1.json',
                 lambda r: r.fulfill(status=200, content_type='application/json', body=body))
    pg.goto(url)
    try: pg.get_by_role('button', name='Reject optional').click(timeout=4000)
    except Exception: pass
    return pg

def journey(pg, state, loc, band):
    state['loc'] = loc
    pg.fill('#eircodeInput', GEO[loc][0])
    pg.click('#findPlotBtn')
    cont = pg.get_by_role('button', name='Continue').first
    cont.wait_for(state='visible', timeout=20000); cont.click()
    pg.get_by_role('button', name='Modern', exact=True).click()
    b = pg.get_by_role('button', name=BUDGET[band], exact=True)
    b.wait_for(state='visible', timeout=10000); b.click()
    pg.locator('#pnSlHeadline').wait_for(state='visible', timeout=30000)
    time.sleep(0.8)
    # Bring each East Coast card into view so its lazy image is requested, then wait for it.
    for el in pg.locator('.pn-sl-card', has_text='Premium Composite Garden Room').all():
        el.scroll_into_view_if_needed()
        try: el.locator('img').first.evaluate("i => i.complete && i.naturalWidth ? 1 : new Promise(r => { i.onload = r; i.onerror = r; setTimeout(r, 8000); })")
        except Exception: pass
    return pg.evaluate(READ)

EXPECT_MAIN = {('10k-20k', True): 6, ('10k-20k', False): 5, ('20k-30k', True): 4, ('20k-30k', False): 3}
def assess(r, loc, band, tag, fresh='recorded'):
    region = {'dublin': 'inside', 'wicklow': 'inside', 'cork': 'outside', 'unset': 'unknown'}[loc]
    match = region == 'inside' and fresh == 'recorded'
    p = '%s %s %s%s: ' % (tag, loc, band, '' if fresh == 'recorded' else ' (' + fresh + ')')
    ec_cards = [c for c in r['cards'] if 'Premium Composite' in c['name']]
    check('Installation scope not stated' not in ' '.join(c['text'] for c in ec_cards),
          p + 'no "Installation scope not stated" on East Coast cards')
    check(not r['overflow'], p + 'no horizontal overflow')
    for c in ec_cards:
        check(bool(c['img'] and c['img']['ok']), p + c['name'] + ' image loaded ' + str((c['img'] or {}).get('src', ''))[-28:])
    if region == 'outside':
        check(not ec_cards, p + 'East Coast hidden (confirmed county outside Dublin and Wicklow)')
    # Loghouse rendered rooms: a budget match only where delivery is free (Leinster), or in the open-ended €30k+ band.
    lh = [c for c in r['cards'] if 'External Rend' in c['name']]
    check(bool(lh), p + 'a Loghouse rendered room is shown')
    for c in lh:
        within = 'Within your' in c['text']
        expect = region == 'inside' or band == '30k-plus'
        check(within == expect, p + 'Loghouse ' + ('counted' if expect else 'not counted') + ' as a match')
        if region != 'inside': check('€1.70 per km' in c['text'], p + 'Loghouse delivery charge shown outside Leinster')
        if region != 'inside' and band == '30k-plus':
            check('Includes fitting · delivery extra' in c['price'] and 'Delivered total not confirmed' in c['text'],
                  p + 'Loghouse €30k+ price says fitting included, delivery extra, delivered total not confirmed')
        if '5.0 × 3.0 m' in c['name']:
            check(not c['img'] or not c['img'].get('src') or 'd9e39af47df588e1' not in c['img']['src'], p + 'withdrawn pitched-roof illustration not used')
            check('Image to follow' in c['text'] or 'IMAGE TO FOLLOW' in c['text'].upper(), p + 'Loghouse 5 × 3 m shows the image placeholder')
    if band == '30k-plus':
        for c in r['cards']:
            if any(m in c['name'] for m in ('Shomera Contemporary', 'Cabin 17', 'Studio 25')):
                check('Within your' not in c['text'] and ('excl. VAT' in c['price'] or 'VAT not stated' in c['price']),
                      p + c['name'][:24] + ' labelled as a published price, not a match')
    if band in EC:
        check(r['main'] == EXPECT_MAIN[(band, region != 'outside')], p + 'main cards %d' % r['main'])
        name, amount = EC[band]
        card = next((c for c in r['cards'] if c['name'] == name), None)
        if region == 'outside': return
        check(card is not None, p + 'East Coast card present')
        if not card: return
        if match:
            check(amount in card['price'] and 'Installed price' in card['price'], p + 'installed price ' + amount + ' shown')
            check('Within your' in card['text'], p + 'labelled within budget')
            check('Installation included in Dublin and Wicklow' in card['text'], p + 'scope: installation included in Dublin and Wicklow')
            # 19 Dec batch: Loghouse's rendered room also counts in Leinster (free delivery there).
            check(r['sub'].startswith('3 have current, verified'), p + 'verified count is 3 (' + r['sub'][:40] + ')')
        else:
            check(amount not in card['price'] and 'Dublin and Wicklow price only' in card['price'], p + 'no budget price claimed')
            check('Within your' not in card['text'], p + 'no verified-match label')
            check('The published installed price applies only in Dublin and Wicklow' in card['text'], p + 'regional wording kept')
            want = '2 have current, verified' if region == 'inside' else 'One has a current, verified'
            check(r['sub'].startswith(want), p + 'verified count (' + r['sub'][:40] + ')')
    else:
        below = [c for c in r['cards'] if c['below']]
        ec = next((c for c in below if c['name'] == EC55), None)
        check((ec is not None) == match, p + ('5 x 5 m listed below budget' if match else '5 x 5 m not listed'))
        if ec: check('€28,450' in ec['price'] and 'Below your' in ec['text'], p + '5 x 5 m at €28,450, below budget')
        sp = next((c for c in below if 'Garden Room 6.0 × 3.0 m' in c['name']), None)
        check(sp is not None and 'Guide price incl. VAT' in sp['price'] and 'not a verified price' in sp['text'], p + 'Sprout 6 x 3 m labelled as a guide price')
        check(not any('Shed/Office Combo' in c['name'] for c in below), p + 'no Shed/Office Combo below budget')

def main():
    httpd, url = serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for mobile in (False, True):
            tag = 'mobile' if mobile else 'desktop'
            for loc in GEO:
                for band in BUDGET:
                    state = {'loc': loc}
                    pg = page(browser, url, state, mobile)
                    assess(journey(pg, state, loc, band), loc, band, tag)
                    check(not pg._errs, '%s %s %s: no page errors %s' % (tag, loc, band, pg._errs[:1]))
                    pg.context.close()
            for fresh in ('undated', 'expired'):
                for band in BUDGET:
                    state = {'loc': 'dublin'}
                    pg = page(browser, url, state, mobile, fresh)
                    assess(journey(pg, state, 'dublin', band), 'dublin', band, tag, fresh)
                    check(not pg._errs, '%s dublin %s (%s): no page errors %s' % (tag, band, fresh, pg._errs[:1]))
                    pg.context.close()
            for band in ('10k-20k', '20k-30k', '30k-plus'):
                state = {'loc': 'dublin'}
                pg = page(browser, url, state, mobile)
                assess(journey(pg, state, 'dublin', band), 'dublin', band, tag + ' switch-before')
                pg.evaluate("document.getElementById('tryAnotherBtn2').click()")
                pg.locator('#eircodeInput').wait_for(state='visible', timeout=10000)
                assess(journey(pg, state, 'cork', band), 'cork', band, tag + ' switch-after')
                check(not pg._errs, '%s switch %s: no page errors %s' % (tag, band, pg._errs[:1]))
                pg.context.close()
        browser.close()
    httpd.shutdown()
    print('\n%d passed, %d failed' % (passes, len(failures)))
    for f in failures: print('  FAILED: ' + f)
    sys.exit(1 if failures else 0)

if __name__ == '__main__':
    main()
