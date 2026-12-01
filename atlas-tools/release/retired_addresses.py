"""PlotArt retired artist addresses: the governed core (automated release governance, founder approval 30 Nov 2026).

Lives under atlas-tools/release/ (protected): a release candidate can never change how its own redirects are judged.
The data is worker/plotart-site/redirects.json; atlas-tools/plotart_redirects.py, the site Workers, the content
pipeline and the launch guard (L25) all follow the rules here.

An entry {"from", "to", "artist_id", "name", "since", "reason", "pages"} permanently moves /artists/<from>/... to
/artists/<to>/... for ONE artist. Rules (each refusal is fail-closed):
  * addresses are gallery slugs only (never a URL, host or path): no destination outside /artists/<slug>/;
  * from != to; every 'from' appears once; no 'to' is also a 'from' (so no chain and no loop: one hop always);
  * every entry names its artist (artist id), and all entries for one artist end at the same current address;
  * a 'from' never becomes a current address again and is never reissued: once retired, retired for good (append-only).
Append-only, with one allowed edit: when an artist moves again (B -> C), the earlier entry A -> B is retargeted to
A -> C in the same change (chain collapse), so every old address still answers in one hop.
"""
import html
import json
import re

SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+){0,6}$")
ARTIST_ID = re.compile(r"^[a-z0-9]{6,32}$")
PAGE = re.compile(r"^(?:index|[a-z0-9]+(?:-[a-z0-9]+){0,6})\.html$")
ORIGIN = "https://plotnua.ie/plotart/"


class Refused(ValueError):
    pass


def parse(text):
    """The entries of a redirects.json text, validated on their own (structure, loops, chains, collisions)."""
    try:
        d = json.loads(text)
    except Exception as e:
        raise Refused("redirects.json is not valid JSON: %s" % e)
    if not isinstance(d, dict) or not isinstance(d.get("artists", []), list):
        raise Refused("redirects.json must be an object with an 'artists' list")
    out = []
    for e in d.get("artists", []):
        if not isinstance(e, dict):
            raise Refused("every entry must be an object")
        f, t, a = e.get("from"), e.get("to"), e.get("artist_id")
        if not (isinstance(f, str) and SLUG.match(f)) or not (isinstance(t, str) and SLUG.match(t)):
            raise Refused("entry %r: 'from' and 'to' must be gallery addresses (lower-case words joined by hyphens), never a URL" % (f,))
        if f == t:
            raise Refused("entry %s: 'from' and 'to' are the same (a loop)" % f)
        if not (isinstance(a, str) and ARTIST_ID.match(a)):
            raise Refused("entry %s: needs the artist's id" % f)
        pages = e.get("pages")
        if not (isinstance(pages, list) and pages and "index.html" in pages and all(isinstance(p, str) and PAGE.match(p) for p in pages)
                and len(set(pages)) == len(pages)):
            raise Refused("entry %s: 'pages' must list the old pages (index.html and artwork pages), each once" % f)
        if set(e) - {"from", "to", "artist_id", "name", "since", "reason", "pages"}:
            raise Refused("entry %s carries unknown fields: %s" % (f, sorted(set(e) - {"from", "to", "artist_id", "name", "since", "reason", "pages"})))
        out.append(e)
    froms = [e["from"] for e in out]
    if len(set(froms)) != len(froms):
        raise Refused("a retired address appears twice (collision): %s" % sorted({x for x in froms if froms.count(x) > 1}))
    chained = sorted(set(froms) & {e["to"] for e in out})
    if chained:
        raise Refused("an address is both retired and a destination (a chain or loop): %s" % chained)
    ends = {}
    for e in out:
        if ends.setdefault(e["artist_id"], e["to"]) != e["to"]:
            raise Refused("artist %s: every retired address must lead to the artist's one current address" % e["artist_id"])
    owners = {}
    for e in out:
        if owners.setdefault(e["to"], e["artist_id"]) != e["artist_id"]:
            raise Refused("address %s is the destination of two different artists (collision)" % e["to"])
    return out


def changes(base_text, cand_text):
    """How a candidate redirects.json differs from main's. Returns the list of NEW entries; raises Refused unless the
    change is append-only (plus chain collapse for the same artist)."""
    base = {e["from"]: e for e in parse(base_text)} if base_text is not None else {}
    cand = {e["from"]: e for e in parse(cand_text)}
    gone = sorted(set(base) - set(cand))
    if gone:
        raise Refused("a retired address was removed (it would be free for reuse): %s" % gone)
    new = [cand[f] for f in cand if f not in base]
    for f, b in base.items():
        c = cand[f]
        for k in ("artist_id", "pages", "since"):
            if c.get(k) != b.get(k):
                raise Refused("retired address %s: '%s' may never change" % (f, k))
        if c["to"] != b["to"]:
            # only a chain collapse: the artist moved again (b.to -> c.to) in this same change
            if not any(n["from"] == b["to"] and n["to"] == c["to"] and n["artist_id"] == b["artist_id"] for n in new):
                raise Refused("retired address %s was retargeted without the artist moving (%s -> %s)" % (f, b["to"], c["to"]))
    return new


def page(old_slug, new_slug, name, rel):
    """The exact GitHub Pages redirect page for artists/<old_slug>/<rel>."""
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


def pages(entries):
    return {"artists/%s/%s" % (e["from"], rel): page(e["from"], e["to"], e.get("name") or e["to"], rel)
            for e in entries for rel in e["pages"]}


def check_tree(entries, read, listdir):
    """The published tree agrees with the entries (used by the classifier on a candidate commit, from main's copy).
    read(path) -> text or None; listdir(dir) -> file paths under it (recursive). Returns a list of problems."""
    probs = []
    froms = {e["from"] for e in entries}
    for e in entries:
        old = "plotart/artists/%s/" % e["from"]
        want = {"plotart/" + k: v for k, v in pages([e]).items()}
        have = set(listdir(old))
        if have != set(want):
            probs.append("%s holds %s, expected exactly its redirect pages" % (old, sorted(have ^ set(want))[:5]))
        for p, doc in want.items():
            if read(p) != doc:
                probs.append("%s is not the exact redirect page" % p)
        gj = read("plotart/artists/%s/gallery.json" % e["to"])
        try:
            pkg = json.loads(gj) if gj else None
        except Exception:
            pkg = None
        if not pkg or pkg.get("artist", {}).get("slug") != e["to"]:
            probs.append("destination %s is not a published gallery" % e["to"])
        elif pkg.get("publication", {}).get("permission_ref") != "PA-PERM-" + e["artist_id"]:
            probs.append("destination %s is not the gallery of artist %s (unauthorised destination)" % (e["to"], e["artist_id"]))
        if e["to"] in froms:
            probs.append("destination %s is itself retired" % e["to"])
    return probs
