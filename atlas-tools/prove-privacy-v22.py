"""PlotNua · Privacy Notice V22 proof: PlotArt business contacts and commercial outreach. V22 applies exactly once on V21,
is exactly reversible, leaves every earlier version's governed text intact beneath it, and says what the outreach process
actually does (sources stated; legitimate interests plus the ePrivacy condition; 6(1)(b) qualified; AI assistance named,
with Article 22 stated accurately; right to object with the suppression basis; Google Workspace and Anthropic named with
transfer safeguards; retention 6 months unused / 12 months after last contact / objections as long as needed).
    python3 atlas-tools/prove-privacy-v22.py
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "atlas-tools"))
import privacy_v22_layer as V  # noqa: E402
import privacy_v21_layer as V21  # noqa: E402

bad = []
ok = lambda c, m: None if c else bad.append(m)
priv = (ROOT / "privacy.html").read_text(encoding="utf-8")
if V.MARKER not in priv:
    try:
        priv = V.apply_v22(priv)
    except ValueError as e:
        bad.append("V0 V22 cannot be applied to the page as it stands: " + str(e))
ok(priv.count(V.MARKER) == 1, "V1 V22 must be applied exactly once")
try:
    beneath = V.without_v22(priv)
    ok(V.apply_v22(beneath) == priv and V.MARKER not in beneath and V21.MARKER in beneath, "V1 V22 is not exactly reversible onto V21")
    ok(V21.without_v21(priv) == V21.without_v21(beneath), "V1 V21 and every earlier verifier read the same governed text beneath V22")
except ValueError as e:
    bad.append("V1 " + str(e))
flat = lambda s: re.sub(r"\s+", " ", re.sub(r"<!--.*?-->|<[^>]+>", " ", s, flags=re.S)).replace("&amp;", "&").replace("&ndash;", "–")
a = priv.find('id="business-contacts"')
b = priv.find("</section>", a)
sec = flat(priv[a:b]) if a > 0 else ""
for need, why in [("Colin MacAulay", "controller"), ("see Section 1", "controller cross-reference"),
                  ("where we found these details", "source recorded"), ("Our first email tells you which source we used", "Art 14 source at first contact"),
                  ("legitimate interests", "lawful basis"), ("S.I. No. 336 of 2011", "ePrivacy condition distinguished"),
                  ("relating solely to that role", "Reg 13(2) condition"),
                  ("Where you are, or would be, a party to an agreement with us yourself", "6(1)(b) qualified to parties"),
                  ("Claude, provided by Anthropic", "AI assistant named"),
                  ("No decision that produces legal effects for you, or similarly significantly affects you, is made by automated means", "Article 22 stated accurately"),
                  ("You can object at any time to our use of your details for direct marketing", "right to object"),
                  ("We then keep only your email address or organisation and the date of your objection", "minimal suppression record"),
                  ("legitimate interest in being able to show that we do", "suppression basis"),
                  ("We do not sell these details", "no sale"),
                  ("deleted within 6 months", "unused retention"), ("12 months after our last contact", "non-responder retention"),
                  ("our email, our records and any copies we keep", "retention covers copies"),
                  ("Section 14", "rights cross-reference"), ("Section 15", "complaints cross-reference")]:
    ok(need in sec, "V2 the outreach sub-section must say: " + why)
ok("id=\"business-contacts\"" in priv and priv.count('id="business-contacts"') == 1, "V3 the #business-contacts anchor (used in emails) must exist exactly once")
s10 = flat(priv[priv.find("<h2>10."):priv.find("<h2>11.")])
ok("Gmail, Google Sheets and Google Drive" in s10, "V4 Section 10 must name the Google Workspace services holding outreach records")
ok("Claude, provided by Anthropic" in s10 and "Standard Contractual Clauses" in s10, "V4 Section 10 must name Anthropic and its transfer safeguard")
s12 = flat(priv[priv.find("<h2>12."):priv.find("<h2>13.")])
ok("deleted within 6 months" in s12 and "12 months after our last contact" in s12, "V5 Section 12 must list the outreach retention, matching Section 8")
ok(priv.count("Last updated: December 2026") == 1 and "Last updated: November 2026" not in priv, "V7 the Last updated label must read December 2026 exactly once")
ok("Last updated: November 2026" in V.without_v22(priv), "V7 the page beneath V22 must still read November 2026")
ok("art hosting" not in sec, "V8 the outreach purposes must not offer art hosting (Living Gallery / Host Art retired 3 Dec 2026)")
ok(priv.count('id="correspondence"') == 1, "V9 the #correspondence sub-section must exist exactly once")
c = priv.find('id="correspondence"')
s5 = flat(priv[priv.find("<h2>5."):priv.find("<h2>6.")])
corr = flat(priv[c:priv.find("</section>", c)]) if c > 0 else ""
ok(c > priv.find("<h2>5.") and c < priv.find("<h2>6."), "V9 the correspondence sub-section must sit in Section 5")
for need, why in [("artists and prospective artists", "artists"), ("suppliers and commercial partners", "suppliers and partners"),
                  ("business contacts once a conversation is under way", "business contacts"),
                  ("emails PlotNua or PlotArt or sends us a message on social media", "enquirers"),
                  ("we tell you where we found them", "Art 14 source"), ("legitimate interests", "lawful basis"),
                  ("legal obligations", "legal-obligation basis"), ("not to contact you again", "objection"),
                  ("Airtable (Section 10)", "supplier records location"), ("held by Meta under its own terms", "social messages"),
                  ("as described in Section 10", "AI cross-reference"), ("a person at PlotNua decides anything that matters to you", "human decision"),
                  ("deleted 12 months after our last contact", "no-arrangement retention"),
                  ("six years after we last publish that image", "image-permission retention"),
                  ("six years after the agreement ends", "legal-commercial retention")]:
    ok(need in corr, "V9 the correspondence sub-section must say: " + why)
for need, why in [("Claude, provided by Anthropic Ireland, Limited", "processor entity"), ("business administration", "AI scope"),
                  ("Section 5", "correspondence cross-reference"), ("does not use it to train its models", "no training"),
                  ("Anthropic, PBC", "US affiliate"), ("Standard Contractual Clauses", "transfer safeguard")]:
    ok(need in s10, "V10 Section 10 must state: " + why)
ok(s10.count("Claude, provided by Anthropic") == 1, "V10 Section 10 must describe the AI assistant once, not per activity")
s11 = flat(priv[priv.find("<h2>11."):priv.find("<h2>12.")])
ok("running PlotNua’s and PlotArt’s business" in s11.replace("&rsquo;", "’"), "V11 Section 11 must cover running the business")
ok("Correspondence with artists, suppliers, partners and enquirers" in s12 and "as described in Section 5" in s12, "V12 Section 12 must list the correspondence retention")
ok(priv.count("PlotArt's Living Gallery, which invited homeowners to become Art Hosts through this register, has closed and no longer accepts registrations.") == 1
   and "PlotArt's Living Gallery invites homeowners to become Art Hosts" not in priv, "V13 Host Art must read as closed to new registrations (D5, 4 Dec 2026)")
ok("deleted when your register record is deleted" in priv, "V13 existing Host Art records keep their retention and deletion wording")
for ref in re.findall(r"Section (\d+)", corr):
    ok(f"<h2>{ref}." in priv, f"V6 Section {ref} referenced but does not exist")
for ref in re.findall(r"Section (\d+)", sec):
    ok(f"<h2>{ref}." in priv, f"V6 Section {ref} referenced but does not exist")
if bad:
    print("PRIVACY V22 · FAILED"); [print("  " + x) for x in bad]; sys.exit(1)
print("PRIVACY V22 · OK — applied once on V21, exactly reversible, sources, bases, AI, objection, providers and retention as governed")
