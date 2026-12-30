#!/usr/bin/env python3
"""Private recovery candidate browser proof; run with installed Chromium/Playwright."""
from pathlib import Path
import mimetypes,os,re,sys,tempfile
from urllib.parse import urlparse,unquote
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'atlas-tools'))
from plotnua_site_build import render_published_file,add_discovery_blocks,add_discovery_image_info
BASE='http://bins.test/'
LANDING='discovery-hidden-bins.html'
CHECK='disc029-hidden-bins-check.html'
ROUTES=['freestanding-bin-stores','built-in-bin-screens','underground-bin-lifts','before-you-build']
TITLE=['Freestanding Bin Stores','Built-In Bin Screens','Underground Bin Lifts','Before You Build']
FILES=[LANDING,CHECK]+['discovery-hidden-bins-'+r+'.html' for r in ROUTES]
rendered={}
with tempfile.TemporaryDirectory() as t:
    for fn in FILES:
        p=Path(t)/fn;p.write_bytes((ROOT/fn).read_bytes())
        render_published_file(fn,str(p))
        if fn.startswith('discovery-'):
            add_discovery_blocks(str(p));add_discovery_image_info(str(p))
        rendered[fn]=p.read_bytes()


def local_route(route):
    path=unquote(urlparse(route.request.url).path).lstrip('/')
    path=path or LANDING
    if path in rendered:
        route.fulfill(content_type='text/html; charset=utf-8',body=rendered[path]);return
    f=(ROOT/path).resolve()
    if f.is_relative_to(ROOT) and f.is_file():
        route.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream',body=f.read_bytes());return
    # Fonts, analytics and global unrelated navigation are not needed for this proof.
    route.fulfill(status=404,body='not included in local fixture')


def flow(browser,viewport,case):
    page=browser.new_page(viewport=viewport)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',local_route)
    page.goto(BASE+LANDING,wait_until='domcontentloaded')
    assert page.locator('h1').inner_text()=='Underground Bin Storage'
    assert page.locator('.hb-redesign .hb-tile').count()==4
    for img in page.locator('#hbHeroCompare img').all():
        img.scroll_into_view_if_needed()
        assert img.evaluate('(i)=>i.complete && i.naturalWidth>0'),img.get_attribute('src')
    slider=page.locator('#hbHeroCompare input[type=range]')
    if page.locator('#hbHeroCompare [data-to="0"]').is_visible():
        page.locator('#hbHeroCompare [data-to="0"]').click()
        page.wait_for_function('()=>document.querySelector("#hbHeroCompare input").value==="0"')
        page.locator('#hbHeroCompare [data-to="100"]').click()
        page.wait_for_function('()=>document.querySelector("#hbHeroCompare input").value==="100"')
    else:
        slider.focus();slider.press('Home')
        page.wait_for_function('()=>document.querySelector("#hbHeroCompare input").value==="0"')
        slider.press('End')
        page.wait_for_function('()=>document.querySelector("#hbHeroCompare input").value==="100"')
    slider.focus();slider.press('ArrowLeft')
    page.wait_for_function('()=>Number(document.querySelector("#hbHeroCompare input").value)<100')
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+2'), 'horizontal overflow'
    for route,title in zip(ROUTES,TITLE):
        tile=page.locator('.hb-tile').filter(has_text=title)
        tile.click();page.wait_for_url(BASE+'discovery-hidden-bins-'+route+'.html')
        assert page.locator('h1').inner_text()==title
        assert page.locator('main').count()==1
        if route!='before-you-build':
            cards=page.locator('.project-card')
            assert cards.count()==2
            for card in cards.all():
                img=card.locator('img');img.scroll_into_view_if_needed()
                img.wait_for(state='visible')
                page.wait_for_function('(img)=>img.complete && img.naturalWidth>0',arg=img.element_handle())
                assert 'not a supplier photograph or exact product' in card.locator('figcaption').inner_text().lower()
                assert card.locator('a.hb-source-jump').get_attribute('href')=='#supplier-information'
            links=page.locator('#supplier-information a.picture-source')
            assert links.count()==2 and all(a.get_attribute('href').startswith('https://') for a in links.all())
        else:
            assert page.locator('.guide-content details').count()==5
            assert 'No Irish domestic supplier or installed price has been verified' in page.locator('.guide-content').inner_text() or 'No Irish domestic supplier or installed price has been verified' in page.content()
            page.locator('.hb-legacy>summary').click()
            assert page.locator('.hb-legacy').get_attribute('open') is not None
            assert page.locator('#the-evidence').count()==1
            assert page.locator('.property-check').get_attribute('href')==CHECK
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+2'), f'{route}: horizontal overflow'
        page.locator('.hb-child .back').click();page.wait_for_url(BASE+LANDING)
    print(f"PASS {viewport['width']}px: registered hero loads, slider buttons/keyboard, four child URLs, all six real-image files, labels, two-way returns, legacy detail drawer, no overflow")
    # Start clean check via home entry; no real user data, no profile save.
    page.locator('.hb-property-check').click();page.wait_for_url(BASE+CHECK)
    page.locator('#hbStart').click()
    choices=(['I own it','Yes, ours alone','Room for three bins and then some','Yes, easily','Paving, concrete or tarmac'] if case=='owned'
        else ['I rent it','Shared or managed','Just about room for three bins','Yes, but it is awkward','I know pipes or cables run under it'])
    for i,choice in enumerate(choices):
        page.wait_for_function('(s)=>document.getElementById("hbProg").textContent===s',arg=f'Question {i+1} of 5')
        page.locator('#hbOpts button').filter(has_text=choice).first.click()
    assert page.locator('#hbReveal').is_visible()
    result=page.locator('#hbInterventions .hb-res-item').filter(has=page.locator('.hb-res-lab',has_text='Disappear')).inner_text()
    market=page.locator('#hbContext').inner_text()
    assert 'not verified an Irish supplier' in market and 'not verified an Irish installed price' in market
    if case=='owned':
        assert 'Your ground does not appear to rule it out' in result and 'no verified irish route' in result.lower(),result
    else:
        assert 'not on this ground' in result.lower() and 'Not this home’s ground to excavate' in result,result
        assert 'site check before anything else' in result,result
    assert page.locator('#hbSave').is_visible(), 'optional save missing'
    assert 'save to my plot' in page.locator('#hbSave').text_content().lower(), page.locator('#hbSave').text_content()
    page.locator('.hb-drawer summary').click()
    page.locator('#hbEv a').click();page.wait_for_url(BASE+'discovery-hidden-bins-before-you-build.html#the-evidence')
    assert page.locator('.hb-legacy').get_attribute('open') is not None
    assert page.locator('#the-evidence').is_visible()
    page.locator('.hb-child .back').click();page.wait_for_url(BASE+LANDING)
    page.locator('.hb-property-check').click();page.wait_for_url(BASE+CHECK)
    page.locator('.hb-back').click();page.wait_for_url(BASE+LANDING)
    assert not errors,errors
    print(f"PASS {viewport['width']}px {case}: 5-question outcome, Irish evidence caveats, optional local save, evidence deep-link, checker-to-guide/home return; no save made")
    page.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    for viewport in [{'width':1280,'height':900},{'width':390,'height':844}]:
        for case in ('owned','shared'):
            flow(browser,viewport,case)
    browser.close()
print('HIDDEN BINS BROWSER PROOF OK')
