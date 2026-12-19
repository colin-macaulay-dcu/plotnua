#!/usr/bin/env python3
"""Regression proof: East Coast Carpentry's Dublin and Wicklow installed prices
in the Modern Garden Rooms shortlist (19 Dec 2026, founder batch on PR #274).

Runs the real journey in Chromium against a local copy of your-plot.html: the
Eircode is typed and the actual Find button (#findPlotBtn) is clicked. The
geocoder is replaced by recorded responses from the PlotNua geocode Worker, so
no live service is called. Nothing else leaves the machine.

Checked, desktop and mobile:
  * Dublin (D01 F5P2) and Wicklow (A67 FW96): the 4 x 3 m (EUR 18,950) and
    5 x 3 m (EUR 22,950) cards show the installed price, count as verified
    budget matches, and say installation is included in Dublin and Wicklow.
    In EUR 30k+ the 5 x 5 m (EUR 28,450) is listed below budget.
  * Cork (T12 T997) and an unset locality: no budget match is claimed, the
    card says the published installed price applies only in Dublin and
    Wicklow, and "Installation scope not stated" never appears. The 5 x 5 m is
    not listed.
  * Dublin, then "Try another location", then Cork in the same page: the Cork
    result shows no stale Dublin price or count.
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
  cards: [...document.querySelectorAll('#pnSlGrid .pn-sl-card, #pnSlLowerGrid .pn-sl-card')].map(c => ({
    below: !!c.closest('#pnSlLowerGrid'), name: c.querySelector('h3').textContent.trim(),
    price: (c.querySelector('.is-price') || {}).textContent || '',
    text: c.textContent.replace(/\\s+/g, ' ') })),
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

def page(browser, url, state, mobile):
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
    return pg.evaluate(READ)

def assess(r, loc, band, tag):
    inside = loc in ('dublin', 'wicklow')
    p = '%s %s %s: ' % (tag, loc, band)
    check('Installation scope not stated' not in ' '.join(c['text'] for c in r['cards'] if 'Premium Composite' in c['name']),
          p + 'no "Installation scope not stated" on East Coast cards')
    check(not r['overflow'], p + 'no horizontal overflow')
    if band in EC:
        name, amount = EC[band]
        card = next((c for c in r['cards'] if c['name'] == name), None)
        check(card is not None, p + 'East Coast card present')
        if not card: return
        if inside:
            check(amount in card['price'] and 'Installed price' in card['price'], p + 'installed price ' + amount + ' shown')
            check('Within your' in card['text'], p + 'labelled within budget')
            check('Installation included in Dublin and Wicklow' in card['text'], p + 'scope: installation included in Dublin and Wicklow')
            check(r['sub'].startswith('2 have current, verified'), p + 'verified count is 2 (' + r['sub'][:40] + ')')
        else:
            check(amount not in card['price'] and 'Dublin and Wicklow price only' in card['price'], p + 'no budget price claimed')
            check('Within your' not in card['text'], p + 'not labelled within budget')
            check('The published installed price applies only in Dublin and Wicklow' in card['text'], p + 'out-of-area scope wording')
            check(r['sub'].startswith('One has a current, verified'), p + 'verified count is 1 (' + r['sub'][:40] + ')')
    else:
        below = [c for c in r['cards'] if c['below']]
        ec = next((c for c in below if c['name'] == EC55), None)
        check((ec is not None) == inside, p + ('5 x 5 m listed below budget' if inside else '5 x 5 m not listed'))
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
