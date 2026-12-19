#!/usr/bin/env python3
"""Prove search eligibility and the narrow publishing boundary without network or artist changes."""
import copy
import html
import json
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

import plotart_seo as SEO
import plotart_gallery_pages as P
import plotart_shell as S
import plotart_search_content as C

ROOT = Path(__file__).resolve().parent.parent
launch = SEO.switches()
packages = SEO.public_packages(ROOT)
checks = []


def check(label, condition):
    checks.append(bool(condition))
    print(("PASS " if condition else "FAIL ") + label)


class Head(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.robots, self.canonicals = [], []
        self.feed(text.split("</head>")[0])

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and a.get("name", "").lower() in ("robots", "googlebot"):
            self.robots.append(a.get("content"))
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href"))


for path in SEO.sitemap_paths(packages, launch) + ["mobile-gallery/index.html"]:
    doc = (ROOT / "plotart" / path).read_text()
    h = Head(doc)
    check("public index/canonical: " + path,
          h.robots == ["index, follow"] and h.canonicals == [SEO.canonical(path)])
for path in ("invitation.html", "founding-25.html", "living-gallery.html", "mobile-gallery/gallery.html"):
    h = Head((ROOT / "plotart" / path).read_text())
    check("private or future page stays excluded: " + path,
          h.robots == ["noindex, follow"] and not h.canonicals)

xml = (ROOT / "sitemap.xml").read_text()
ET.fromstring(xml)
check("sitemap generation is idempotent", SEO.update_sitemap(xml, packages, launch) == xml)
check("sitemap is an exact set with no duplicate URLs",
      len(re.findall(r"<loc>", xml)) == len(set(re.findall(r"<loc>(.*?)</loc>", xml))))
check("public A-Z names have real gallery links",
      all('href="../artists/%s/"' % p["artist"]["slug"] in P.artist_index(packages) for p in packages))

# Kevin Sharkey SEO package (3 Dec 2026): the identity wording and abstract classification come only from the approved
# public gallery export. The generated abstract guide and profile must link both ways, so a future Studio republication
# cannot silently discard the search work.
kevin = next((p for p in packages if p["artist"]["slug"] == "kevin-sharkey"), None)
check("Kevin Sharkey has the approved specific search title and description",
      kevin is not None and P.artist_meta(kevin) == (
          "Kevin Sharkey Art | Original Paintings for Sale | PlotArt",
          "Explore original abstract and figurative paintings by Irish artist Kevin Sharkey, including Black Magic, Twilight and Happy Couple. View works and enquire."))
check("Kevin Sharkey's abstract works are included without misclassifying his figurative work",
      kevin is not None and {w["slug"]: C.is_abstract(w, kevin) for w in kevin["works"] if w["availability"] == "available"}
      == {"black-magic": True, "twilight": True, "happy-couple": False, "dna": True, "creation": True,
          "turquoise-dream": True})
check("Kevin Sharkey profile and abstract guide link to each other",
      kevin is not None
      and 'href="../../abstract-contemporary-art-ireland.html"' in (ROOT / "plotart/artists/kevin-sharkey/index.html").read_text()
      and 'href="artists/kevin-sharkey/"' in (ROOT / "plotart/abstract-contemporary-art-ireland.html").read_text())
kevin_page = (ROOT / "plotart/artists/kevin-sharkey/index.html").read_text()
check("Kevin Sharkey contextual copy uses the full name and the biography precedes the works",
      "See Kevin Sharkey’s work" in kevin_page
      and 0 <= kevin_page.find('class="pa-ag-bio"') < kevin_page.find('class="pa-ag-works"')
      and "See Kevin’s work" not in kevin_page
      and 'id="agAboutH"' not in kevin_page)

# A self-contained synthetic fixture: the release gate must also work after the
# last real artist withdraws. Never depend on an artist remaining published.
future = {
    "artist": {"slug": "future-test", "display_name": "Future Test", "bio": "Test biography", "practice": "Painting"},
    "publication": {"state": "approved"},
    "works": [{"id": "test-work", "slug": "test-work", "title": "Test Work", "medium": "Acrylic", "h_cm": 20, "w_cm": 20,
               "availability": "available", "price_eur": 100, "ai_involvement": "none",
               "images": [{"role": "main", "alt": "Test work", "derivatives": [
                   {"file": "test-work-600.webp", "long_edge": 600, "pixels": [600, 600]}]}]}]
}
check("an empty gallery directory publishes no artist names", P.artist_index([]) == "")
pages = P.gallery_pages(future, S.artist_page)
check("a future approved artist inherits indexability and their own canonical",
      all(Head(doc).canonicals == [SEO.canonical(path)] and Head(doc).robots == ["index, follow"]
          for path, doc in pages))
# Metadata must match the public export, including after edits and withdrawals.
def graph(doc):
    return json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', doc, re.S).group(1))["@graph"]

for pkg in packages:
    for path in SEO.sitemap_paths([pkg], launch):
        if path.startswith("artists/"):
            doc = (ROOT / "plotart" / path).read_text()
            block = SEO.artist_metadata(path, pkg)
            check("published image/entity metadata matches approved records: " + path,
                  doc.count(SEO.META_BEGIN) == 1 and block in doc and SEO.enrich_artist(path, doc, pkg) == doc)
            for node in graph(doc):
                if node["@type"] == "ImageObject":
                    check("metadata image exists: " + path,
                          (ROOT / "plotart" / node["contentUrl"].removeprefix(SEO.ORIGIN)).is_file())
future_work_path = "artists/future-test/test-work.html"
future_graph = graph(dict(pages)[future_work_path])
is_art = lambda n: "VisualArtwork" in (n["@type"] if isinstance(n["@type"], list) else [n["@type"]])
art = next(n for n in future_graph if is_art(n))
check("artwork entity identifies its actual creator and medium",
      art["creator"]["@id"] == SEO.canonical("artists/future-test/index.html") + "#artist" and art["artMedium"] == "Acrylic")
check("metadata adds no invented reviews or reuse licence",
      not any(k in json.dumps(future_graph) for k in ('aggregateRating', 'reviewCount', 'review', 'license', 'acquireLicensePage')))
# SEO and analytics package (founder approval 26 Nov 2026, section 2.5): the artwork is also a Product, and its one Offer
# states exactly the published asking price and availability, sold by the artist; no price on request, no Offer.
check("an available, priced work is a Product whose Offer is exactly its published price and availability, sold by the artist",
      art["@type"] == ["VisualArtwork", "Product"] and art["offers"] == {
          "@type": "Offer", "price": "100", "priceCurrency": "EUR", "availability": "https://schema.org/InStock",
          "itemCondition": "https://schema.org/NewCondition", "seller": {"@id": SEO.canonical("artists/future-test/index.html") + "#artist"},
          "url": SEO.canonical(future_work_path)})
def offer_of(**work):
    fx = copy.deepcopy(future)
    fx["works"][0].update(work)
    return next(n for n in graph(SEO.artist_metadata(future_work_path, fx)) if is_art(n)).get("offers")
check("price on request, not for sale or no published price: no Offer",
      offer_of(price_on_request=True) is None and offer_of(availability="not_for_sale") is None and offer_of(availability="sold", price_eur=None) is None)
# Page fixes (27 Nov 2026, fix 3): Google requires an Offer, review or rating on every Product, so a work without an Offer
# is a VisualArtwork only; and every published artwork page is a Product exactly when it carries its one Offer.
def types_of(**work):
    fx = copy.deepcopy(future)
    fx["works"][0].update(work)
    return next(n for n in graph(SEO.artist_metadata(future_work_path, fx)) if is_art(n))["@type"]
check("a work without an Offer (price on request, not for sale, sold without a price) is a VisualArtwork, never a Product",
      types_of(price_on_request=True) == "VisualArtwork" and types_of(availability="not_for_sale") == "VisualArtwork"
      and types_of(availability="sold", price_eur=None) == "VisualArtwork")
_product_ok = []
for pkg in packages:
    for path in SEO.sitemap_paths([pkg], launch):
        if path.startswith("artists/") and not path.endswith("/index.html"):
            node = next(n for n in graph((ROOT / "plotart" / path).read_text()) if is_art(n))
            _product_ok.append(("Product" in (node["@type"] if isinstance(node["@type"], list) else [node["@type"]])) == bool(node.get("offers")))
check("every published artwork page is a Product exactly when it has an Offer (%d pages)" % len(_product_ok), _product_ok and all(_product_ok))
# fix 4: the Person's sameAs is the artist's website (when well formed) and Instagram, exactly as the page links them
_person = lambda a: next(n for n in graph(SEO.artist_metadata("artists/future-test/index.html", dict(future, artist=dict(future["artist"], **a)))) if n["@type"] == "Person")
check("Person.sameAs lists the website and Instagram; a malformed website (missing dot after www) or handle is left out",
      _person({"website": "https://www.example.ie", "instagram": "future_test"}).get("sameAs") == ["https://www.example.ie", "https://www.instagram.com/future_test/"]
      and _person({"website": "https://wwwexample.ie", "instagram": "future_test"}).get("sameAs") == ["https://www.instagram.com/future_test/"]
      and "sameAs" not in _person({"instagram": "bad handle/"}))
check("every published artist with an Instagram handle has it in their Person.sameAs",
      all(("https://www.instagram.com/%s/" % pkg["artist"]["instagram"]) in next(n for n in graph((ROOT / "plotart" / ("artists/%s/index.html" % pkg["artist"]["slug"])).read_text()) if n["@type"] == "Person").get("sameAs", [])
          for pkg in packages if pkg["artist"].get("instagram")))
# fixes 1 and 2: every artwork page's search title is at most 60 characters and its description at most 160, each unique
_aw = [(ROOT / "plotart" / p).read_text() for pkg in packages for p in SEO.sitemap_paths([pkg], launch) if p.startswith("artists/") and not p.endswith("/index.html")]
_titles = [re.search(r"<title>(.*?)</title>", d, re.S).group(1) for d in _aw]
_descs = [re.search(r'<meta name="description" content="([^"]*)"', d).group(1) for d in _aw]
check("artwork search titles are at most 60 characters and descriptions at most 160, none repeated (%d pages)" % len(_aw),
      _aw and all(len(html.unescape(t)) <= 60 for t in _titles) and all(len(html.unescape(x)) <= 160 for x in _descs)
      and len(set(_titles)) == len(_titles) and len(set(_descs)) == len(_descs) and not any("buy online" in x.lower() for x in _descs))
check("reserved and sold works say so in their Offer",
      offer_of(availability="reserved")["availability"] == "https://schema.org/LimitedAvailability"
      and offer_of(availability="sold")["availability"] == "https://schema.org/SoldOut")
for pkg in packages:
    for w in pkg["works"]:
        path = "artists/%s/%s.html" % (pkg["artist"]["slug"], w["slug"])
        if path in SEO.sitemap_paths([pkg], launch):
            node = next(n for n in graph((ROOT / "plotart" / path).read_text()) if is_art(n))
            want = None if (w.get("price_on_request") or not w.get("price_eur") or w["availability"] not in ("available", "reserved", "sold")) else "%g" % w["price_eur"]
            check("published offer matches the approved export: " + path, (node.get("offers") or {}).get("price") == want)
check("head enrichment leaves visible page and enquiry form byte-identical",
      all(doc.split("</head>", 1)[1] == SEO.enrich_artist(path, doc, future).split("</head>", 1)[1] for path, doc in pages))
unsafe = copy.deepcopy(future)
unsafe["works"][0]["description"] = '</script><script>alert("test")</script>&'
unsafe_doc = SEO.enrich_artist(future_work_path, dict(pages)[future_work_path], unsafe)
check("artist text cannot break out of JSON script",
      '<script>alert(' not in unsafe_doc and next(n for n in graph(unsafe_doc) if is_art(n))["description"] == unsafe["works"][0]["description"])
check("drafts emit no public entity metadata", SEO.artist_metadata(future_work_path, dict(future, publication={"state": "draft"})) == "")
check("closed artist indexing emits no public entity metadata",
      SEO.artist_metadata(future_work_path, future, dict(launch, artist_pages_indexable=False)) == "")
withdrawn = copy.deepcopy(future)
withdrawn["works"][0]["availability"] = "archived"
empty_graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', SEO.artist_metadata("artists/future-test/index.html", withdrawn), re.S).group(1))["@graph"]
check("withdrawn work disappears from gallery entity list",
      next(n for n in empty_graph if n["@type"] == "CollectionPage")["mainEntity"]["itemListElement"] == [])

closed = dict(launch, artist_pages_indexable=False)
check("switch off is fail-closed for artist pages",
      SEO.head("artists/future-test/index.html", "Test", "Test", closed) == '<meta name="robots" content="noindex, follow">')
check("a draft export cannot enter the sitemap", not any(p.startswith("artists/future-test/") for p in SEO.sitemap_paths(packages, launch)))
draft = copy.deepcopy(future)
draft["publication"]["state"] = "draft"
try:
    SEO.sitemap_paths([draft], launch)
    check("unapproved input is refused", False)
except ValueError:
    check("unapproved input is refused", True)
archived = copy.deepcopy(future)
archived["works"][0]["availability"] = "archived"
check("archived artwork leaves sitemap", len(SEO.sitemap_paths([archived], launch)) == len(SEO.sitemap_paths([], launch)) + 1)
# fix 11: <lastmod> on artist and artwork rows is the date of the approved export (publication.approved_at), never the
# build clock: the same export always gives the same sitemap, and a gallery without that date gets no <lastmod>.
dated = copy.deepcopy(future)
dated["publication"]["approved_at"] = "2026-11-20T10:00:00.000Z"
_block = SEO.sitemap_block([dated], launch)
check("artist and artwork rows carry <lastmod> from the approved export's date, and only they",
      _block.count("<lastmod>2026-11-20</lastmod>") == 2 and _block.count("<lastmod>") == 2
      and "<lastmod>" not in SEO.sitemap_block([future], launch) and SEO.sitemap_block([dated], launch) == _block)
_rows = re.findall(r"<url><loc>([^<]+)</loc>(?:<lastmod>([^<]+)</lastmod>)?", xml)
_want_mod = {SEO.canonical(p): d for p, d in SEO.sitemap_lastmod(packages).items()}
check("published sitemap: every artist and artwork row has its gallery's approval date as <lastmod>",
      all((m or None) == _want_mod.get(u) for u, m in _rows if "/plotart/artists/" in u) and any(m for _, m in _rows))
check("removal leaves no artist or artwork URL", all("/artists/" not in u for u in re.findall(r"<loc>(.*?)</loc>", SEO.sitemap_block([], launch))))

# Parse image namespace independently; page URL checks must never count image URLs.
if launch.get("plotart_domain_sitemap") is True:   # domain cutover: compare against the region plotart.ie's sitemap uses
    check("cutover: PlotNua's sitemap lists no PlotArt URL", "plotnua.ie/plotart" not in xml)
    xml = SEO.update_sitemap(xml, packages, dict(launch, plotart_domain_sitemap=False))
root = ET.fromstring(xml)
ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9", "image": SEO.IMAGE_NS}
expected_images = {SEO.canonical(p): urls for p, urls in SEO.sitemap_images(packages, launch).items()}
actual_images = {row.find("sm:loc", ns).text: [im.text for im in row.findall("image:image/image:loc", ns)]
                 for row in root.findall("sm:url", ns) if row.findall("image:image", ns)}
check("XML image namespace and landing-page mappings match approved records", actual_images == expected_images)
check("all sitemap images are real public image files",
      all((ROOT / "plotart" / u.removeprefix(SEO.ORIGIN)).is_file() for urls in actual_images.values() for u in urls))
for path, urls in SEO.sitemap_images(packages, launch).items():
    doc = (ROOT / "plotart" / path).read_text()
    check("sitemap images are displayed on their landing page: " + path,
          all(u.split("/img/", 1)[1] in doc for u in urls))
check("artist indexing switch removes artist images",
      SEO.sitemap_images([future], dict(launch, artist_pages_indexable=False)) == {})
check("withdrawal removes artwork image mapping", future_work_path not in SEO.sitemap_images([withdrawn], launch))
check("empty roster emits no artist images", SEO.sitemap_images([], launch) == {})
more_images = copy.deepcopy(future)
more_images["works"][0]["images"][0]["derivatives"].append({"file": "test-work-2000.webp", "long_edge": 2000, "pixels": [2000, 2000]})
more_images["works"][0]["images"].append({"role": "detail", "derivatives": [{"file": "test-detail.webp", "long_edge": 600}]})
check("largest derivative and genuine detail views are listed once",
      SEO.sitemap_images([more_images], launch)[future_work_path] == [SEO.ORIGIN + "artists/future-test/img/test-work-2000.webp", SEO.ORIGIN + "artists/future-test/img/test-detail.webp"])
try:
    SEO.sitemap_images([draft], launch)
    check("draft images cannot enter sitemap", False)
except ValueError:
    check("draft images cannot enter sitemap", True)

# Exercise the actual content boundary against commits, including unrelated sitemap tampering.
with tempfile.TemporaryDirectory(prefix="pa-search-boundary-") as d:
    site = Path(d)

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=site, stderr=subprocess.DEVNULL, text=True).strip()

    def write(path, text):
        dest = site / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text)

    def commit():
        git("add", ".")
        git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "Test fixture")
        return git("rev-parse", "HEAD")

    def boundary(base, sha, instant=False):
        r = subprocess.run([sys.executable, str(ROOT / "atlas-tools/release/plotart-content-boundary.py"),
                            base, sha] + (["--instant"] if instant else []), cwd=site, capture_output=True, text=True)
        return r.returncode

    launch = dict(launch, plotart_domain_sitemap=False)   # the fixture proves the boundary on a populated region
    git("init", "-q")
    write("atlas-tools/release/plotart-launch-switches.json", json.dumps(launch))
    skeleton = '<urlset xmlns:image="' + SEO.IMAGE_NS + '"><url><loc>https://plotnua.ie/</loc></url>' + SEO.sitemap_block([], launch) + '</urlset>'
    write("sitemap.xml", skeleton)
    base = commit()
    write("plotart/artists/future-test/gallery.json", json.dumps(future))
    write("sitemap.xml", SEO.update_sitemap(skeleton, [future], launch))
    published = commit()
    check("boundary accepts only the generated publish sitemap update", boundary(base, published) == 0)
    clean_sitemap = SEO.update_sitemap(skeleton, [future], launch)
    write("sitemap.xml", clean_sitemap.replace("test-work-600.webp", "private-preview.webp"))
    poisoned_image = commit()
    check("boundary refuses injected image URL", boundary(published, poisoned_image) != 0)
    write("sitemap.xml", SEO.update_sitemap(skeleton, [future], launch).replace("https://plotnua.ie/</loc>", "https://other.invalid/</loc>"))
    poisoned = commit()
    check("boundary refuses unrelated sitemap changes", boundary(published, poisoned) != 0)
    write("sitemap.xml", SEO.update_sitemap(skeleton, [future], launch).replace(SEO.END, '<url><loc>https://plotnua.ie/plotart/invitation.html</loc></url>' + SEO.END))
    injected = commit()
    check("boundary refuses a private URL injected inside its region", boundary(published, injected) != 0)
    write("sitemap.xml", SEO.update_sitemap(skeleton, [future], launch))
    (site / "plotart/artists/future-test/gallery.json").unlink()
    write("sitemap.xml", SEO.update_sitemap(skeleton, [], launch))
    removed = commit()
    check("boundary accepts removal and exact URL cleanup", boundary(published, removed, instant=True) == 0)

print("PLOTART SEARCH · %d checks, %d passed, %d failed" % (len(checks), sum(checks), len(checks) - sum(checks)))
sys.exit(0 if all(checks) else 1)
