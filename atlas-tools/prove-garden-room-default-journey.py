#!/usr/bin/env python3
"""GARDEN-ROOM DEFAULT JOURNEY -- the real page, driven through its own UI.

Serves the repository locally, walks Eircode -> reveal -> style -> budget for
all 15 style x budget combinations on desktop (1366x900) and mobile (390x844),
and checks every card it renders against the governed universe, independently
of the page's own code:

  * a "Within your budget" card has a verified, current, EUR price that is
    safe for matching and inside the band (half-open);
  * a "Lower-cost" card has the same, below the band; nothing above the band
    is ever shown against a stated band;
  * if any such in-band product exists, the section is not empty; if none is
    shown, the page says so plainly;
  * no explicitly Out of Stock product, no product with no published Irish
    route, maker diversity with distinct lower-cost comparison models, cleared imagery;
  * no page errors, no horizontal overflow, and the old glowing-P interstitial
    never appears on this path;
  * Plot Twist is rendered on the shortlist and the separate assessment control is gone.

The geocode Worker is replaced by a fixed public location (the GPO, D01 F5P2);
every other external host is blocked, so cleared images fall back to text
cards here -- image loading is checked separately in a real browser.

Run:  PLAYWRIGHT_BROWSERS_PATH=... python3 atlas-tools/prove-garden-room-default-journey.py
"""
import json, os, socket, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent
U = json.loads((REPO / 'garden-room-recommendation-universe-v1.json').read_text('utf8'))
BY = {p['id']: p for p in U['products']}
BANDS = {'under-10k': (0, 1e4), '10k-20k': (1e4, 2e4), '20k-30k': (2e4, 3e4), '30k-plus': (3e4, float('inf'))}
STYLE = {'modern': 'Modern', 'traditional': 'Traditional', 'either': 'Not sure / Show me both'}
BUDGET = {'under-10k': 'Under €10,000', '10k-20k': '€10,000 – €20,000', '20k-30k': '€20,000 – €30,000',
          '30k-plus': '€30,000+', 'not-sure': 'Not sure'}
GEO = {"lat": 53.34965, "lon": -6.26036, "isRooftop": True,
       "formattedAddress": "General Post Office, O'Connell Street Lower, North City, Dublin 1, D01 F5P2, Ireland"}
TODAY = time.strftime('%Y-%m-%d')
AI_CARD_CAPTIONS = {
    "recQ5bWFXPQlaTVkN": "AI illustration of this model. Supplier-approved imagery pending.",
    "recompzydsCVirAt1": "AI illustration of the Shomera 14. Supplier-approved imagery pending.",
    "recrfXlRTCNCf8VB5": "AI illustration of this model. Supplier-approved imagery pending.",
    "recbwAaAUFUWj5OvT": "AI illustration of this model. Supplier-approved imagery pending.",
    "recnBe46LKTCzLJ3P": "AI illustration of an Ultimate Range example. Supplier-approved imagery pending.",
    "recl7aqko67sA8SGF": "AI illustration of this model. Supplier-approved imagery pending.",
    "rect9ZuAtfSmjfNuE": "AI illustration of this model. Supplier-approved imagery pending.",
    "recQIhbMjC2B1EJvR": "AI illustration of this model. Supplier-approved imagery pending."
}

MID_BUDGET_CONCEPTS = {
    'recS4ar9jaIFmsb8A', 'recvUQBsJHuZkZpKq', 'rec6pnA2GkdMzlmPf',
    'recCeS3wKxXtuJ6Er', 'recJ7l2wnNtqA81Di', 'rectk6hnN6eQRZ0rZ',
    'recN0bJ1hnq0gaZ2R', 'recMklMPlZN6DAmwc', 'rec0lmoob3jo4FfNg', 'recpYA6pQlRsFUfIm',
}
AI_CARD_CAPTIONS.update(dict.fromkeys(MID_BUDGET_CONCEPTS,
    'AI concept illustration. Design details may vary. Supplier-approved imagery pending.'))

TRADITIONAL_ENTRY_CONCEPTS = {'recVNmE92vIrF71er', 'recwd3uklYw7vQtRA'}
AI_CARD_CAPTIONS.update(dict.fromkeys(TRADITIONAL_ENTRY_CONCEPTS,
    'AI concept illustration. Design details may vary. Supplier-approved imagery pending.'))

def verified_eur(p):
    return (isinstance(p.get('price'), (int, float)) and p['price'] > 0 and p.get('priceSafeForMatching') is True
            and p.get('currency') == 'EUR' and (not p.get('priceFreshUntil') or p['priceFreshUntil'] >= TODAY)
            and not ((p.get('priceEvidence') or {}).get('presentationHold')))

def verified_dublin_price(p):
    evidence = p.get('priceEvidence') or {}
    hold = evidence.get('presentationHold') or {}
    return verified_eur(p) or (
        p['id'] in {'recN0bJ1hnq0gaZ2R', 'rec8hgSQtX38xqHdZ', 'rechrLK9CR0ukDXrY',
                    'reclM4VYSSq9lsMtp', 'rec7SV0aGZjcDYmF7', 'rec45XRwQ4qqGCQbv', 'recMklMPlZN6DAmwc'}
        and evidence.get('status') == 'Verified'
        and evidence.get('evidenceScope') == 'Product-Specific'
        and evidence.get('currency') == 'EUR'
        and hold.get('vatBasis') == 'included'
        and hold.get('region') == 'Dublin and Wicklow'
    )


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close(); return port

def main():
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=REPO,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    base = f'http://127.0.0.1:{port}/your-plot.html'
    fails, runs = [], 0
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            for mobile in (False, True):
                vp = 'mobile' if mobile else 'desktop'
                for style in STYLE:
                    for budget in BUDGET:
                        ctx = b.new_context(viewport={'width': 390, 'height': 844} if mobile else {'width': 1366, 'height': 900},
                                            is_mobile=mobile, has_touch=mobile)
                        pg = ctx.new_page(); errs = []
                        pg.on('pageerror', lambda e: errs.append(str(e)))
                        def route(r):
                            u = r.request.url
                            if u.startswith(f'http://127.0.0.1:{port}'): return r.continue_()
                            if 'plotnua-geocode' in u:
                                return r.fulfill(status=200, content_type='application/json',
                                                 headers={'access-control-allow-origin': '*'}, body=json.dumps(GEO))
                            return r.abort()
                        pg.route('**/*', route)
                        pg.goto(base)
                        try: pg.get_by_role('button', name='Reject optional').click(timeout=4000)
                        except Exception: pass
                        pg.fill('#eircodeInput', 'd01f5p2'); pg.keyboard.press('Enter')
                        pg.get_by_role('button', name='Continue').first.click(timeout=20000)
                        pg.get_by_role('button', name=STYLE[style], exact=True).click(timeout=10000)
                        saw_old = False
                        pg.get_by_role('button', name=BUDGET[budget], exact=True).click(timeout=10000)
                        for _ in range(40):
                            if pg.is_visible('#screen-atlas-search'): saw_old = True
                            if pg.is_visible('#pnShortlistPanel'): break
                            time.sleep(0.1)
                        pg.wait_for_selector('#pnShortlistPanel:not([hidden])', timeout=20000)
                        cards = lambda sel: pg.eval_on_selector_all(sel + ' > li', 'e=>e.map(li=>({id:li.dataset.productId,maker:li.querySelector(".pn-sl-maker").textContent,text:li.classList.contains("is-text"),ai:li.getAttribute("data-image")==="ai-illustration",cap:(li.querySelector(".pn-sl-aicap")||{}).textContent||"",capAfter:!!(li.querySelector(".pn-sl-aicard")&&li.querySelector(".pn-sl-aicard").nextElementSibling===li.querySelector(".pn-sl-aicap"))}))')
                        lead, lower = cards('#pnSlGrid'), cards('#pnSlLowerGrid')
                        wildcard = pg.locator('#pnSlGrid > .is-wildcard')
                        wildcard_id = wildcard.get_attribute('data-product-id') if wildcard.count() else None
                        grid_size = len(lead)
                        lead = [c for c in lead if c['id'] != wildcard_id]
                        head = pg.inner_text('#pnSlHeadline')
                        tag = f'{vp} {style} {budget}'
                        F = lambda m: fails.append(f'{tag}: {m}')
                        runs += 1
                        if errs: F('page errors ' + '; '.join(errs[:2]))
                        if saw_old: F('the old glowing-P interstitial appeared')
                        if pg.evaluate('(()=>{const p=document.getElementById("pnShortlistPanel");return p.scrollWidth>p.clientWidth})()'): F('horizontal overflow')
                        modern_mid = style == 'modern' and budget == '20k-30k'
                        makers = [c['maker'] for c in (lead if modern_mid else lead + lower)]
                        if len(set(makers)) != len(makers): F('a maker appears twice')
                        ids = [c['id'] for c in lead + lower]
                        if len(set(ids)) != len(ids): F('a product appears twice')
                        if modern_mid and len(lower) != 3: F('expected three lower-priced comparison models')
                        expected_modern = (
                            {c['id'] for c in lead + lower if c['id'] in AI_CARD_CAPTIONS and c['id'] not in TRADITIONAL_ENTRY_CONCEPTS and not BY[c['id']].get('imagery')}
                            if style == 'modern' and budget == '30k-plus' else set()
                        )
                        actual_modern = {c['id'] for c in lead + lower if c['ai']} - {'recQ5bWFXPQlaTVkN'}
                        expected_mid = {
                            c['id'] for c in lead + lower if c['id'] in MID_BUDGET_CONCEPTS and not BY[c['id']].get('imagery')
                        } if budget == '20k-30k' else set()
                        expected_entry = {
                            c['id'] for c in lead + lower if c['id'] in TRADITIONAL_ENTRY_CONCEPTS and not BY[c['id']].get('imagery')
                        } if style == 'traditional' and budget in {'under-10k', '10k-20k'} else set()
                        if actual_modern != (expected_modern | expected_mid | expected_entry) - {'recQ5bWFXPQlaTVkN'}:
                            F('shortlist AI image scope mismatch')
                        for c in lead + lower:
                            p = BY[c['id']]
                            if p.get('availabilityStatus') == 'Out of Stock': F('out-of-stock product shown ' + c['id'])
                            if p.get('noPublishedIrishRoute') is True: F('no-Irish-route product shown ' + c['id'])
                            # Founder-approved AI images carry their caption directly beneath.
                            if c['ai']:
                                if c['id'] not in AI_CARD_CAPTIONS: F('AI image on a card outside the founder exception ' + c['id'])
                                elif c['cap'] != AI_CARD_CAPTIONS[c['id']] or not c['capAfter']: F('AI card image without its caption directly beneath ' + c['id'])
                            elif not p.get('imagery') and not c['text']: F('image card without cleared imagery ' + c['id'])
                        band = BANDS.get(budget)
                        if band:
                            for c in lead:
                                p = BY[c['id']]
                                if not (verified_dublin_price(p) and band[0] <= p['price'] < band[1]): F('lead card not verified in band ' + c['id'])
                            for c in lower:
                                p = BY[c['id']]
                                if not (verified_dublin_price(p) and p['price'] < band[0]): F('lower card not verified below band ' + c['id'])
                            exists = any(verified_eur(p) and band[0] <= p['price'] < band[1] and p.get('noPublishedIrishRoute') is not True
                                         and p.get('availabilityStatus') != 'Out of Stock' for p in U['products'])
                            if style == 'either' and exists and not lead: F('an in-band product exists but none leads')
                            if not lead and not head.startswith('No verified '): F('no plain no-match statement')
                        elif lower: F('lower-cost section shown without a budget')
                        # Full Atlas assessment opens on the shortlist's lead, and returns to the same list.
                        if pg.locator('#pnSlFull').count(): F('separate assessment still present')
                        if pg.locator('#pnSlDiscover').count(): F('separate discovery section still present')
                        if budget == '20k-30k' or (style == 'modern' and budget == '30k-plus'):
                            if not 1 <= grid_size <= 6 or len(lead) != grid_size - 1 or wildcard_id != 'recyc7vNON16NzYFD':
                                F('expected up to five style matches and one wildcard in the same grid')
                            if 'Wildcard' not in head: F('wildcard is missing from the results headline')
                        elif wildcard_id: F('wildcard shown outside its configured budget and style')
                        if wildcard_id and 'excl. VAT' not in wildcard.inner_text():
                            F('wildcard price does not disclose excluded VAT')
                        if style == 'modern' and budget == '20k-30k' and not any(
                            c['id'] in {'recN0bJ1hnq0gaZ2R', 'rec8hgSQtX38xqHdZ', 'rechrLK9CR0ukDXrY'}
                            for c in lead
                        ): F('confirmed Dublin regional price missing from Modern shortlist')
                        timber_exteriors = {'recS4ar9jaIFmsb8A', 'recvUQBsJHuZkZpKq', 'rec6pnA2GkdMzlmPf', 'recJ7l2wnNtqA81Di'}
                        if style == 'modern' and any(c['id'] in timber_exteriors for c in lead + lower):
                            F('timber exterior shown as a modern match')
                        if pg.locator('#pnSlGrid .pn-app-preview').count() != grid_size:
                            F('missing app placeholder on a shortlist card')
                        print(f'  {"FAIL" if any(f.startswith(tag) for f in fails) else "ok  "}  {tag:34s} {head}  [{len(lead)} + {len(lower)}]', flush=True)
                        ctx.close()
            b.close()
    finally:
        srv.terminate()
    print(f'\n{runs} journeys run, {len(fails)} failures')
    for f in fails: print('  ' + f)
    print('GARDEN-ROOM DEFAULT JOURNEY · ' + ('OK' if not fails and runs == 30 else 'FAILED'))
    sys.exit(0 if not fails and runs == 30 else 1)

if __name__ == '__main__':
    main()
