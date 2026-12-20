#!/usr/bin/env python3
"""Regression proof: image batch 1 (PN-FDR-2026-12-20-MODERN-IMAGE-BATCH-1).

Runs the real Modern Garden Rooms journey in Chromium against a local copy of
your-plot.html, reusing the recorded-geocoder harness from
prove-east-coast-regional-match.py (no live service is called).

Checked, desktop and mobile, Dublin (D01 F5P2) and Cork (T12 T997):
  * EUR 10k-20k: the Loghouse ECO 3.0 x 3.0 m External Rendering card (Atlas
    recGGEJJyaWnXwpfY) shows assets/img/d9556d177f20e1d7.webp, loaded at
    1200 x 800, with the visible "AI illustration" chip and the exact caption.
    It is no longer a text-only (brand-mark) card.
  * EUR 30k+: the Sprout Pod 6.0 x 3.0 m guide card (sprout-pod-6x3-anthracite)
    shows assets/img/8115c15e8df0b17f.webp with the same chip and caption, and
    no "Image to follow".
  * The compact Sprout Pod original (exec-26eae1cc) is not published: the
    Sprout Pod 3.0 x 3.0 m card still shows "Image to follow", and the
    3.0 x 2.0 m card keeps its earlier image.

Usage: python3 atlas-tools/prove-image-batch1-cards.py [--shots DIR]
"""
import importlib.util, os, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ecm', os.path.join(HERE, 'prove-east-coast-regional-match.py'))
ecm = importlib.util.module_from_spec(spec); spec.loader.exec_module(ecm)
ecm.BUDGET['under-10k'] = 'Under €10,000'

CAPTION = 'AI concept illustration. Design details may vary. Supplier-approved imagery pending.'
TARGETS = {
    '10k-20k': ('ECO Garden Room 3.0m × 3.0m', 'd9556d177f20e1d7.webp', 'recGGEJJyaWnXwpfY'),
    '30k-plus': ('Garden Room 6.0 × 3.0 m, standard anthracite panel', '8115c15e8df0b17f.webp', 'sprout-pod-6x3-anthracite'),
}
READ = '''(want) => {
  const cards = [...document.querySelectorAll('#pnSlGrid .pn-sl-card, #pnSlLowerGrid .pn-sl-card')];
  return cards.map(c => {
    const fig = c.querySelector('figure.pn-sl-media'), img = fig && fig.querySelector('img');
    const chip = fig && fig.querySelector('.pn-sl-ai-chip');
    const cs = chip && getComputedStyle(chip), r = chip && chip.getBoundingClientRect();
    return { id: c.getAttribute('data-product-id'), name: (c.querySelector('h3') || {}).textContent || '',
      text: c.textContent.replace(/\\s+/g, ' '), isText: c.classList.contains('is-text'),
      img: img ? { src: img.currentSrc || img.src, w: img.naturalWidth, h: img.naturalHeight, ok: img.complete && img.naturalWidth > 0 } : null,
      chip: chip ? { t: chip.textContent, shown: cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0 && r.width > 0 && r.height > 0 } : null,
      cap: (c.querySelector('.pn-sl-aicap') || {}).textContent || '' };
  });
}'''

failures, passes = [], 0
def check(ok, label):
    global passes
    if ok: passes += 1
    else: failures.append(label)
    print(('PASS ' if ok else 'FAIL ') + label)

def settle(pg):
    for el in pg.locator('.pn-sl-card img').all():
        try:
            el.scroll_into_view_if_needed(timeout=3000)
            el.evaluate("i => i.complete && i.naturalWidth ? 1 : new Promise(r => { i.onload = r; i.onerror = r; setTimeout(r, 8000); })")
        except Exception: pass
    time.sleep(0.3)

def main():
    shots = sys.argv[sys.argv.index('--shots') + 1] if '--shots' in sys.argv else None
    if shots: os.makedirs(shots, exist_ok=True)
    httpd, url = ecm.serve()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for mobile in (False, True):
            tag = 'mobile' if mobile else 'desktop'
            for loc in ('dublin', 'cork'):
                for band in ('under-10k', '10k-20k', '30k-plus'):
                    state = {'loc': loc}
                    pg = ecm.page(browser, url, state, mobile)
                    ecm.journey(pg, state, loc, band); settle(pg)
                    cards = pg.evaluate(READ, None)
                    p = '%s %s %s: ' % (tag, loc, band)
                    check(not pg.evaluate('document.documentElement.scrollWidth > innerWidth + 1'), p + 'no horizontal overflow')
                    if band in TARGETS:
                        name, asset, key = TARGETS[band]
                        c = next((c for c in cards if c['id'] == key), None)
                        check(c is not None, p + key + ' card present')
                        if c:
                            check(name in c['name'], p + 'card title is ' + c['name'])
                            check(bool(c['img'] and c['img']['ok'] and c['img']['src'].endswith('/assets/img/' + asset)
                                       and c['img']['w'] == 1200 and c['img']['h'] == 800), p + 'image ' + asset + ' loaded 1200x800')
                            check(bool(c['chip'] and c['chip']['t'] == 'AI illustration' and c['chip']['shown']), p + 'visible "AI illustration" label')
                            check(c['cap'].strip() == CAPTION, p + 'exact caption')
                            check(not c['isText'] and 'Image to follow' not in c['text'], p + 'no placeholder or text-only fallback')
                            if shots:
                                el = pg.locator('.pn-sl-card[data-product-id="%s"]' % key).first
                                el.scroll_into_view_if_needed(); time.sleep(0.4)
                                el.screenshot(path=os.path.join(shots, '%s-%s-%s.png' % (tag, loc, key)))
                    for c in cards:
                        if c['id'] == 'sprout-pod-3x3-anthracite':
                            check('Image to follow' in c['text'] and not c['img'], p + 'Sprout 3 x 3 m still pending (compact image not published)')
                        if c['id'] == 'recJSRoTiZ7nXLGOq':
                            check(bool(c['img'] and 'b79b941c6b0d2b6a' in c['img']['src']), p + 'Sprout 3 x 2 m image unchanged')
                        if c['img'] and ('d9556d177f20e1d7' in c['img']['src'] or '8115c15e8df0b17f' in c['img']['src']):
                            check(c['id'] in ('recGGEJJyaWnXwpfY', 'sprout-pod-6x3-anthracite'), p + 'batch 1 image only on its own card (' + str(c['id']) + ')')
                    check(not pg._errs, p + 'no page errors %s' % pg._errs[:1])
                    pg.context.close()
        browser.close()
    httpd.shutdown()
    print('\n%d passed, %d failed' % (passes, len(failures)))
    for f in failures: print('  FAILED: ' + f)
    sys.exit(1 if failures else 0)

if __name__ == '__main__':
    main()
