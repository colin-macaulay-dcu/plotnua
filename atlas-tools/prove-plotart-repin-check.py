#!/usr/bin/env python3
"""Proof that the manifest drift check accepts bounded generated content but still refuses protected-page drift."""
import importlib.util
from pathlib import Path


SCRIPT = Path(__file__).parent / "release" / "plotart-repin-manifest.py"
SPEC = importlib.util.spec_from_file_location("plotart_repin_manifest", SCRIPT)
M = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(M)


def doc(files=None, search=None, opportunities=None, grid=None, hire=None):
    return {
        "files": files or {},
        "outside_search_content": search or {},
        "outside_opportunity_lists": opportunities or {},
        "outside_grid": grid or {},
        "outside_hire_catalogue": hire or {},
    }


def expect(label, got, want):
    if got != want:
        raise AssertionError("%s: %r != %r" % (label, got, want))
    print("  PASS  " + label)


def main():
    expect("an unchanged manifest passes", M.changed_pins(doc({"index.html": "a"}), doc({"index.html": "a"}), True), [])
    expect("ordinary protected-page drift is refused",
           M.changed_pins(doc({"about.html": "a"}), doc({"about.html": "b"}), True), ["about.html"])
    expect("a generated search region may change while its outside pin stays fixed",
           M.changed_pins(doc({"artworks/index.html": "a"}, search={"artworks/index.html": "outside"}),
                          doc({"artworks/index.html": "b"}, search={"artworks/index.html": "outside"}), True), [])
    expect("a stale outside pin is refused even when the full page also changed",
           M.changed_pins(doc({"artworks/index.html": "a"}, search={"artworks/index.html": "outside-a"}),
                          doc({"artworks/index.html": "b"}, search={"artworks/index.html": "outside-b"}), True),
           ["artworks/index.html"])
    expect("a page with two generated regions passes when their combined outside pin stays fixed",
           M.changed_pins(doc({"art-for-hire/index.html": "a"}, hire={"art-for-hire/index.html": "catalogue-a"},
                              opportunities={"art-for-hire/index.html": "both-outside"}),
                          doc({"art-for-hire/index.html": "b"}, hire={"art-for-hire/index.html": "catalogue-b"},
                              opportunities={"art-for-hire/index.html": "both-outside"}), True), [])
    expect("write mode still reports generated full-file pins for an intentional re-pin",
           M.changed_pins(doc({"artworks/index.html": "a"}, search={"artworks/index.html": "outside"}),
                          doc({"artworks/index.html": "b"}, search={"artworks/index.html": "outside"}), False),
           ["artworks/index.html"])
    expect("a newly added file is refused",
           M.changed_pins(doc(), doc({"new.html": "b"}), True), ["new.html"])
    print("PLOTART MANIFEST CHECK · OK — 7/7")


if __name__ == "__main__":
    main()
