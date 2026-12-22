"""PlotNua · the public pages the release live check compares byte for byte (H5 in site-health.py), in one place.

site-health.py (the live check) and cf-purge.py (the targeted Cloudflare purge before it) both read this module, so
the purge can only ever name pages that the live check itself compares, and the two cannot drift apart.

    h5_paths(root, commit)   the repository paths H5 compares for that commit, sorted
"""
import subprocess

SITE = "https://plotnua.ie"
# H1's key public pages and their landmark text. The .html entries are also compared byte for byte by H5.
PAGES = {"": "PlotNua", "discovery-hidden-cars.html": "PlotNua",
         "discovery-underground-swimming-pool.html": "PlotNua", "ideas.html": "What Could Your Property Do?",
         "plotart/": "PlotArt", "privacy.html": "Privacy", "terms.html": "Terms", "contact.html": "PlotNua"}
# Retired public pages whose old addresses must remain useful. They are checked as redirects by H1 and are deliberately
# absent from H5: their repository files are no longer the bytes served at those addresses.
REDIRECTS = {"discoveries": "/#discover", "discoveries.html": "/#discover"}


def h5_paths(root, commit):
    """Every path H5 fetches from SITE + "/" + path for this commit: the .html key pages and every Discovery page
    (discovery-*.html at the top level of the commit's tree), sorted and without duplicates."""
    tree = subprocess.run(["git", "ls-tree", "--name-only", commit], cwd=root, capture_output=True, text=True).stdout.split()
    discoveries = [p for p in tree if p.startswith("discovery-") and p.endswith(".html")]
    return sorted(set([p for p in PAGES if p.endswith(".html")] + discoveries))
