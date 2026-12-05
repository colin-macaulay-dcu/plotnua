"""PlotNua · Privacy Notice V21 proof: Host Art and the Art Space Register. V21 applies exactly once on V20, is exactly
reversible, leaves every earlier version's governed text intact beneath it, and says what the Art Space Register Worker and
PlotArt Studio actually do (only first name, email, county and the register reference are copied; consent; Cloudflare;
12 months; earlier registrations not copied).
    python3 atlas-tools/prove-privacy-v21.py
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "atlas-tools"))
import privacy_v21_layer as V  # noqa: E402
import privacy_v20_layer as V20  # noqa: E402

bad = []
ok = lambda c, m: None if c else bad.append(m)
priv = (ROOT / "privacy.html").read_text(encoding="utf-8")
import privacy_v22_layer as V22  # noqa: E402  (V22 sits on top of V21: V21 is proved on the page beneath it)
priv = V22.without_v22(priv)
if V.MARKER not in priv:
    try:
        priv = V.apply_v21(priv)
    except ValueError as e:
        bad.append("V0 V21 cannot be applied to the page as it stands: " + str(e))
ok(priv.count(V.MARKER) == 1, "V1 V21 must be applied exactly once")
try:
    beneath = V.without_v21(priv)
    ok(V.apply_v21(beneath) == priv and V.MARKER not in beneath and V20.MARKER in beneath, "V1 V21 is not exactly reversible onto V20")
    ok(V20.without_v20(priv) == V20.without_v20(beneath), "V1 V20 and every earlier verifier read the same governed text beneath V21")
except ValueError as e:
    bad.append("V1 " + str(e))
flat = lambda s: re.sub(r"\s+", " ", re.sub(r"<!--.*?-->|<[^>]+>", " ", s, flags=re.S)).replace("&amp;", "&")
a = priv.find('id="host-art"')
sec = flat(priv[a:priv.find("</p>", a)]) if a > 0 else ""
for need, why in [("your first name, email address and county, and the register's reference for your record", "exactly what is copied"),
                  ("so that we can contact you about a possible placement", "purpose"), ("We rely on the same consent", "lawful basis"),
                  ("withdrawing it removes the Studio record too", "withdrawal"), ("accessible only to the person at PlotNua", "access"),
                  ("Cloudflare, which hosts PlotArt Studio", "service provider"), ("no longer than 12 months after our last contact", "retention"),
                  ("deleted when your register record is deleted", "deletion with the register"), ("Registrations made before this version of the notice are not copied", "no retrospective copying"),
                  ("a deleted or withdrawn registration is never copied again", "no recreation after deletion"), ("up to 90 days in PlotArt Studio's encrypted backups", "backups"),
                  ("not your answers about what you would consider, your note or your Property Check", "minimisation")]:
    ok(need in sec, "V2 the notice must say: " + why)
w = (ROOT / "worker" / "art-space-register" / "src" / "index.js").read_text(encoding="utf-8")
ok("{ reference: recId, first_name, email, county }" in w and "reference: rec.id, first_name: x.first_name, email: x.email, county: x.county" in w,
   "V3 the register Worker must send Studio only first name, email, county and the record reference")
ok("x.privacy_version !== env.STUDIO_HOST_PRIVACY_VERSION" in w and "env.PRIVACY_VERSION === env.STUDIO_HOST_PRIVACY_VERSION" in w,
   "V3 only registrations made under the notice that mentions Studio may be sent")
cm = (ROOT / "worker" / "plotart-studio" / "src" / "commercial.js").read_text(encoding="utf-8")
ok("commercial_lead_deleted' AND detail LIKE ?" in cm and "register_ref" in cm, "V4 Studio must refuse to recreate a deleted registration (tombstone)")
ok("HOST_RETAIN_MONTHS = 12" in cm and "source === 'host_register' ? HOST_RETAIN_MONTHS" in cm, "V4 Studio must keep a home registration 12 months, as the notice says")
ok("The copy of an Art Space Register registration in PlotArt Studio (Host Art) is kept for no longer than 12 months" in priv, "V5 Section 12 must list the retention")
if bad:
    print("PRIVACY V21 · FAILED"); [print("  " + b) for b in bad]; sys.exit(1)
print("PRIVACY V21 · OK — applied once on V20, exactly reversible, matches the register Worker and Studio")
