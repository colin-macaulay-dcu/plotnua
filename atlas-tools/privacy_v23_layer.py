"""PlotNua · Privacy Notice V23 layer (2027-01-INTRODUCTIONS-V1): homeowner introductions and quote requests
(Package N). DRAFT FOR FOUNDER APPROVAL, 23 Dec 2026: nothing applies this to privacy.html until the founder approves the
wording and its release. V23 is an EXACT, REVERSIBLE edit on the live notice (V21; or V22, if PR #147 ships first; the
anchors below are untouched by both):
  S2   Section 2: one pointer sentence to the new Section 6A.
  S3   Section 3: one purpose line.
  S6A  New section "6A. Homeowner Introductions and Quote Requests" (id="introductions") after Section 6: what is
       collected (and not), general requests, named-supplier quotes (written agreement, covered products only, manual
       handoff by a person, what the supplier receives), references and referral fees (outcome by reference only where a
       supplier has agreed; no cookies or tracking links), how it works (Cloudflare, Airtable, the internal notice and
       exactly what it contains), retention (deletion date 12 months after the request, deleted by the daily run shortly
       after; the legal/accounting exception; providers' recovery systems), and choices.
  S10  Section 10: the service and the email delivery service (the same one named there already).
  S11  Section 11: the lawful bases for 6A.
  S12  Section 12: one retention line.
The "Last updated" label is governed by the V4/V5 verifiers and is set at release.

    python3 atlas-tools/privacy_v23_layer.py --apply     write V23 into privacy.html (only with the founder's release approval)
"""
from __future__ import annotations

MARKER = "PLOTNUA-INTRODUCTIONS-PRIVACY-V23"
VERSION = "2027-01-INTRODUCTIONS-V1"     # = the Worker's INTRO_PRIVACY_VERSION when V23 is published

S2_OLD = "    <p>If you post a listing on The Borrowed Garden noticeboard, we collect the information described in Section 7.</p>\n"
S2_NEW = S2_OLD + ("    <p>If you ask PlotNua for an introduction, or for a quote through PlotNua, we collect the information described "
                   "in Section 6A.</p>\n")
S3_OLD = "      <li>show public planning information recorded near a property, where any is found;</li>\n"
S3_NEW = S3_OLD + ("      <li>review introduction and quote requests, reply to you and, only with your permission, pass your request "
                   "to the supplier you chose;</li>\n")
S6_OLD = ("    <p>Your name, email address and location are not saved to My Plot and are not stored in your browser.</p>\n"
          "  </section>\n")
S6A = f"""
  <!-- {MARKER} · Homeowner introductions and quote requests, privacy notice {VERSION} -->
  <section class="article-section reveal" id="introductions">
    <h2>6A. Homeowner Introductions and Quote Requests</h2>
    <p>Some PlotNua pages let you ask PlotNua to introduce you to a supplier, or to request a quote for a specific product through PlotNua. It is free, and you are under no obligation to buy anything.</p>
    <p><strong>What we collect.</strong> Your name, your email address, your county, your project timeframe and, if you choose to add one, a short description of your project. We also record the PlotNua page you used, the product (for a quote), the supplier you chose (if any), the date and time, a reference number for your request, and a record of the exact permission wording you agreed to. We do not ask for your phone number, Eircode or address, and we do not record your IP address with your request.</p>
    <p><strong>Requests that do not name a supplier.</strong> PlotNua uses what you send to review your request and reply to you. Your details are not shared with any supplier unless you later agree to a supplier we name to you.</p>
    <p><strong>Quotes and introductions to a named supplier.</strong> These are offered only for suppliers that have agreed in writing to receive introductions, and only for the products that agreement covers. If you agree that PlotNua may share your enquiry with that supplier, a person at PlotNua sends it your name, email address, county, timeframe, your description (if you added one), the product and your reference. Nothing is sent to a supplier automatically. From that point the supplier handles your details under its own privacy policy, and any agreement you make is between you and the supplier.</p>
    <p><strong>References and referral fees.</strong> PlotNua researches suppliers independently. Where a commercial referral arrangement exists, PlotNua may receive a referral fee. Such arrangements do not determine our editorial recommendations. Where a supplier has agreed to do so, it may tell us, by your reference, whether an introduction led to a sale, and we note that against your request. We do not use cookies or tracking links to attribute sales.</p>
    <p><strong>How it works.</strong> Requests are received by a PlotNua service hosted on infrastructure provided by Cloudflare and recorded in Airtable. When a request is recorded, an email delivery service acting for PlotNua under its data processing terms sends PlotNua a short internal notice containing the reference, the county, the timeframe, the product (if any) and the supplier named (if any). It never contains your name, email address or description.</p>
    <p><strong>How long we keep it.</strong> Each request carries a deletion date 12 months after it is made, and is deleted automatically by a daily process shortly after that date. We keep a request for longer only while it is still active, or where we must keep a record for legal or accounting reasons (for example, a referral fee that has been invoiced); in that case we record the reason, keep only what that record needs, and delete it when the reason no longer applies. Deleted records may remain for a limited period in our service providers' recovery systems before they are permanently removed.</p>
    <p><strong>Your choices.</strong> You can ask us at any time to delete your request, or withdraw your permission to share it with a supplier. Withdrawing does not affect anything shared before you withdrew. To do either, contact hello@plotnua.ie.</p>
  </section>
"""
S6_NEW = S6_OLD + S6A
S10_OLD = ("    <p>The Idea Board described in Section 5 runs on a PlotNua service hosted on infrastructure provided by Cloudflare.</p>\n")
S10_NEW = ("    <p>Introduction and quote requests described in Section 6A are received by a PlotNua service hosted on infrastructure "
           "provided by Cloudflare and recorded in Airtable in their own table; PlotNua's internal notice of a new request is sent by "
           "the same email delivery service, Resend, under its data processing terms.</p>\n") + S10_OLD
S11_OLD = "      <li>taking steps at the visitor's request before entering into an arrangement; and</li>\n"
S11_NEW = ("      <li>for introduction and quote requests (Section 6A): steps taken at your request and legitimate interests in "
           "responding to enquiries; your consent to share your request with the supplier you chose; and, where a supplier "
           "reports an outcome, legitimate interests in checking referral fees;</li>\n") + S11_OLD
S12_OLD = ("    <p>Supplier enquiries are retained for as long as needed to pass them on, answer any follow-up, and keep a record of "
           "what was sent on your behalf.</p>\n")
S12_NEW = S12_OLD + ("    <p>Introduction and quote requests carry a deletion date 12 months after they are made and are deleted "
                     "automatically shortly after it, unless still active or needed as a legal or accounting record, as described "
                     "in Section 6A.</p>\n")
PAIRS = [(S2_OLD, S2_NEW), (S3_OLD, S3_NEW), (S6_OLD, S6_NEW), (S10_OLD, S10_NEW), (S11_OLD, S11_NEW), (S12_OLD, S12_NEW)]
PREV = ("PLOTNUA-HOST-ART-PRIVACY-V21",)      # V22 (PR #147) also carries V21 beneath it


def apply_v23(text: str) -> str:
    if MARKER in text:
        raise ValueError("V23 already applied")
    if not any(p in text for p in PREV):
        raise ValueError("V23 applies on top of V21 (or V22) only")
    for old, _ in PAIRS:
        if text.count(old) != 1:
            raise ValueError("V23 anchor not found exactly once: " + old.strip()[:70])
    for old, new in PAIRS:
        text = text.replace(old, new)
    return text


def without_v23(text: str) -> str:
    """The exact page beneath V23. A page without V23 passes through untouched; a page that carries the V23 marker but
    not exactly the governed V23 text raises."""
    if MARKER not in text:
        return text
    for _, new in PAIRS:
        if text.count(new) != 1:
            raise ValueError("privacy.html carries the V23 marker but not exactly the governed V23 text")
    out = text
    for old, new in reversed(PAIRS):
        out = out.replace(new, old)
    if MARKER in out or apply_v23(out) != text:
        raise ValueError("privacy.html V23 layer is not an exact, reversible edit")
    return out


if __name__ == "__main__":
    import pathlib, sys
    page = pathlib.Path(__file__).resolve().parent.parent / "privacy.html"
    if "--apply" not in sys.argv:
        sys.exit(__doc__)
    page.write_text(apply_v23(page.read_text(encoding="utf-8")), encoding="utf-8")
    print("privacy.html: V23 (homeowner introductions and quote requests) applied")
