"""Retired PlotArt artist addresses (artist-requested identity corrections; first use: PIGSY, 30 Nov 2026).

The single source is worker/plotart-site/redirects.json, read by:
  * the plotart.ie Worker (worker/plotart-site): a genuine 301 from /artists/<from>/... to /artists/<to>/...;
  * the plotnua.ie Worker (worker/plotnua-site, once it serves plotnua.ie): the /plotart move in one hop;
  * this module, for GitHub Pages (plotnua.ie/plotart/ today), which cannot send a 301: a generated redirect page
    (canonical to the new address + immediate refresh + a plain link, no analytics) at each listed old page;
  * the content pipeline (canon): the Studio's old slug, if it still appears, always means the new address, and a
    gallery is never written to a retired address;
  * prove-plotart-launch.py (L23) and plotart_site_build.py (the redirect pages are not part of plotart.ie, where the
    Worker answers with the 301 before any file is looked up).
"""
import html
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAP = ROOT / "worker" / "plotart-site" / "redirects.json"
ORIGIN = "https://plotnua.ie/plotart/"     # the canonical origin of plotnua.ie/plotart/ pages (plotart_seo.ORIGIN)


def entries():
    if not MAP.exists():
        return []
    d = json.loads(MAP.read_text(encoding="utf-8"))
    out = []
    for e in d.get("artists", []):
        f, t = e.get("from"), e.get("to")
        if not (isinstance(f, str) and isinstance(t, str) and f and t and f != t):
            raise ValueError("redirects.json: every artist entry needs a different 'from' and 'to'")
        out.append(e)
    froms = [e["from"] for e in out]
    if len(set(froms)) != len(froms) or set(froms) & {e["to"] for e in out}:
        raise ValueError("redirects.json: a retired address may appear once, and never as a current address")
    return out


def retired():
    """{old slug: new slug}"""
    return {e["from"]: e["to"] for e in entries()}


def canon(slug):
    """The current public address for a slug (the Studio may still report a retired one during a change)."""
    return retired().get(slug, slug)


def page(old_slug, new_slug, name, rel):
    """The exact redirect page for artists/<old_slug>/<rel> (rel: 'index.html' or '<artwork>.html')."""
    target_rel = "../%s/%s" % (new_slug, "" if rel == "index.html" else rel)
    canonical = ORIGIN + "artists/%s/%s" % (new_slug, "" if rel == "index.html" else rel)
    t, c, n = html.escape(target_rel, quote=True), html.escape(canonical, quote=True), html.escape(name)
    return ("<!DOCTYPE html>\n<html lang=\"en-IE\">\n<head>\n<meta charset=\"utf-8\">\n"
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
            "<title>%s · PlotArt</title>\n"
            "<link rel=\"canonical\" href=\"%s\">\n"
            "<meta http-equiv=\"refresh\" content=\"0; url=%s\">\n"
            "<script>location.replace(%s + location.search + location.hash);</script>\n"
            "</head>\n<body>\n<p>%s’s PlotArt gallery has moved. <a href=\"%s\">Continue to the new address</a>.</p>\n"
            "</body>\n</html>\n") % (n, c, t, json.dumps(target_rel), n, t)


def pages():
    """{'artists/<old>/<rel>': exact html} for every listed old page."""
    out = {}
    for e in entries():
        for rel in e.get("pages", []):
            out["artists/%s/%s" % (e["from"], rel)] = page(e["from"], e["to"], e.get("name") or e["to"], rel)
    return out


def write(plotart_dir):
    """Write every redirect page under plotart/ (used once when an address is retired; idempotent)."""
    for rel, doc in pages().items():
        p = os.path.join(plotart_dir, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "w", encoding="utf-8") as f:
            f.write(doc)


if __name__ == "__main__":
    import sys
    write(sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "plotart"))
    print("PLOTART REDIRECTS · %d page(s) written" % len(pages()))


def canon_deep(value, _map=None):
    """A Studio answer with every value that is exactly a retired address replaced by its current address (the content
    pipeline applies this to every Studio response, so an artist's old slug can never write, order or curate anything
    under the old address, whichever of the Studio change and the website change happens first)."""
    m = retired() if _map is None else _map
    if not m:
        return value
    if isinstance(value, str):
        return m.get(value, value)
    if isinstance(value, list):
        return [canon_deep(v, m) for v in value]
    if isinstance(value, dict):
        return {k: canon_deep(v, m) for k, v in value.items()}
    return value
