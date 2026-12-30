#!/usr/bin/env python3
"""Exercise the actual published Gallery through Chromium (requires Playwright).
Run: python3 atlas-tools/prove-garden-retreat-gallery-unlimited.py
Images are stubbed so this checks rendering/filtering, not image availability.
"""
import base64
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
from garden_wellness import render_garden_retreat

ROOT = Path(__file__).resolve().parents[1]
KEYS = ("saunas", "hot-tubs", "cold-plunges")
URL = "http://gallery.test/discovery-garden-retreat.html"
PIXEL = base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")
raw = (ROOT / "discovery-garden-retreat.html").read_text()
script = (ROOT / "assets/discovery-gallery/gr-gallery.js").read_text()


def payload(html, key, fallback=None):
    match = re.search(r'<script[^>]+id="' + key + r'">(.*?)</script>', html, re.S)
    return json.loads(match[1]) if match else fallback


def expected(html, key):
    tab = payload(html, "mx-data")["tabs"][KEYS.index(key)]
    names = {maker["m"] for maker in tab["makers"]}
    names.update(p["maker"] for p in payload(html, "retreat-editorial-" + key, []))
    if key == "saunas":
        names.discard("Arctic Wellness")
    return names


def fixture(html):
    data = payload(html, "mx-data")
    for idx, tab in enumerate(data["tabs"]):
        for n in range(15):
            maker = f"Fixture {idx} maker {n:02}"
            tab["makers"].append({"m": maker, "p": [
                [f"fixture-{idx}-{n}", f"Fixture {n:02}", "test", "", f"€{1000+n}",
                 {"img": [{"src": "/fixture.gif", "alt": maker, "kind": "Photograph", "credit": "Fixture"}]}],
                [f"fixture-other-{idx}-{n}", "Second model", "test", "", "€8000"]
            ]})
    return re.sub(r'(<script[^>]+id="mx-data">).*?(</script>)',
                  lambda m: m[1]+json.dumps(data, ensure_ascii=False)+m[2], html, count=1, flags=re.S)


def run(browser, html, label, viewport):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def serve(route):
        path = route.request.url.split("?")[0]
        if path == URL:
            route.fulfill(content_type="text/html; charset=utf-8", body=html)
        elif path.endswith("/gr-gallery.js"):
            route.fulfill(content_type="text/javascript; charset=utf-8", body=script)
        elif route.request.resource_type == "image":
            route.fulfill(content_type="image/gif", body=PIXEL)
        else:
            route.fulfill(status=200, body="")
    page.route("**/*", serve)
    grid = page.locator("#retreat-gallery .dg-grid")
    cards = grid.locator(".dg-tile")
    names = cards.locator(".dg-meta")
    maker = page.locator("#retreat-gallery [name=maker]")
    price = page.locator("#retreat-gallery [name=price]")
    sort = page.locator("#retreat-gallery [name=sort]")
    count = page.locator("#retreat-gallery [data-results]")
    page.goto(URL + "#/outdoors")
    for key in KEYS:
        page.locator("#retreat-gallery [data-category=" + key + "]").click()
        want = expected(html, key)
        page.wait_for_function("(n) => document.querySelectorAll('#retreat-gallery .dg-tile').length === n", arg=len(want))
        assert grid.is_visible(), key
        actual = names.all_text_contents()
        assert len(actual) == len(set(actual)) and set(actual) == want, (key, actual, want)
        assert count.inner_text() == f"Showing {len(want)} makers", (key, count.inner_text())
        assert not page.locator("#retreat-gallery [data-more]").count()
        assert page.locator("#wl-arctic").is_visible() == (key == "saunas")
        assert all(v == "lazy" for v in grid.locator("img").evaluate_all("(imgs) => imgs.map(i => i.loading)"))
        selected = sorted(want)[-1]
        maker.select_option(selected)
        page.wait_for_function("(m) => {const e=document.querySelectorAll('#retreat-gallery .dg-meta');return e.length===1 && e[0].textContent===m}", arg=selected)
        assert page.locator("#retreat-gallery [data-results]").inner_text() == "Showing 1 maker"
        assert not page.locator("#wl-arctic").is_visible()
        page.locator("#retreat-gallery [data-clear]").click()
        page.wait_for_function("(n) => document.querySelectorAll('#retreat-gallery .dg-tile').length === n", arg=len(want))
        sort.select_option("low")
        page.wait_for_function("() => location.hash.includes('sort=low')")
        figures = cards.locator(".dg-fig").all_text_contents()
        values = [float(re.search(r"€\s*([\d,.]+)", f)[1].replace(",", "")) if re.search(r"€\s*([\d,.]+)", f) else float("inf") for f in figures]
        assert values == sorted(values), (key, values)
        if label == "fixture":
            price.select_option("under2")
            page.wait_for_function("() => location.hash.includes('price=under2') && document.querySelectorAll('#retreat-gallery .dg-meta').length >= 15")
            displayed = names.all_text_contents()
            assert len([n for n in displayed if n.startswith("Fixture")]) == 15
            assert len(displayed) == len(set(displayed))
            page.locator("#retreat-gallery [data-clear]").click()
        print(f"PASS {label}/{viewport['width']} {key}: {len(want)} unique makers, all displayed; filter/clear/sort, lazy images, featured card preserved")
    assert not errors, errors
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox"])
    for page_html, label in [(raw, "actual"), (fixture(raw), "fixture")]:
        rendered = render_garden_retreat(page_html)
        assert "gr-gallery.js?v=11" in rendered
        for width, height in [(1280, 900), (390, 844)]:
            run(browser, rendered, label, {"width": width, "height": height})
    browser.close()
print("GARDEN RETREAT UNLIMITED GALLERY PROOF OK")
