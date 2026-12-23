"""PlotNua · Privacy Notice V22 layer (2026-12-PLOTART-OUTREACH-V22): business contacts and commercial outreach (PlotArt).
Founder approval in principle: 3 Dec 2026, 16:38 (consolidated compliance approval, Part C, with amendments).
NOT FOR RELEASE until the founder's explicit production approval. Prepared on a local branch; not pushed.
V22 is an EXACT, REVERSIBLE edit on V21:
  S8   Section 8: a new sub-section "Business contacts and commercial outreach (PlotArt)" (id="business-contacts"),
       after the V20 business-enquiries sub-section. It covers: what is kept; the sources; the purpose and lawful basis
       (legitimate interests; the ePrivacy condition, S.I. 336/2011 Reg 13; Article 6(1)(b) only where the person is or
       would be a party); AI assistance and Article 22; the right to object, with the basis for the minimal suppression
       record; recipients and transfers (cross-referenced to Section 10); and retention.
  S10  Section 10: two providers. Google Workspace (Gmail, Sheets, Drive) holds the outreach records. Anthropic (Claude)
       is the AI assistant, processing for PlotNua under its data processing addendum with the EU SCCs.
  S12  Section 12: one retention line (6 months unused; 12 months after the last contact; objections as long as needed).
  S5   Section 5: a sub-section "Correspondence with artists, suppliers, partners and enquirers" (id="correspondence"):
       artists and prospective artists, suppliers and commercial partners, business contacts in conversation, email and
       social-media enquirers; what is kept, sources, bases, where kept, AI assistance (cross-referenced), retention
       (the relationship-correspondence, outreach-correspondence and legal-commercial classes of ARCHIVE-APPROACH 7.1).
  S10  (revised 4 Dec 2026) one general AI-assistant paragraph: Anthropic Ireland, Limited as processor for business
       administration, no training, US processing through Anthropic, PBC under the DPA's SCCs.
  S11  the legitimate-interests line also covers running the business (correspondence and outreach, Sections 5 and 8).
  S12  a retention line for the correspondence sub-section.
  S8   "art hosting" removed from the outreach purposes (Living Gallery / Host Art retired, founder 3 Dec 2026 17:26).
  Founder approvals 4 Dec 2026: Anthropic Ireland correction; extension to all actual processing. NOT FOR RELEASE until
  the founder's production approval.
  S8b  (4 Dec 2026, founder decision D5) the Living Gallery / Host Art retirement wording is consolidated into V22, so
       there is one privacy-notice change, not two: the Host Art paragraph says the Living Gallery has closed and no
       longer accepts registrations. Existing records, their retention and deletion are unchanged.
  LBL  "Last updated: November 2026" becomes "December 2026" (an exact pair, reversible with the rest of V22; the
       V4/V5 label checks were already unable to read the current label before V22, so nothing they guarded is loosened).
without_v22() returns the exact page beneath V22
(privacy_v21_layer.without_v21 takes V22 off first).

    python3 atlas-tools/privacy_v22_layer.py --apply     write V22 into privacy.html (only with the founder's release approval)
"""
from __future__ import annotations

MARKER = "PLOTNUA-PLOTART-OUTREACH-PRIVACY-V22"
VERSION = "2026-12-PLOTART-OUTREACH-V22"

SUB = f"""    <!-- {MARKER} · PlotArt business contacts and commercial outreach, privacy notice {VERSION} -->
    <h3 class="pv5-sub" id="business-contacts">Business contacts and commercial outreach (PlotArt)</h3>
    <p>PlotArt contacts organisations, and people in their professional capacity, about art sourcing, commissions, art hire, sponsorship and partnerships. The controller for this information is Colin MacAulay, who runs PlotNua (see Section 1).</p>
    <p><strong>What we keep.</strong> The organisation's name and, where we contact a person, their name, job title or role, business email address and any business telephone number they publish; where we found these details; a short note of why PlotArt may be relevant to that organisation or role; the date and content of our emails; the outcome; and any objection.</p>
    <p><strong>Where it comes from.</strong> From the organisation's or the person's own website, professional directories (for example the RIAI register of practices), business profiles on professional or social media platforms, press coverage, or an introduction from a mutual contact. Our first email tells you which source we used.</p>
    <p><strong>Why we use it, and our legal basis.</strong> To introduce PlotArt's services where they relate to the organisation's business or to the person's professional role. We rely on our legitimate interests in developing PlotArt's business and the income of the artists we work with, which we have weighed against the interests of the people we contact. We send these emails only where the ePrivacy Regulations (S.I. No. 336 of 2011) allow: to an organisation that has not objected, or to a business address used for a person's professional role, about matters relating solely to that role. If you reply and we discuss a rental, sale or placement, the business enquiries paragraphs above apply. Where you are, or would be, a party to an agreement with us yourself (for example as a sole trader) and you ask us to take steps towards it, we also rely on taking those steps at your request; for people acting for an organisation, we continue to rely on our legitimate interests.</p>
    <p><strong>AI assistance.</strong> We use an AI assistant (Claude, provided by Anthropic) to research publicly available business information, prepare and send a single introductory email, and keep our outreach records, within rules we set and review. Any follow-up, and every substantive reply, is handled by a person. No decision that produces legal effects for you, or similarly significantly affects you, is made by automated means.</p>
    <p><strong>Your right to object.</strong> You can object at any time to our use of your details for direct marketing: reply to any of our emails or write to <a href="mailto:hello@plotnua.ie">hello@plotnua.ie</a>, and we will stop straight away. We then keep only your email address or organisation and the date of your objection, so that we do not contact you again. We keep that minimal record because we must respect your objection and have a legitimate interest in being able to show that we do.</p>
    <p><strong>Who sees it.</strong> Our email and outreach records are held in Google Workspace, and our AI assistant is provided by Anthropic; both act for PlotNua, as described in Section 10. We do not sell these details, and we do not share them with artists or anyone else without your agreement.</p>
    <p><strong>How long we keep it.</strong> Details we research but do not use are deleted within 6 months. If we contact you and you do not reply, or you are not interested, we delete your details 12 months after our last contact. If you reply and we discuss a rental, sale or placement, the records are kept as described in the paragraphs above. Objection records are kept for as long as needed to respect your objection. These periods apply to our email, our records and any copies we keep. You also have the rights described in Section 14, and you can complain to the Data Protection Commission (Section 15).</p>
"""
S8_OLD = ("    <p>These records are kept for 24 months after our last contact or, where an invoice was issued, until 31 December of "
          "the sixth year after it, as Irish tax law requires, and are then deleted.</p>\n")
S8_NEW = S8_OLD + SUB
CORR = f"""    <!-- privacy notice {VERSION} · correspondence with artists, suppliers, partners and enquirers -->
    <h3 class="pv5-sub" id="correspondence">Correspondence with artists, suppliers, partners and enquirers</h3>
    <p>This covers our correspondence outside the forms and registers described elsewhere in this notice: with artists and prospective artists (including when we ask whether an artist would like to be considered for PlotArt, or for permission to show or share their work); with PlotNua&rsquo;s suppliers and commercial partners (including businesses whose products or images appear on PlotNua); with business contacts once a conversation is under way; and with anyone who emails PlotNua or PlotArt or sends us a message on social media.</p>
    <p><strong>What we keep.</strong> Your name and the contact details you use or publish for your work or business; your messages and any attachments; and what we agree with you, such as which images may be used, where and until when, or the terms of a sale, rental, placement or partnership. Where we contact you first, we use details you publish for your work or business, and we tell you where we found them.</p>
    <p><strong>Why we use it, and our legal basis.</strong> To answer you, to make and keep a record of arrangements and permissions, and to run PlotNua&rsquo;s and PlotArt&rsquo;s business. We rely on our legitimate interests in doing so; on taking steps at your request before an agreement, or performing one, where you are a party yourself; and on our legal obligations, for example to keep accounting records. You can ask us at any time not to contact you again.</p>
    <p><strong>Where it is kept.</strong> In our email and working records in Google Workspace, and, for supplier records, in Airtable (Section 10). Messages you send us on Instagram or Facebook are also held by Meta under its own terms. Our AI assistant helps us handle this correspondence and these records, as described in Section 10; a person at PlotNua decides anything that matters to you.</p>
    <p><strong>How long we keep it.</strong> Correspondence that leads to no arrangement is deleted 12 months after our last contact. Correspondence that records an agreement or a permission we rely on is kept while it applies and for six years afterwards (for an image permission, six years after we last publish that image), so that what was agreed can be shown. Signed terms and invoices are kept for six years after the agreement ends or the transaction is completed, as Irish law requires. If you ask us not to contact you again, we keep only a minimal record so that we can respect that.</p>
"""
S5_OLD = ("    <p>Ideas waiting for review are deleted 90 days after they arrive if we have not decided on them. Ideas we decide "
          "not to publish, and ideas we remove from the board, are deleted 30 days after that decision. Published ideas stay "
          "on the board until we remove them. To ask us to remove or delete your idea at any time, email "
          "<a href=\"mailto:hello@plotnua.ie\">hello@plotnua.ie</a> with your reference number; we will take it off the "
          "board and delete it.</p>\n")
S5_NEW = S5_OLD + CORR
S10_OLD = ("    <p>That email delivery service, Resend, is based in the United States. Resend states that it is certified under the "
           "EU-U.S. Data Privacy Framework, and its Data Processing Addendum includes the EU Standard Contractual Clauses for "
           "transfers from the European Economic Area. Cloudflare's safeguards are described in Section 7.</p>\n")
S10_NEW = S10_OLD + (
    "    <p>The business contact and outreach records described in Section 8 are kept in Google Workspace (Gmail, Google Sheets "
    "and Google Drive). Google may process this information outside the European Economic Area; where it does, it relies on "
    "the safeguards in its data processing terms, including the EU&ndash;US Data Privacy Framework and standard contractual "
    "clauses.</p>\n"
    "    <p>PlotNua uses an AI assistant, Claude, provided by Anthropic Ireland, Limited, for business administration: "
    "researching publicly available business information, drafting and sorting correspondence, keeping records and preparing "
    "reports. This includes PlotArt's outreach (Section 8) and the correspondence described in Section 5. Anthropic "
    "processes this information only on our instructions, as our processor under its Data Processing Addendum, and does not "
    "use it to train its models. Anthropic may process it in the United States, including through its affiliate Anthropic, "
    "PBC; the addendum includes the EU Standard Contractual Clauses for transfers from the European Economic Area.</p>\n")
S12_OLD = ("    <p>PlotArt business enquiries, rentals and placements are kept for 24 months after the last contact or, where an "
           "invoice was issued, until 31 December of the sixth year after it, as described in Section 8.</p>\n")
S12_NEW = S12_OLD + (
    "    <p>PlotArt business contact and outreach records: details researched but not used are deleted within 6 months; "
    "details of people we contacted who did not reply or were not interested are deleted 12 months after our last contact; "
    "objection records are kept for as long as needed to respect the objection, as described in Section 8.</p>\n"
    "    <p>Correspondence with artists, suppliers, partners and enquirers: 12 months after our last contact where no "
    "arrangement follows; while an agreement or permission applies and for six years afterwards (image permissions: six "
    "years after the image was last published); signed terms and invoices for six years after the agreement ends or the "
    "transaction is completed, as described in Section 5.</p>\n")
S11_OLD = "      <li>legitimate interests in operating and improving the website;</li>\n"
S11_NEW = ("      <li>legitimate interests in operating and improving the website, and in running PlotNua&rsquo;s and PlotArt&rsquo;s "
           "business, including the correspondence and outreach described in Sections 5 and 8;</li>\n")
LABEL_OLD = '    <p class="policy-updated">Last updated: November 2026</p>\n'
LABEL_NEW = '    <p class="policy-updated">Last updated: December 2026</p>\n'
HOSTART_OLD = ("PlotArt's Living Gallery invites homeowners to become Art Hosts through this register. If you join under "
               "this version of the notice,")
HOSTART_NEW = ("PlotArt's Living Gallery, which invited homeowners to become Art Hosts through this register, has closed and "
               "no longer accepts registrations. If you joined under this version of the notice,")
PAIRS = [(S5_OLD, S5_NEW), (S8_OLD, S8_NEW), (HOSTART_OLD, HOSTART_NEW), (S10_OLD, S10_NEW), (S11_OLD, S11_NEW), (S12_OLD, S12_NEW), (LABEL_OLD, LABEL_NEW)]


def apply_v22(text: str) -> str:
    if MARKER in text:
        raise ValueError("V22 already applied")
    if "PLOTNUA-HOST-ART-PRIVACY-V21" not in text:
        raise ValueError("V22 applies on top of V21 only")
    for old, _ in PAIRS:
        if text.count(old) != 1:
            raise ValueError("V22 anchor not found exactly once: " + old.strip()[:70])
    for old, new in PAIRS:
        text = text.replace(old, new)
    return text


def without_v22(text: str) -> str:
    """The exact page beneath V22. A page without V22 passes through untouched; a page that carries the V22 marker but
    not exactly the governed V22 text raises."""
    if MARKER not in text:
        return text
    for _, new in PAIRS:
        if text.count(new) != 1:
            raise ValueError("privacy.html carries the V22 marker but not exactly the governed V22 text")
    out = text
    for old, new in reversed(PAIRS):
        out = out.replace(new, old)
    if MARKER in out or apply_v22(out) != text:
        raise ValueError("privacy.html V22 layer is not an exact, reversible edit")
    return out


if __name__ == "__main__":
    import pathlib, sys
    page = pathlib.Path(__file__).resolve().parent.parent / "privacy.html"
    if "--apply" not in sys.argv:
        sys.exit(__doc__)
    page.write_text(apply_v22(page.read_text(encoding="utf-8")), encoding="utf-8")
    print("privacy.html: V22 (PlotArt business contacts and commercial outreach) applied")
