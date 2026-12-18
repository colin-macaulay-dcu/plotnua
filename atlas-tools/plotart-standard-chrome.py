#!/usr/bin/env python3
"""PlotArt design standard (founder approval 29 Nov 2026): the header provides navigation, the page provides content, the footer
provides supporting links. Applies the ONE header and ONE footer (plotart_shell.std_header / std_footer) to every PlotArt page
that carries a PlotArt header: hand-built pages, generated pages and already-published artist pages alike. Each page keeps its
own fine print (the <p class="fine"> of its footer) and is marked current in the navigation by its address.

  python3 atlas-tools/plotart-standard-chrome.py ROOT            write
  python3 atlas-tools/plotart-standard-chrome.py ROOT --check    exit 1 if any page's header or footer is not the standard
  ... --switches FILE   use these launch switches instead of the repository's (proofs and previews of another state)

Pages without a PlotArt header (the four generated former-address redirect pages, the legal documents) are left alone.
The launch guard (L24) runs the same check, so no generator, Studio publication or hand edit can bring back a second
navigation, pills, a Galleries menu or a different footer."""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plotart_seo as SEO  # noqa: E402
import plotart_shell as S  # noqa: E402
import plotart_gallery_pages as P  # noqa: E402

HEAD = re.compile(r'<header class="pa-head[^"]*">.*?</header>', re.S)
FOOT = re.compile(r'<footer class="pa-foot[^"]*">.*?</footer>', re.S)
FINE = re.compile(r'<p class="fine">(.*?)</p>', re.S)


def current_for(rel, root=None):
    if rel == "gallery/index.html":
        return "contemporary"
    if rel.startswith("spaces/"):
        return "spaces"
    if rel.startswith("being/"):
        return "being"
    if rel.startswith("everyday/"):
        return "everyday"
    if rel == "living-gallery.html":
        return "lg"
    if rel == "services.html":
        return "services"
    if rel.startswith("art-for-hire/"):
        return "hire"
    if rel.startswith("original-art-for-everyone/"):
        return "oafe"
    if rel.startswith("artists/"):
        if root is not None:
            parts = rel.split("/")
            package = os.path.join(root, "plotart", "artists", parts[1], "gallery.json")
            try:
                pkg = json.load(open(package, encoding="utf-8"))
                artist_current, works = P.gallery_navigation(root, pkg)
                if len(parts) == 3 and parts[2] != "index.html":
                    work = next((w for w in P.shown(pkg) if w["slug"] + ".html" == parts[2]), None)
                    return works.get(work["id"], artist_current) if work else artist_current
                return artist_current
            except (OSError, ValueError, KeyError, TypeError):
                pass
        return "vg"
    return None


def standard(rel, doc, root=None):
    """doc with the standard header and footer, or None when the page carries no PlotArt header."""
    if not HEAD.search(doc):
        return None
    depth = rel.count("/")
    R, T = "../" * depth, "../" * (depth + 1)
    foot = FOOT.search(doc)
    fine = FINE.search(foot.group(0)) if foot else None
    hire = SEO.switches().get("art_for_hire_page") is True
    doc = HEAD.sub(lambda m: S.std_header(R, T, current_for(rel, root), hire), doc, count=1)
    new_foot = S.std_footer(R, T, fine.group(1) if fine else "")
    doc = FOOT.sub(lambda m: new_foot, doc, count=1) if foot else doc.replace("</main>", "</main>\n" + new_foot, 1)
    return doc


def pages(root):
    pa = os.path.join(root, "plotart")
    for d, dirs, files in os.walk(pa):
        dirs[:] = sorted(x for x in dirs if x not in ("assets", "downloads"))
        for f in sorted(files):
            if f.endswith(".html"):
                yield os.path.relpath(os.path.join(d, f), pa)


def main(root, check=False):
    pa = os.path.join(root, "plotart")
    n, stale = 0, []
    for rel in pages(root):
        p = os.path.join(pa, rel)
        cur = open(p, encoding="utf-8").read()
        new = standard(rel, cur, root)
        if new is None:
            continue
        n += 1
        if new != cur:
            stale.append(rel)
            if not check:
                open(p, "w", encoding="utf-8").write(new)
    print("PLOTART STANDARD HEADER AND FOOTER · %d pages, %d %s" % (n, len(stale), "not standard" if check else "updated")
          + (": " + ", ".join(stale[:12]) + (" …" if len(stale) > 12 else "") if stale else ""))
    return 1 if (check and stale) else 0


def use_switches(path):
    """Read the launch switches from path (a proof's or preview's own state) for everything this module writes."""
    import json
    SEO.switches = lambda: json.load(open(path, encoding="utf-8"))


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if "--switches" in sys.argv:
        use_switches(sys.argv[sys.argv.index("--switches") + 1])
    sys.exit(main(sys.argv[1], "--check" in sys.argv))
