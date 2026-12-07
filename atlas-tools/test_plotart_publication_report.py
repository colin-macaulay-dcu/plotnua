#!/usr/bin/env python3
"""Proof that PlotArt Studio publication status comes from the public pages, not the checkout on main."""
import importlib.util
import json
import os
import pathlib
import sys
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLISHER = ROOT / "atlas-tools" / "plotart-gallery-publish.py"


def load_publisher():
    old = sys.argv[:]
    sys.argv = [str(PUBLISHER), "--studio", "http://127.0.0.1:9", "--token", "test", "--simulate"]
    try:
        spec = importlib.util.spec_from_file_location("plotart_gallery_publish_publication_test", PUBLISHER)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module
    finally:
        sys.argv = old


class Response:
    def __init__(self, body):
        self.body = body.encode()

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def getcode(self):
        return 200

    def read(self):
        return self.body


class PublicPublicationReport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pub = load_publisher()
        cls.original = {
            "http://localhost:9876/plotart/gallery/": (ROOT / "plotart/gallery/index.html").read_text(),
            "http://localhost:9876/plotart/spaces/": (ROOT / "plotart/spaces/index.html").read_text(),
            "http://localhost:9876/plotart/being/": (ROOT / "plotart/being/index.html").read_text(),
        }
        cls.base = "http://localhost:9876/plotart"

    def setUp(self):
        self.docs = dict(self.original)
        self.seen = []
        os.environ["PLOTART_PUBLIC_GALLERY_BASE"] = self.base
        self.pub.SIMULATE = False
        self.pub.PUBLICATION_WAIT_SECONDS = 0
        self.pub.PUBLICATION_POLL_SECONDS = 1
        self.reports = []
        self.pub.call = lambda method, path, body=None, raw=False: self.reports.append(body) or {"ok": True}
        self.pub.git = lambda *a, **k: "0123456789abcdef0123456789abcdef01234567"
        self.old_urlopen = self.pub.urllib.request.urlopen
        def urlopen(req, timeout=0):
            self.seen.append(dict(req.header_items()))
            if req.full_url not in self.docs:
                raise OSError("not found")
            return Response(self.docs[req.full_url])
        self.pub.urllib.request.urlopen = urlopen

    def tearDown(self):
        os.environ.pop("PLOTART_PUBLIC_GALLERY_BASE", None)
        self.pub.urllib.request.urlopen = self.old_urlopen

    def test_exact_public_pages_are_live_and_no_secret_header_is_sent(self):
        self.pub.report_live(False)
        self.assertEqual("live", self.reports[-1]["status"])
        self.assertEqual(self.pub.expected_gallery_pages(), self.reports[-1]["live"])
        self.assertEqual(3, len(self.seen))
        for headers in self.seen:
            lower = {k.lower(): v for k, v in headers.items()}
            self.assertNotIn("authorization", lower)
            self.assertNotIn("cf-access-client-id", lower)

    def test_stale_public_page_is_failed_even_when_checkout_contains_the_new_page(self):
        expected = self.pub.expected_gallery_pages()
        artist = expected["contemporary"]["opening"][0][0]
        url = self.base + "/gallery/"
        self.docs[url] = self.docs[url].replace(artist, "stale-artist")
        self.pub.report_live(False)
        report = self.reports[-1]
        self.assertEqual("failed", report["status"])
        self.assertNotEqual(expected["contemporary"], report["live"]["contemporary"])
        self.assertIn("still shows the earlier arrangement", report["detail"])

    def test_exact_public_artist_package_reconciles_the_release_without_credentials(self):
        pkg = next(p for p in self.pub.published() if p.get("publication", {}).get("state") == "approved")
        q = {"artist_id": "studio-id", "version": int(pkg["publication"]["version"][1:]),
             "kind": "reviewed", "slug": pkg["artist"]["slug"]}
        self.docs[self.base + "/artists/%s/gallery.json" % pkg["artist"]["slug"]] = json.dumps(pkg)
        live, detail = self.pub.exact_public_item(q)
        self.assertTrue(live)
        self.assertIn("verified exactly", detail)
        lower = {k.lower(): v for k, v in self.seen[-1].items()}
        self.assertNotIn("authorization", lower)
        self.assertNotIn("cf-access-client-id", lower)

    def test_same_version_with_different_public_data_is_not_reconciled(self):
        pkg = next(p for p in self.pub.published() if p.get("publication", {}).get("state") == "approved")
        q = {"artist_id": "studio-id", "version": int(pkg["publication"]["version"][1:]),
             "kind": "reviewed", "slug": pkg["artist"]["slug"]}
        changed = json.loads(json.dumps(pkg))
        changed["artist"]["display_name"] += " stale"
        self.docs[self.base + "/artists/%s/gallery.json" % pkg["artist"]["slug"]] = json.dumps(changed)
        live, detail = self.pub.exact_public_item(q)
        self.assertFalse(live)
        self.assertIn("does not exactly match", detail)

    def test_retry_already_exact_is_recorded_without_building_or_releasing_again(self):
        calls = []
        old_exact, old_latest, old_push = self.pub.exact_public_item, self.pub.latest_main, self.pub.PUSH
        try:
            self.pub.PUSH = True
            self.pub.latest_main = lambda: None
            self.pub.exact_public_item = lambda q: (True, "public gallery artist v2 verified exactly")
            self.pub.call = lambda method, path, body=None, raw=False: calls.append((method, path, body)) or {"ok": True}
            result = self.pub.publish_item({"id": "qretry", "artist_id": "artist", "slug": "artist", "version": 2, "kind": "reviewed"})
        finally:
            self.pub.exact_public_item, self.pub.latest_main, self.pub.PUSH = old_exact, old_latest, old_push
        self.assertEqual((0, False), result)
        self.assertEqual(["/api/pipeline/export/qretry", "/api/pipeline/result/qretry"], [x[1] for x in calls])
        self.assertEqual("published", calls[-1][2]["status"])
        self.assertIn("without a duplicate release", calls[-1][2]["detail"])


if __name__ == "__main__":
    unittest.main()
