"""PlotNua · Privacy Notice V23 proof (DRAFT, 23 Dec 2026): homeowner introductions and quote requests. V23 applies
exactly once on the live notice, is exactly reversible, leaves V21 (and everything beneath it) intact, and says what the
Package N Worker actually does:
  W1  only the fields the notice lists are accepted (no phone, Eircode, address; no IP address kept);
  W2  quotes only for an allow-listed supplier and a product in its written scope;
  W3  the Worker never sends anything to a supplier (manual handoff);
  W4  the internal notice carries exactly reference, county, timeframe, product and supplier, never name, email or
      description (the Worker's own founderNotice() is run);
  W5  deletion date = request + 12 months; the daily cron deletes rows past it unless a retain_reason is set;
  W6  the Worker's privacy version label equals this notice's.
  W7  the accepted wording is retained (consent-wording-register.json) and matches the pages and this notice's label.
Run: python3 atlas-tools/prove-privacy-v23.py      (reads privacy.html; applies V23 in memory if it is not live yet)
"""
import json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "atlas-tools"))
import privacy_v23_layer as V  # noqa: E402
import privacy_v21_layer as V21  # noqa: E402

bad = []
ok = lambda c, m: None if c else bad.append(m)
priv = (ROOT / "privacy.html").read_text(encoding="utf-8")
live = V.MARKER in priv
if not live:
    try:
        priv = V.apply_v23(priv)
    except ValueError as e:
        bad.append("V0 V23 cannot be applied to the page as it stands: " + str(e))
ok(priv.count(V.MARKER) == 1, "V1 V23 must be applied exactly once")
try:
    beneath = V.without_v23(priv)
    ok(V.apply_v23(beneath) == priv and V.MARKER not in beneath and V21.MARKER in beneath, "V1 V23 is not exactly reversible onto V21")
    ok(V21.without_v21(beneath) == V21.without_v21(V.without_v23(priv)), "V1 V21 reads the same governed text beneath V23")
except ValueError as e:
    bad.append("V1 " + str(e))

flat = lambda s: re.sub(r"\s+", " ", re.sub(r"<!--.*?-->|<[^>]+>", " ", s, flags=re.S)).replace("&amp;", "&")
a = priv.find('id="introductions"')
sec = flat(priv[a:priv.find("</section>", a)]) if a > 0 else ""
for need, why in [
        ("Your name, your email address, your county, your project timeframe and, if you choose to add one, a short description", "fields collected"),
        ("the PlotNua page you used, the product (for a quote), the supplier you chose (if any), the date and time, a reference number", "fields recorded"),
        ("We do not ask for your phone number, Eircode or address, and we do not record your IP address", "what is not collected"),
        ("only for suppliers that have agreed in writing to receive introductions, and only for the products that agreement covers", "written scope"),
        ("a person at PlotNua sends it your name, email address, county, timeframe, your description (if you added one), the product and your reference", "manual handoff and its contents"),
        ("Nothing is sent to a supplier automatically", "no automatic forwarding"),
        ("Where a supplier has agreed to do so, it may tell us, by your reference, whether an introduction led to a sale", "outcome by reference, conditional"),
        ("We do not use cookies or tracking links to attribute sales", "no tracking attribution"),
        ("containing the reference, the county, the timeframe, the product (if any) and the supplier named (if any). It never contains your name, email address or description", "internal notice contents"),
        ("a deletion date 12 months after it is made, and is deleted automatically by a daily process shortly after that date", "deletion timing"),
        ("where we must keep a record for legal or accounting reasons", "retention exception"),
        ("recovery systems", "residual copies"),
        ("contact hello@plotnua.ie", "how to exercise choices")]:
    ok(need in sec, "V2 the notice must say: " + why)

W = ROOT / "worker" / "garden-lead"
src = (W / "src" / "introduction.js").read_text(encoding="utf-8")
allowed = re.search(r"const ALLOWED = \[(.*?)\];", src, re.S)
keys = sorted(re.findall(r"'([a-z_]+)'", allowed.group(1))) if allowed else []
ok(keys == sorted(['name', 'email', 'county', 'timeframe', 'description', 'supplier', 'page', 'consent', 'consent_text',
                   'elapsed_ms', 'gotcha', 'product']), "W1 the Worker accepts fields the notice does not describe: %s" % keys)
ok(not re.search(r"cf-connecting-ip|x-forwarded-for|console\.", src, re.I), "W1 the Worker must not read or log the IP address")
ok("!covered.includes(p)) return REFUSED('product')" in src and "Object.freeze({});" in src.split("export const INTRO_SUPPLIERS")[1][:40],
   "W2 product quotes only within a supplier's written scope; the allow-list ships empty")
hosts = set(re.findall(r"fetch\('https://([a-z0-9.\-]+)", src))
ok(hosts <= {"api.airtable.com", "api.resend.com"}, "W3 the Worker must contact only Airtable and the notice service: %s" % hosts)
js = ("import('%s').then(I=>{const n=I.founderNotice('PNI-20270105-1A2B3C4D','supplier','Test Maker Ltd','Cork','Within 3 months','recTESTPRODUCT0001');"
      "console.log(JSON.stringify(n))})" % (W / "src" / "introduction.js").as_uri())
try:
    n = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, timeout=30).stdout)
    body = n["subject"] + "\n" + n["text"]
    ok(all(x in body for x in ["PNI-20270105-1A2B3C4D", "Cork", "Within 3 months", "recTESTPRODUCT0001", "Test Maker Ltd"]),
       "W4 the internal notice must carry reference, county, timeframe, product and supplier")
    ok(founder_sig := ("founderNotice(ref, kind, supplierName, county, TIMEFRAMES[timeframe], product)" in src),
       "W4 the notice must be built only from reference, kind, supplier, county, timeframe and product")
except Exception as e:  # noqa: BLE001
    bad.append("W4 could not run the Worker's founderNotice(): " + str(e))
ok("RETENTION_MONTHS = 12" in src and "d.setUTCMonth(d.getUTCMonth() + RETENTION_MONTHS)" in src, "W5 deletion date must be request + 12 months")
ok("IS_BEFORE({delete_after}, TODAY()), NOT({retain_reason})" in src, "W5 the daily run must delete rows past their date unless retain_reason is set")
toml = (W / "wrangler.toml").read_text(encoding="utf-8")
ok(re.search(r'crons = \["23 3 \* \* \*"\]', toml) is not None, "W5 the daily deletion run must be scheduled")
m = re.search(r'^INTRO_PRIVACY_VERSION = "([^"]+)"', toml, re.M)
ok(m and m.group(1) == V.VERSION, "W6 the Worker's INTRO_PRIVACY_VERSION must equal the notice's version label")
# W7 (23 Dec 2026): the exact permission wording is retained and traceable. The register (append-only) holds the
# Worker's sentences and the page renderer's sentences, and maps this notice's label to this notice.
reg = json.loads((W / "consent-wording-register.json").read_text(encoding="utf-8"))
import plotnua_introductions as PI  # noqa: E402
gen = [e for e in reg["consent_wordings"] if e["kind"] == "general"]
sup = [e for e in reg["consent_wordings"] if e["kind"] == "supplier"]
ok(any(e["text"] == PI.GENERAL_CONSENT for e in gen) and any(e["template"] == PI.SUPPLIER_CONSENT_TEMPLATE for e in sup),
   "W7 the register must hold exactly the sentences the pages render (plotnua_introductions.py)")
pv = reg["privacy_versions"].get(V.VERSION)
ok(pv is not None and pv["notice"] == "atlas-tools/privacy_v23_layer.py" and pv["marker"] == V.MARKER
   and all(V.VERSION in e["privacy_versions"] for e in gen + sup),
   "W7 the register must map this notice's label to this notice, for every current wording")
ok("a record of the exact permission wording you agreed to" in sec, "W7 the notice must say the permission wording is recorded")
if bad:
    print("PRIVACY V23 · FAILED"); [print("  " + b) for b in bad]; sys.exit(1)
print("PRIVACY V23 · OK — %s, exactly reversible on V21, matches the Package N Worker (fields, scope, manual handoff, internal notice, deletion)"
      % ("live" if live else "draft applied in memory"))
