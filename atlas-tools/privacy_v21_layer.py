"""PlotNua · Privacy Notice V21 layer (2026-11-HOST-ART-V21): Host Art and the Art Space Register (founder approval in
principle of the wording, 28 Nov 2026). V21 is an EXACT, REVERSIBLE edit on V20:
  S8a  Section 8, Art Space Register: joining no longer says there is no matching at all; it says nothing is arranged
       without the homeowner and the artist agreeing first.
  S8b  Section 8: a new paragraph "Host Art and PlotArt Studio" (id="host-art"): what is copied to PlotArt Studio (first
       name, email, county and the register reference only), why (to arrange a possible placement and keep one record),
       the lawful basis (the same consent), who can see it, the service provider (Cloudflare), retention (12 months after
       the last contact, deleted with the register record), the right to withdraw, and that earlier registrations are
       not copied.
  S8c  Section 8: an email address is shared with an artist only for a placement the homeowner agrees to.
  S12  Section 12: one retention line for the Studio copy.
  (Amended 29 Nov 2026, before forwarding was switched on: no re-copying after deletion; encrypted backups and recovery
  history up to 90 days.)
The "Last updated" label is governed by the V4/V5 verifiers. without_v21() returns the exact page beneath V21
(privacy_v20_layer.without_v20 takes V21 off first; without_v21 takes V22 off first).

    python3 atlas-tools/privacy_v21_layer.py --apply     write V21 into privacy.html (with the founder's release approval)
"""
from __future__ import annotations

MARKER = "PLOTNUA-HOST-ART-PRIVACY-V21"
VERSION = "2026-11-HOST-ART-V21"

S8A_OLD = ("Joining is voluntary. PlotNua is not introducing homeowners to artists, there is no matching or booking service, "
           "no payment is offered, and joining the register does not arrange anything.</p>\n")
S8A_NEW = ("Joining is voluntary. No payment is offered, and joining the register does not arrange anything: any placement of an "
           "artist's work in your home would be discussed with you individually, and agreed with you and the artist, before "
           "anything happens.</p>\n")
S8B_OLD = ("    <p>We use this information to contact you about the Open Your Home to Art pilot, for example to ask a few questions "
           "about what you would consider, or to let you know if the pilot develops. We rely on your consent, which you give by "
           "ticking the box when you join. You can withdraw it at any time.</p>\n")
SUB = f"""    <!-- {MARKER} · Host Art and the Art Space Register, privacy notice {VERSION} -->
    <p id="host-art"><strong>Host Art and PlotArt Studio.</strong> PlotArt's Living Gallery invites homeowners to become Art Hosts through this register. If you join under this version of the notice, your first name, email address and county, and the register's reference for your record, are also recorded in PlotArt Studio, the private system in which PlotNua manages hosting, rental and sales enquiries, so that we can contact you about a possible placement and keep a single record of it. Nothing else from your registration is copied: not your answers about what you would consider, your note or your Property Check. We rely on the same consent, and withdrawing it removes the Studio record too. The Studio record is accessible only to the person at PlotNua who manages hosting enquiries and, where necessary to operate it, to Cloudflare, which hosts PlotArt Studio and its database (see the transfer information below). It is kept for no longer than 12 months after our last contact with you, and it is deleted when your register record is deleted; a deleted or withdrawn registration is never copied again. A deleted Studio record can remain for up to 90 days in PlotArt Studio's encrypted backups and in our database provider's recovery history, which are kept only to recover the system; if we ever had to restore from one, we would delete such records again. Registrations made before this version of the notice are not copied.</p>
"""
S8B_NEW = S8B_OLD + SUB
S8C_OLD = ("Your email address would only be shared with another person if you agreed to a specific arrangement, and no such "
           "arrangements are available.")
S8C_NEW = ("Your email address would only be shared with another person, such as an artist, if you agreed to a specific "
           "placement.")
S12_OLD = "    <p>Art Space Register records are kept for a maximum of 12 months, as described in Section 8.</p>\n"
S12_NEW = S12_OLD + ("    <p>The copy of an Art Space Register registration in PlotArt Studio (Host Art) is kept for no longer than "
                     "12 months after our last contact, and is deleted with the register record, as described in Section 8.</p>\n")
PAIRS = [(S8A_OLD, S8A_NEW), (S8B_OLD, S8B_NEW), (S8C_OLD, S8C_NEW), (S12_OLD, S12_NEW)]
PREV = "PLOTNUA-PLOTART-COMMERCIAL-PRIVACY-V20"


def apply_v21(text: str) -> str:
    if MARKER in text:
        raise ValueError("V21 already applied")
    if PREV not in text:
        raise ValueError("V21 applies on top of V20 only")
    for old, _ in PAIRS:
        if text.count(old) != 1:
            raise ValueError("V21 anchor not found exactly once: " + old.strip()[:70])
    for old, new in PAIRS:
        text = text.replace(old, new)
    return text


def without_v21(text: str) -> str:
    """The exact page beneath V21. A page without V21 passes through untouched; a page that carries the V21 marker but
    not exactly the governed V21 text raises."""
    from privacy_v22_layer import without_v22       # V22 (business contacts and outreach, Dec 2026) sits on top of V21: take it off first
    text = without_v22(text)
    if MARKER not in text:
        return text
    for _, new in PAIRS:
        if text.count(new) != 1:
            raise ValueError("privacy.html carries the V21 marker but not exactly the governed V21 text")
    out = text
    for old, new in reversed(PAIRS):
        out = out.replace(new, old)
    if MARKER in out or apply_v21(out) != text:
        raise ValueError("privacy.html V21 layer is not an exact, reversible edit")
    return out


if __name__ == "__main__":
    import pathlib, sys
    page = pathlib.Path(__file__).resolve().parent.parent / "privacy.html"
    if "--apply" not in sys.argv:
        sys.exit(__doc__)
    page.write_text(apply_v21(page.read_text(encoding="utf-8")), encoding="utf-8")
    print("privacy.html: V21 (Host Art and the Art Space Register) applied")
