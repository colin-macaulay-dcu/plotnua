#!/usr/bin/env python3
"""Builds the plotnua.ie site for the plotnua-site Worker (prepared 27 Nov 2026, NOT in use: GitHub Pages serves plotnua.ie).

Publishes only the files GitHub Pages would publish (fail-closed):
  * candidate files = tracked files (git ls-files) that Jekyll would publish: not under a _config.yml "exclude" entry and
    not hidden by Jekyll's defaults (any path part starting with ".", "_", "#" or "~"; node_modules/, vendor/, Gemfile*).
    The site has no Jekyll templating (no front matter anywhere), so Jekyll copies these files unchanged.
  * every candidate must match worker/plotnua-site/publish-allowlist.txt, or the build FAILS and names the file: a private
    or unexpected file can never become public by accident, only by a reviewed allowlist line.
  * Discovery HTML receives the shared block layout and image source tooltips in the output only.
  * Garden Retreat and its homepage card receive the approved Home Wellness redesign in the output.
    _headers gives the files served without the Worker their security headers.

Usage: python3 atlas-tools/plotnua_site_build.py <repo-root> <out-dir> [--mode test|live]
Writes <out-dir>/.build-report.json (file count, bytes, the allowlist lines that matched nothing).
"""
import argparse, fnmatch, json, os, re, shutil, subprocess, sys

from garden_wellness import render_garden_retreat
from discovery_names import render_discovery_listing, render_discovery_name

HIDDEN_PREFIXES = (".", "_", "#", "~")


def jekyll_excludes(root):
    out = []
    with open(os.path.join(root, "_config.yml"), encoding="utf-8") as f:
        inside = False
        for line in f:
            if line.startswith("exclude:"):
                inside = True
                continue
            if inside:
                s = line.strip()
                if s.startswith("- "):
                    out.append(s[2:].strip().strip("'\""))
                elif s and not s.startswith("#"):
                    inside = False
    return out


def jekyll_publishes(path, excludes):
    parts = path.split("/")
    if any(p.startswith(HIDDEN_PREFIXES) for p in parts):
        return False
    if parts[0] in ("node_modules", "vendor") or path in ("Gemfile", "Gemfile.lock"):
        return False
    for e in excludes:
        if (e.endswith("/") and path.startswith(e)) or path == e.rstrip("/") or path.startswith(e.rstrip("/") + "/"):
            return False
    return True


def allowlist(root):
    with open(os.path.join(root, "worker/plotnua-site/publish-allowlist.txt"), encoding="utf-8") as f:
        return [l.strip() for l in f if l.strip() and not l.lstrip().startswith("#")]


def candidates(root):
    files = subprocess.run(["git", "ls-files", "-z"], cwd=root, capture_output=True, check=True).stdout.decode().split("\0")
    ex = jekyll_excludes(root)
    return sorted(f for f in files if f and jekyll_publishes(f, ex) and os.path.isfile(os.path.join(root, f)))


def stranded_partitions(root, files):
    """Every file a published JSON index names in `partitions[].file` must itself be published.

    The garden-room detail reader resolves partition filenames through garden-room-detail-index-v1.json and never names
    them in page source. The 27 Nov 2026 root-JSON review verified "no page loads them" by searching for the filenames,
    found none, and excluded four partitions the page requests -- they returned 404 once plotnua.ie moved to the Worker.
    This makes the dependency checkable from data rather than from a text search."""
    published = set(files)
    out = []
    for f in files:
        if not f.endswith(".json") or "/" in f:
            continue
        try:
            with open(os.path.join(root, f), encoding="utf-8") as fh:
                d = json.load(fh)
        except (ValueError, OSError):
            continue
        parts = d.get("partitions") if isinstance(d, dict) else None
        if not isinstance(parts, list):
            continue
        for p in parts:
            name = p.get("file") if isinstance(p, dict) else None
            if isinstance(name, str) and name not in published:
                out.append(f"{f} -> {name}")
    return out


DISCOVERY_IMAGE_SCRIPT = b'<script src="/assets/identity/pn-image-info.js?v=1" defer></script>'
DISCOVERY_IMAGE_ASSETS = {
    "assets/identity/pn-image-info.js",
    "assets/identity/pn-image-info.css",
    "assets/identity/pn-image-provenance.json",
}


DISCOVERY_BLOCK_STYLE = b'<link rel="stylesheet" href="/assets/identity/pn-discovery-blocks.css?v=1">'
DISCOVERY_BLOCK_SCRIPT = b'<script src="/assets/identity/pn-discovery-blocks.js?v=1" defer></script>'
DISCOVERY_BLOCK_ASSETS = {
    "assets/identity/pn-discovery-blocks.css",
    "assets/identity/pn-discovery-blocks.js",
}


def add_discovery_blocks(path):
    """Apply the common Discovery presentation after page-specific rendering."""
    with open(path, "rb") as page:
        html = page.read()
    end_head = html.lower().rfind(b"</head>")
    end_body = html.lower().rfind(b"</body>")
    if end_head == -1 or end_body == -1 or DISCOVERY_BLOCK_SCRIPT in html:
        return
    html = html[:end_body] + DISCOVERY_BLOCK_SCRIPT + b"\n" + html[end_body:]
    html = html[:end_head] + DISCOVERY_BLOCK_STYLE + b"\n" + html[end_head:]
    with open(path, "wb") as page:
        page.write(html)


def add_discovery_image_info(path):
    """Add the shared enhancement to a published Discovery document."""
    with open(path, "rb") as page:
        html = page.read()
    end = html.lower().rfind(b"</body>")
    if end == -1 or DISCOVERY_IMAGE_SCRIPT in html:
        return
    with open(path, "wb") as page:
        page.write(html[:end] + DISCOVERY_IMAGE_SCRIPT + b"\n" + html[end:])


HOME_WELLNESS_CATEGORY = "Home &amp; Garden"


def render_home_wellness_listing(html, *, library=False):
    """Update the single card that opens the indoor/outdoor Wellness landing."""
    card_class = "lib-card" if library else "home-discovery-card"
    category_class = "lib-cat" if library else "home-discovery-label"
    title_class = "lib-title" if library else "home-discovery-name"
    opening = f'<a class="{card_class}" href="discovery-garden-retreat.html"'
    if library:
        opening += ' data-cat="Garden"'
    pattern = re.escape(opening) + r">.*?</a>"

    def update(match):
        card = match.group()
        card = card.replace('href="discovery-garden-retreat.html"', 'href="discovery-garden-retreat.html#/home"', 1)
        card = card.replace(f'<span class="{category_class}">Garden</span>',
                            f'<span class="{category_class}">{HOME_WELLNESS_CATEGORY}</span>', 1)
        card = card.replace(f'<span class="{title_class}">Garden Retreat</span>',
                            f'<span class="{title_class}">Home Wellness</span>', 1)
        if library:
            card = card.replace('data-cat="Garden"', f'data-cat="{HOME_WELLNESS_CATEGORY}"', 1)
            card = re.sub(r'<span class="lib-line">[^<]*</span>',
                          '<span class="lib-line">Explore indoor wellness and outdoor garden retreats.</span>', card, count=1)
            card = card.replace('<span class="lib-act">Meet the makers</span>',
                                '<span class="lib-act">Explore Home Wellness</span>', 1)
        return card

    html, updated = re.subn(pattern, update, html, count=1, flags=re.S)
    if library and updated:
        garden = '<button type="button" class="lib-filter" data-filter="Garden" aria-pressed="false">Garden</button>'
        home_garden = (f'<button type="button" class="lib-filter" data-filter="{HOME_WELLNESS_CATEGORY}" '
                       f'aria-pressed="false">{HOME_WELLNESS_CATEGORY}</button>')
        html = html.replace(garden, garden + "\n        " + home_garden, 1)
    return html


def render_published_file(f, dest):
    """Canonical output-only transformations; used by both the Worker build and the no-secret release gate."""
    if f == "discovery-garden-retreat.html":
        with open(dest, encoding="utf-8") as page:
            html = render_garden_retreat(page.read())
        with open(dest, "w", encoding="utf-8") as page:
            page.write(html)
    if f in ("index.html", "discoveries.html"):
        with open(dest, encoding="utf-8") as page:
            html = render_discovery_listing(
                render_home_wellness_listing(page.read(), library=f == "discoveries.html")
            )
        with open(dest, "w", encoding="utf-8") as page:
            page.write(html)
    if f.startswith("discovery-") and f.endswith(".html") and "/" not in f:
        with open(dest, encoding="utf-8") as page:
            html = render_discovery_name(page.read(), f)
        with open(dest, "w", encoding="utf-8") as page:
            page.write(html)
        add_discovery_image_info(dest)
        add_discovery_blocks(dest)

def build(root, out, mode):
    allow = allowlist(root)
    files = candidates(root)
    used, refused = set(), []
    for f in files:
        hit = next((p for p in allow if fnmatch.fnmatchcase(f, p) and ("/" in p or "/" not in f)), None)
        if hit is None:
            refused.append(f)
        else:
            used.add(hit)
    if refused:
        sys.exit("REFUSED: not on the publication allowlist (add a reviewed line to worker/plotnua-site/publish-allowlist.txt):\n  "
                 + "\n  ".join(refused[:50]))
    stranded = stranded_partitions(root, files)
    if stranded:
        sys.exit("REFUSED: a published index names a file that would not be published (the page reads its filenames from "
                 "the index, so a search for the filename finds no caller -- 10 Dec 2026, four garden-room partitions "
                 "404'd in production this way):\n  " + "\n  ".join(stranded))
    discoveries = {f for f in files if f.startswith("discovery-") and f.endswith(".html") and "/" not in f}
    missing = (DISCOVERY_IMAGE_ASSETS | DISCOVERY_BLOCK_ASSETS).difference(files) if discoveries else set()
    if missing:
        sys.exit("REFUSED: missing shared Discovery assets: " + ", ".join(sorted(missing)))
    if os.path.exists(out):
        shutil.rmtree(out)
    total = 0
    for f in files:
        dest = os.path.join(out, f)
        os.makedirs(os.path.dirname(dest) or out, exist_ok=True)
        shutil.copyfile(os.path.join(root, f), dest)
        render_published_file(f, dest)
        total += os.path.getsize(dest)
    head = ["  X-Content-Type-Options: nosniff", "  Strict-Transport-Security: max-age=31536000"]
    if mode == "test":
        head.append("  X-Robots-Tag: noindex, nofollow")
    with open(os.path.join(out, "_headers"), "w", encoding="utf-8") as f:
        f.write("".join(f"{rule}\n" + "\n".join(head) + "\n" for rule in ("/assets/*", "/plotart/assets/*", "/plotart/artists/*/img/*")))
    report = {"mode": mode, "files": len(files), "bytes": total, "largest": max((os.path.getsize(os.path.join(out, f)), f) for f in files),
              "allowlist_lines_unused": [p for p in allow if p not in used]}
    with open(os.path.join(out, ".build-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=1)
    with open(os.path.join(out, ".assetsignore"), "w", encoding="utf-8") as f:
        f.write(".build-report.json\n.assetsignore\n")
    return report, files


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("out")
    ap.add_argument("--mode", choices=("test", "live"), default="test")
    a = ap.parse_args()
    r, _ = build(a.root, a.out, a.mode)
    print(json.dumps(r, indent=1))
