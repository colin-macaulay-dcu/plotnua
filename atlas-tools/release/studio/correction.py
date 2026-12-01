"""PlotArt Studio · verified data corrections (automated release governance, founder approval 30 Nov 2026).

A CORRECTION migration changes ONE allowlisted field (auto-policy.json "data_corrections"; initially artists.slug only)
of ONE record identified by its id AND its expected previous value, and records it in the audit log. Nothing else.
It is recognised only if its SQL is EXACTLY what render() produces for its values (comments aside), so no variation,
extra statement, subquery, column or table can pass as a correction. Used by migration-check.py (the class), the
trusted classifier (risk-classify.py), the Studio release plan and the correction runner (d1-correction.mjs reads the
values this module prints).

Execution-time safeguards live in the SQL itself, so they are rechecked at the moment of the write, not only in
preflight: the UPDATE matches only the record with that id AND the expected previous value, and only while no record
holds the new value; the audit row is written only if the record now holds the new value and no audit row for this
exact correction exists. Both statements are sent as ONE D1 batch (a transaction); and a re-run of the same file is a
no-op, or completes the audit row if it were ever missing.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
POLICY = json.load(open(os.path.join(HERE, "..", "auto-policy.json"), encoding="utf-8"))
TS = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"


def fields():
    return {(f["table"], f["column"]): f for f in POLICY.get("data_corrections", {}).get("fields", [])}


def detail(num, table, column, old, new):
    return json.dumps({"table": table, "column": column, "from": old, "to": new, "migration": num}, separators=(",", ":"))


def render(num, table, column, key_value, old, new):
    """The one SQL text a correction may have (header comment excluded)."""
    f = fields()[(table, column)]
    k, d = f["key"], detail(num, table, column, old, new)
    return (
        f"UPDATE {table} SET {column} = '{new}', updated_at = {TS}\n"
        f" WHERE {k} = '{key_value}' AND {column} = '{old}'\n"
        f"   AND NOT EXISTS (SELECT 1 FROM {table} o WHERE o.{column} = '{new}');\n"
        f"\n"
        f"INSERT INTO audit (at, actor, role, action, artist_id, detail)\n"
        f"SELECT {TS}, 'migration-{num}', 'automation', 'data_correction', '{key_value}', '{d}'\n"
        f" WHERE EXISTS (SELECT 1 FROM {table} WHERE {k} = '{key_value}' AND {column} = '{new}')\n"
        f"   AND NOT EXISTS (SELECT 1 FROM audit WHERE action = 'data_correction' AND artist_id = '{key_value}' AND detail = '{d}');\n")


def _norm(sql):
    sql = re.sub(r"--[^\n]*", " ", sql)
    return re.sub(r"\s+", " ", sql).strip()


def parse(sql_text, filename):
    """{num, table, column, key, id, old, new, detail} if sql_text is exactly a correction, else None."""
    m = re.match(r"^(\d{4})_[a-z0-9_]+\.sql$", os.path.basename(filename))
    if not m:
        return None
    num = m.group(1)
    if "/*" in sql_text:
        return None
    g = re.match(r"^UPDATE ([a-z_]+) SET ([a-z_]+) = '([^']*)', updated_at = ", _norm(sql_text))
    if not g:
        return None
    table, column, new = g.groups()
    f = fields().get((table, column))
    if not f:
        return None
    w = re.search(r" WHERE %s = '([^']*)' AND %s = '([^']*)' " % (re.escape(f["key"]), re.escape(column)), _norm(sql_text))
    if not w:
        return None
    key_value, old = w.groups()
    pat = re.compile(f["pattern"])
    if not (re.fullmatch(r"[a-z0-9]{6,32}", key_value) and pat.fullmatch(old) and pat.fullmatch(new) and old != new):
        return None
    if _norm(sql_text) != _norm(render(num, table, column, key_value, old, new)):
        return None
    return {"num": num, "table": table, "column": column, "key": f["key"], "id": key_value, "old": old, "new": new,
            "detail": detail(num, table, column, old, new)}


def paired(c, redirects_entries):
    """A slug correction must match a retired-address entry exactly (old -> new, same artist): the database never
    changes an address the website does not redirect, and never sets an address that is itself retired."""
    if (c["table"], c["column"]) != ("artists", "slug"):
        return True
    retired = {e["from"] for e in redirects_entries}
    if c["new"] in retired:
        return False                                  # never reuse a retired address (this also refuses a 'reverse')
    return any(e["from"] == c["old"] and e["to"] == c["new"] and e["artist_id"] == c["id"] for e in redirects_entries)


if __name__ == "__main__":                            # python3 correction.py <file>: the values, as JSON (or nothing)
    import sys
    c = parse(open(sys.argv[1], encoding="utf-8").read(), sys.argv[1])
    print(json.dumps(c) if c else "")
