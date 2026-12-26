#!/usr/bin/env python3
"""
PlotNua — Garden Room Match Qualification v1 (DRY RUN).

Reads every Garden Room in Atlas and classifies it into one of four states, so
the Match Engine can rank on evidence instead of on a certification flag that
no product has ever held.

    ELIGIBLE — HIGH CONFIDENCE
    ELIGIBLE — WITH CAVEAT
    ELIGIBLE — LIMITED EVIDENCE
    EXCLUDED — HARD BLOCKER

THE ONE RULE EVERYTHING ELSE SERVES: UNKNOWN IS NEVER FALSE.

    Missing evidence lowers confidence. It never excludes. A product is hard-
    excluded only where evidence positively establishes a reason it cannot be
    recommended — never where evidence is simply absent.

    This is why the previous universe is obsolete: recommendation-universe-v1
    withheld 199 of 239 products because Irish availability was UNKNOWN. That
    turned absence of evidence into a verdict.

WHAT THIS SCRIPT DOES NOT DO
    No Airtable writes of any kind. No Standards field. No certification. No
    touching of recommendation-universe-v1.json, atlas-match-pool.json or
    atlas-recognition-pool.json. In dry-run mode (the default) it writes only
    to an output directory you name, never to a production path.

WHY IRISH AVAILABILITY IS PARSED FROM TEXT, AND WHY THAT IS FLAGGED
    The schema provides Product Feature Values.Confirmation State as a genuine
    four-state field (Yes / Yes - Conditional / No / Unknown), and its own
    description says the engine must NOT treat Unknown as No. Measured against
    live Atlas on 3 September 2026, that field is unpopulated on the Irish
    Availability rows sampled; the evidence is carried in Value Text as prose
    with an uppercase classifier lead, e.g.

        "AVAILABLE ACROSS IRELAND. Irish manufacturer, Dundalk…"
        "AVAILABILITY UNKNOWN. No supplier-attributable delivery coverage…"
        "REPUBLIC OF IRELAND UNCONFIRMED. Estonian manufacturer…"

    ORDER OF EVIDENCE (revised by the 3 September diagnostic). A POSITIVE
    Confirmation State is decisive. Otherwise Value Text is read first, and a
    legacy negative Confirmation State is honoured only where the text
    explicitly establishes that the Republic cannot be served. Reading the
    legacy flag first is what produced the incoherence the diagnostic found:
    six products hard-excluded on a populated checkbox while ~48 carrying the
    same UK-ONLY prose stayed eligible because theirs was blank.

    Any lead phrase not in the vocabulary below resolves to UNKNOWN — never to
    unavailable — and is counted in unclassifiedIrishAvailabilityCount so the
    blind spot is visible rather than silent. UK-only coverage resolves to
    UNKNOWN carrying `noPublishedIrishRoute`. Fixing the underlying field is
    Atlas work, not qualification work, and is reported rather than papered
    over.

Standard library only, matching .github/scripts/atlas_stats.py.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from contact_redaction import redact as redact_contacts, redact_tree  # noqa: E402
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from atlas_common import (  # noqa: F401  — extracted verbatim, see atlas_common.py
    BASE_ID, T_PRODUCTS, T_PRICING, T_AVAIL, T_FEATVALS, T_FEATURES, T_ORGS,
    API, PAGE_SIZE, RETRIES,
    IE_CONFIRMED, IE_UNAVAILABLE, IE_UNKNOWN, IE_NO_PUBLISHED_ROUTE,
    INTERNAL_LEAD_PHRASES,
    redact, fail, fetch_all, cell, links, txt, homeowner_text,
    classify_irish_availability, supplier_price_deadlines,
)

# ── Atlas addressing ─────────────────────────────────────────────────────────
# The base id is an identifier, not a credential: useless without a token.
# BASE_ID — moved to atlas_common.py (Gate S1 extraction).

# T_PRODUCTS — moved to atlas_common.py (Gate S1 extraction).
# T_PRICING — moved to atlas_common.py (Gate S1 extraction).
# T_AVAIL — moved to atlas_common.py (Gate S1 extraction).
# T_FEATVALS — moved to atlas_common.py (Gate S1 extraction).
# T_FEATURES — moved to atlas_common.py (Gate S1 extraction).
# T_ORGS — moved to atlas_common.py (Gate S1 extraction).

GARDEN_ROOMS = "Garden Rooms"
RULE_VERSION = "garden-room-qualification-v1"
GOVERNED_CONTRACT_VERSION = "garden-room-price-contract-v1"
SCHEMA       = "plotnua.garden-room-recommendation-universe"
# PHASE 6D — the artefact must describe the path that produced it. The
# refresh workflow IS the production candidate path, but every artefact it
# produced said version "1.0.0-dryrun" / dryRun true, because both were
# hardcoded. The flag below is explicit and defaults to the safe value, so
# the preview path is unchanged and only a caller that says so is production.
VERSION_PREVIEW    = "1.0.0-dryrun"
VERSION_CANDIDATE  = "1.0.0-candidate"
VERSION      = VERSION_PREVIEW

# API — moved to atlas_common.py (Gate S1 extraction).
# PAGE_SIZE — moved to atlas_common.py (Gate S1 extraction).
# RETRIES — moved to atlas_common.py (Gate S1 extraction).

# ── the exact fields read, declared explicitly ───────────────────────────────
# Nothing is read that is not named here. "    Sources" carries leading spaces
# in Atlas; that is the real field name, not a typo.
PRODUCT_FIELDS = [
    "Product Name", "Product Code", "Product Type", "Product Category",
    "Status", "Verification Status", "Organisation", "Brand", "Product URL",
    "Description", "Notes", "Standards", "    Sources",
    "Atlas Product Certification Audit v1", "Results Eligibility v1",
    "Artist's Studio Match Status",
]
PRICING_FIELDS = [
    "Product", "Base Price", "Price From", "Price To", "Currency",
    "Price Type", "Price Includes VAT", "Status", "Primary Price",
    "Evidence Scope", "Known Exclusions", "Last Price Check",
]
AVAIL_FIELDS = [
    "Product", "Availability", "Status", "Evidence Scope",
    "Availability URL", "Notes",
]
FEATVAL_FIELDS = [
    "Product", "Feature", "Value Text", "Value Number", "Unit",
    "Value Boolean", "Confirmation State", "Evidence Scope", "Status",
]
FEATURE_FIELDS = ["Feature Name", "Feature Code", "Feature Group", "Data Type"]

# Features whose values the universe carries forward for ranking. Matched on
# lowercased name, because Atlas holds near-duplicates ("Irish availability"
# FEAT-0021 and "Irish Availability" FEA-025 both exist and both are read).
# ---- ISSUE 005 PIECE D4b — THE DETAIL EVIDENCE CONTRACT --------------------
# Long-form Atlas evidence a homeowner reads only AFTER opening Product Detail.
# It is emitted into garden-room-detail-evidence-v1.json and fetched lazily, so
# it never enters the file every visitor downloads.
#
# THIS MAP IS THE EXTENSION POINT. Planning Considerations, Best For, Strengths
# and Typical Homeowner are expected to join it later; adding one is a single
# line here and needs no change to the file shape, the validator or the reader.
# D4b DELIBERATELY ADDS NONE OF THEM.
DETAIL_FEATURES_WANTED = {
    "considerations":          "considerations",
    # ---- ISSUE 005 PIECE E2 — the remaining Decision Intelligence layer -----
    # Measured across all 2,327 records this Piece. Every one is CARRIED here;
    # what the homeowner is shown is decided in the page, per category, on the
    # evidence below. Nothing is discarded, so a later presentation decision
    # needs no generator change.
    #
    #                          records   HOMEOWNER IMPLICATION:   presentable?
    #   Planning Considerations   467          451  (96.6%)        yes
    #   Best For                  465          352  (75.7%)        yes
    #   Alternatives              465          298  (64.1%)        yes, as evidence
    #   Typical Homeowner         465            0   (0.0%)        only NOT FOR: / NOT THIS BUYER:
    #   Strengths                 465           36   (7.7%)        NO — carried, withheld
    "planning considerations": "planningConsiderations",
    "best for":                "bestFor",
    "strengths":               "strengths",
    "typical homeowner":       "typicalHomeowner",
    "alternatives":            "alternatives",
}

# ISSUE 005 PIECE E2 — ONE PARTITION PER CATEGORY, PLUS PROVENANCE.
# A homeowner reading a Consideration must not download Alternatives to do it.
# Six small files, never 490: the brief's explicit ceiling. The index below is
# what the runtime reads to learn which partitions exist, so the page never
# guesses a filename and a category can be added or removed without a page
# change.
DETAIL_PARTITION_PREFIX = "garden-room-detail-"
DETAIL_PARTITION_SUFFIX = "-v1.json"
DETAIL_INDEX_FILE = "garden-room-detail-index-v1.json"
# Reserved, not implemented in E2: "suppliers" needs an Organisations field-name
# forensic before anything can be exported without guessing. The slot exists so
# that adding it later is an entry here, not an architecture change.
DETAIL_PROVENANCE_KEY = "sources"

# ISSUE 005 PIECE E2a — THE SUPPLIER EVIDENCE CONTRACT.
#
# Keyed by CANONICAL ORGANISATION RECORD ID, in its own partition. 188 supplier
# objects, not one duplicated across each of its ~30 products. Products already
# carry `organisationEvidence: [{id, name}]`, so the join is by id and needs no
# fuzzy supplier matching and no invented identity.
#
# Each entry is a label read out of `Headquarters`, exactly. A label absent from
# this map is a label the homeowner cannot see, which is how CONTACT: stays out.
DETAIL_SUPPLIER_KEY = "suppliers"

# ISSUE 007 — SUPPLIER OPERATIONS EVIDENCE. Certified by a person, recorded in
# a generator-side input file, never published as its own artefact and never
# read back from Airtable. Order is the contract order; unknown keys are
# ignored here and refused by the validator.
SUPPLIER_OPS_KEYS = (
    "installationType", "installationStatus",
    "installationSourceUrl", "installationCheckedAt",
    "roiDelivery", "roiInstallCoverage", "deliveryStatus",
    "deliverySourceUrl", "deliveryCheckedAt",
)
SUPPLIER_OPS_FILE = Path(__file__).with_name("supplier-operations-evidence-v1.json")
try:
    SUPPLIER_OPS_EVIDENCE = json.loads(
        SUPPLIER_OPS_FILE.read_text(encoding="utf-8")).get("organisations", {})
except FileNotFoundError:
    # Absent is a valid state: the partition simply carries prose only, exactly
    # as it did before Issue 007. A missing certification file must never fail
    # the whole universe run.
    SUPPLIER_OPS_EVIDENCE = {}
SUPPLIER_LABELS = {
    # exported key          Headquarters label        coverage /188
    "contractingEntity":    "LEGAL ENTITY",         #   51   27.1%
    "installationModel":    "INSTALLATION COVERAGE",#  179   95.2%
    "irishPresence":        "IRISH PRESENCE",       #  179   95.2%
    "deliveryCoverage":     "DELIVERY COVERAGE",    #  measured at runtime
    "manufacturingLocation":"MANUFACTURING LOCATION",
    "jurisdiction":         "JURISDICTION",
    "evidenceTier":         "EVIDENCE TIER",
    "evidenceScope":        "EVIDENCE SCOPE",
}
# Read but NEVER exported. Named so the refusal is explicit rather than an
# accident of omission.
SUPPLIER_LABELS_WITHHELD = {
    "CONTACT",           # personal contact data — phone numbers, email addresses
    "GPS COORDINATES",   # Most Local is frozen; no distance claim in E2
}

# ISSUE 005 PIECE E2.2 — A CORRECT LABEL CAN STILL CARRY PERSONAL DATA.
#
# The first real supplier artefact was refused by the validator:
#   recUnzSlV4tszVzg6.locality.irishPresence: personal contact data '+353 ...'
# The record was Ecohouse Building Systems, whose IRISH PRESENCE segment reads
# "Full — Irish premises with Eircode, Irish landline +353 ..., euro pricing
# ... business hours". The field, the label and the selection were all correct;
# the VALUE carried a landline as corroboration, and SUPPLIER_LABELS_WITHHELD
# only ever inspected a segment's HEAD.
#
# This pattern is byte-identical to SUPPLIER_PERSONAL in
# validate_garden_room_detail_evidence.py, deliberately: the producer must
# decline exactly what the gate would refuse, so the two cannot drift. The
# validator is untouched and remains the backstop.
SUPPLIER_PERSONAL_RE = re.compile(
    r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"      # email
    r"|(?:\+\d[\d ()-]{7,})"                                # international phone
    r"|(?<![\w.,-])0\d{1,4}[ -]\d{3,4}(?:[ -]\d{3,4})?(?!\d)"  # national phone, e.g. 087 123 4567 (27 Nov 2026)
)


def supplier_segment(text: str, label: str):
    """One labelled segment of a pipe-delimited Atlas locality record.

    `Headquarters` is `LABEL: value | LABEL: value | ...`. Splitting on the
    pipe and matching the label exactly is deterministic: no regex over prose,
    no inference about where a value starts or stops, and a malformed record
    yields nothing rather than something wrong.
    """
    if not text:
        return None
    for part in str(text).split("|"):
        part = part.strip()
        head, sep, value = part.partition(":")
        if not sep:
            continue
        head = head.strip().upper()
        if head in SUPPLIER_LABELS_WITHHELD:
            continue
        if head != label:
            continue
        value = value.strip()
        if not value:
            return None
        # An evidenced absence is a FACT and is kept: "None published" is a
        # finding. UNKNOWN is not, and is dropped rather than asserted.
        if value.lower() in ("unknown", "not established", "n/a", "tbc"):
            return None
        # ISSUE 005 PIECE E2.2 — the value-level refusal.
        #
        # The WHOLE segment goes, not the offending characters. Stripping the
        # number and keeping the remainder would mean deciding where the
        # evidence stops and the personal data starts, which is exactly the
        # derivation this programme refuses — and the brief forbids it by name.
        #
        # The cost is real and is accepted: Ecohouse, the organisation with the
        # strongest Irish evidence in the base, now exports irishPresence null
        # because its evidence cites a landline. A null here means "Atlas holds
        # this but it is not exportable in its present form", NOT "no Irish
        # presence". UNKNOWN is not FALSE.
        # 27 Nov 2026 (founder direction): the number or address is withheld, the evidence is kept
        # (contact_redaction.py); dropping the whole segment lost useful supplier information.
        return redact_contacts(value)
    return None

FEATURES_WANTED = {
    "irish availability":      "irishAvailability",
    "internal floor area":     "floorArea",
    "floor area":              "floorArea",
    "window glazing":          "glazing",
    "insulation status":       "insulation",
    "insulation":              "insulation",
    "year-round insulation":   "insulationRating",
    "construction system":     "construction",
    "construction material":   "construction",
    "external finish":         "cladding",
    "country of manufacture":  "countryOfManufacture",
    "design language":         "designLanguage",
    "installation model":      "installationModel",
    "measurement basis":       "measurementBasis",
    # ---- ISSUE 005 PIECE D3 — THE FIRST CONTROLLED WIDENING ----------------
    # Three categories, measured in Airtable and restricted to the 490 Garden
    # Rooms: 795 feature values between them. Each already exists in Atlas and
    # already follows the researcher convention C-C3 reads.
    #
    # "warranty status" is DELIBERATELY ABSENT. D1 established it as an older
    # overlapping vocabulary saying the same thing as "warranty" — Shomera
    # carries both, both stating 10 years structural and 20 on the roof. The
    # brief forbids exposing both, so only the current one is carried.
    "electrical included":     "electricalIncluded",
    # PHASE 6C — the two remaining commercial-basis axes. Carried as EVIDENCE
    # only. Their value vocabularies have NOT been measured, so nothing
    # classifies them yet and both axes stay UNKNOWN. Measuring them from real
    # generated output is the next phase's work, not a guess made here.
    "delivery basis":          "deliveryBasis",
    "foundation / base requirement": "foundationBaseRequirement",
    "warranty":                "warranty",
    "external dimensions":     "externalDimensions",
}

# ── Irish availability vocabulary ────────────────────────────────────────────
# Deterministic, ordered, and deliberately asymmetric: the "unavailable"
# vocabulary must be an explicit statement that the product cannot be had in
# the Republic. Everything unrecognised is UNKNOWN.
# IE_CONFIRMED — moved to atlas_common.py (Gate S1 extraction).
# IE_UNAVAILABLE — moved to atlas_common.py (Gate S1 extraction).
# IE_UNKNOWN — moved to atlas_common.py (Gate S1 extraction).

# FIX 2 — NO PUBLISHED IRISH ROUTE.
# The supplier's published delivery evidence covers the UK only. Atlas itself
# draws this distinction: on Quick-Garden it reasons that a supplier which
# "does not exclude Ireland, it simply says nothing about it" is UNCONFIRMED
# rather than restricted. UK ONLY goes further than silence — it is a
# published coverage boundary — but it still does not establish that an Irish
# homeowner could never obtain the product.
#
# So this is NOT a hard blocker and NOT `unavailable`. It resolves to UNKNOWN
# carrying an explicit signal, which keeps the product eligible while making
# High Confidence unreachable for it.
# IE_NO_PUBLISHED_ROUTE — moved to atlas_common.py (Gate S1 extraction).

# A contradiction is only a hard blocker when Atlas has RECORDED one. These are
# the recorded markers; nothing is inferred from ordinary prose.
CONTRADICTION_MARKERS = (
    "UNRESOLVED CONTRADICTION",
    "CONTRADICTION UNRESOLVED",
    "DATA CONFLICT",
    "CONFLICTING EVIDENCE",
)
CONTRADICTION_STATUSES = ("Contradicted", "Conflict", "Disputed")

# ISSUE 005 PIECE E3a — THE CATEGORY-INTEGRITY EXCLUSION CONTRACT.
#
# CLOSED. Two literal phrases, measured across the complete Feature Value base
# as the only text that means "keep this out of garden-room recommendations"
# and never means anything else: 6 records, 3 products, 0 false positives.
#
# Adding a phrase here changes what PlotNua recommends. It is a founder
# decision with its own forensic, never a convenience.
CATEGORY_EXCLUSION_PHRASES = (
    "must be excluded from garden-room recommendations",
    "must never surface in a garden-room comparison",
)
# Deliberately NOT triggers — each has a MEASURED false-positive rate:
#   DO NOT RANK (391)  NOT A GARDEN ROOM (22)  CATEGORY INTEGRITY (7)
#   CATEGORY ISSUE     excluded from (65)      should never (1)
# Nor product name, product type, supplier, or category-adjacent vocabulary.

_WS = re.compile(r"\s+")


def _normalise(s: str) -> str:
    """Lower-case with runs of whitespace collapsed to one space.

    A line break or a double space inside the phrase must not defeat the
    match, and the phrase must read the same however it was typed. Nothing
    else is altered: no punctuation stripping, no stemming, no fuzziness.
    """
    return _WS.sub(" ", str(s or "")).strip().lower()


def category_exclusion(feat_rows):
    """The Atlas adjudication that this product must not be recommended.

    Returns (phrase, record_id) for the first Feature Value carrying one of
    the closed phrases, else None. Reads only `feat_rows` — the product's
    Feature Values, ALREADY LOADED for this product by main(); no extra
    Airtable call, and the canonical product id is the join.
    """
    for r in feat_rows or []:
        hay = _normalise(cell(r, "Value Text"))
        if not hay:
            continue
        for phrase in CATEGORY_EXCLUSION_PHRASES:
            if phrase in hay:
                return phrase, r.get("id")
    return None

PRICE_VERIFIED_STATUSES = ("Verified",)

# QUALIFICATION v2 — PRICE AXIS. Published "priced by quotation" markers.
# Matched lower-cased and exactly: a marker must be the whole field value, so
# no free-text note can be read as a commercial state. Absence of a marker is
# never quote-only — it is `missing`.
QUOTE_ONLY_MARKERS = (
    "custom quote", "quote only", "quote-only", "on application",
    "price on application", "poa", "quotation", "by quotation",
)

# QUALIFICATION v2 — EXPORT HYGIENE. Homeowner-facing evidence text must not
# carry internal directives, governance/debt commentary or raw record IDs.
# A sentence is dropped only when it OPENS with one of these internal lead
# phrases; ordinary evidence sentences that merely mention a word are kept.
# INTERNAL_LEAD_PHRASES — moved to atlas_common.py (Gate S1 extraction).
# _REC_ID_RE — moved to atlas_common.py (Gate S1 extraction).


# redact — moved to atlas_common.py (Gate S1 extraction).


# fail — moved to atlas_common.py (Gate S1 extraction).


# ── Airtable, read-only ──────────────────────────────────────────────────────
# fetch_all — moved to atlas_common.py (Gate S1 extraction).


# cell — moved to atlas_common.py (Gate S1 extraction).


# links — moved to atlas_common.py (Gate S1 extraction).


# txt — moved to atlas_common.py (Gate S1 extraction).


# homeowner_text — moved to atlas_common.py (Gate S1 extraction).


# ── the Match-compatible contract ───────────────────────────────────────────
# BRIDGE PIECE 1. These build the flat view your-plot.html reads. They add;
# they never replace. Every one of them returns None rather than a guess.

# Units Atlas may record a floor area in. Only these are square metres, and a
# number carrying any other unit is NOT emitted as floorAreaM2 — publishing a
# cm² figure as m² would be a wrong number, which is worse than no number.
M2_UNITS = ("m2", "m²", "sqm", "sq m", "square metres", "square meters")


def feature_text(features: dict, key: str):
    v = (features or {}).get(key)
    return (v or {}).get("text") or None


def feature_m2(features: dict, key: str):
    """A floor area in square metres, or None. Unit-checked, never assumed."""
    v = (features or {}).get(key) or {}
    n = v.get("number")
    if not isinstance(n, (int, float)) or isinstance(n, bool):
        return None
    unit = txt(v.get("unit")).lower()
    if unit and unit not in M2_UNITS:
        return None                      # a real number in the wrong unit
    return n


def match_price(price_rec):
    """(numeric price or None, currency, basis).

    Base Price first, then Price From. Structured evidence only: no prose is
    parsed, nothing is inferred, and an unknown price is None — never 0."""
    if not price_rec:
        return None, None, None
    for field in ("Base Price", "Price From"):
        v = cell(price_rec, field)
        # ATLAS 487 BATCH 2 PIECE 1 (2A) — the docstring above always claimed
        # "an unknown price is None -- never 0", but nothing enforced it: 0 is
        # a number, so `isinstance(v, (int, float))` passed it straight through
        # and eight Draft/Custom Quote placeholder records became a runtime
        # price of 0. That scored in-band for "under 10k" and rendered as
        # "€0" in the Results hero. A governed zero (or a negative) is a
        # record that was never filled in, not a price. The record itself is
        # still emitted in priceEvidence below, unchanged, so Product Detail
        # can still say that Atlas holds an empty price record.
        if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0:
            return v, cell(price_rec, "Currency"), cell(price_rec, "Status")
    return None, cell(price_rec, "Currency"), cell(price_rec, "Status")


# ── PHASE 6C — THE GOVERNED PRICE CONTRACT ──────────────────────────────────
#
# WHY priceStatus EXISTS. match_price() returns cell(rec, "Status") as its
# third value, and the emit block has always assigned that to `priceBasis`.
# So `priceBasis` has never carried a commercial basis of supply: it carries
# the Airtable price record's VERIFICATION STATUS (Verified, Partially
# Verified, Draft, Researching, Active, Archived). your-plot.html reads it 19
# times and already treats it correctly as a status -- comparePriceEvidenceState()
# maps it to the three-state "Transparent Pricing" surface. The defect is the
# NAME, not the runtime behaviour. `priceStatus` is the truthful name; the old
# key is retained, unchanged, as a deprecated alias so no live reader breaks.
# A commercial basis claim must never be generated from it.
#
# THE ERECTION AXIS IS DERIVED FROM A CLOSED, MEASURED VOCABULARY. Atlas holds
# no erection/siteWorks/delivery fields. It does hold "Installation Model",
# whose values open with a governed lead phrase -- the same convention
# classify_irish_availability() already classifies on. Measured over the 573
# eligible products in run 37460970253: 428 carry the feature and the lead
# phrases form a CLOSED set of exactly 8. Anything outside it is UNKNOWN.
INSTALL_LEAD_ERECTION = {
    "TURNKEY INSTALLATION INCLUDED":        "INCLUDED",   # 144
    "INSTALLED / ASSEMBLED INCLUDED":       "INCLUDED",   #   8
    "SUPPLY AND FIT":                       "INCLUDED",   #   4
    "DIY KIT ONLY":                         "EXCLUDED",   #  67
    "INSTALLATION AVAILABLE (OPTIONAL)":    "EXCLUDED",   #  22  optional => not in the standard price
    "DIY OR INSTALLED":                     "UNKNOWN",    # 155  both offered; which the price covers is not stated
    "INSTALLATION UNKNOWN":                 "UNKNOWN",    #  26
    "MANUFACTURER-SUPPORTED ASSEMBLY, WINDOWS AND WIRING": "UNKNOWN",  # 2  support is not erection
}


def install_lead_phrase(text):
    """The governed lead token, or None. Never a substring search over prose:
    only the span before the first terminator is considered."""
    if not text:
        return None
    import re as _re
    head = _re.split(r"[.\u2014\u2013:;]", str(text))[0]
    head = " ".join(head.strip().upper().split())
    return head or None


def derive_basis_class(ax):
    """Phase 4 taxonomy. A pure function of the three axes, order significant."""
    e, d, s = ax.get("erection"), ax.get("delivery"), ax.get("siteWorks")
    if e == "EXCLUDED" and d == "EXCLUDED":   return "EX_WORKS"
    if e == "INCLUDED" and s == "INCLUDED":   return "ERECTED_WITH_SERVICES"
    if e == "INCLUDED" and s == "EXCLUDED":   return "ERECTED_SERVICES_EXCLUDED"
    if e == "INCLUDED":                       return "ERECTED_SERVICES_UNKNOWN"
    if e == "EXCLUDED" and d == "INCLUDED":   return "DELIVERED_SHELL"
    if e == "EXCLUDED":                       return "KIT_SELF_ASSEMBLY"
    return "UNKNOWN"


# Only these three are a governed VAT position. Everything else is Unknown;
# nothing is parsed out of Notes and no rate is ever manufactured.
VAT_MAP = {"yes": "Yes", "no": "No", "excluding vat": "No"}
# ---------------------------------------------------------------------------
# STAGE 3D-D2 — R-MATCH (founder approval, 7 Nov 2026).
#
# A price is ELIGIBLE -- may influence budget matching, price ordering, Search
# euro figures and filters, supplier ranges, the Maker Explorer and the
# pricing evidence -- only when ALL of these hold:
#   1 Atlas Status is Verified          (Partially Verified no longer suffices)
#   2 Last Price Check is recorded
#   3 that check is no older than MATCHING_WINDOW_DAYS on the as-of date
#   4 the currency is recorded          (euro comparison stays EUR-only, 3D-B1)
#   5 a single adjudicated price record (no ambiguous candidates)
#   6 the evidence represents the advertised product, and
#   7 is not Range-Level                (Organisation-Wide or Range-Level scope fails)
#   8 the Price Type is an accepted type
#   9 no presentation hold excludes it  (apply_price_presentation_hold, after)
#  10 no unresolved duplicate or conflicting record (5 again: ambiguity fails)
# Eligible prices carry priceFreshUntil = Last Price Check + the window; the
# browser refuses the figure on any later Europe/Dublin calendar day. The
# published pricing guide keeps its own, stricter, 90-day R5 rule.
# Every surface reads this one answer; none may invent a weaker one.
# ---------------------------------------------------------------------------
SAFE_STATUSES = {"Verified"}
MATCHING_WINDOW_DAYS = 180
ACCEPTED_PRICE_TYPES = {"Standard Price", "Starting From", "Sale Price", "Sale"}
UNREPRESENTATIVE_SCOPES = {"Range-Level", "Organisation-Wide"}
PRICE_AS_OF = None   # set by main(); a test may set it directly


def price_as_of():
    """The calendar date eligibility is judged on: Europe/Dublin, the same
    calendar day the browser uses (Intl, timeZone 'Europe/Dublin')."""
    if PRICE_AS_OF is not None:
        return PRICE_AS_OF
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo("Europe/Dublin")).date()
    except Exception:                                   # pragma: no cover
        return dt.datetime.utcnow().date()


def price_fresh_until(checked):
    """ISO date string, or None for a missing or malformed check date."""
    try:
        d = dt.date.fromisoformat(str(checked or "").strip())
    except ValueError:
        return None
    return (d + dt.timedelta(days=MATCHING_WINDOW_DAYS)).isoformat()


def r_match(num, cur, adj_state, status, ptype, scope, checked, as_of=None, supplier_until=None):
    """R-MATCH. Returns (eligible, priceFreshUntil or None)."""
    until = price_fresh_until(checked)
    if until and supplier_until:
        until = min(until, supplier_until)
    today = as_of or price_as_of()
    ok = bool(num is not None and cur and adj_state == "adjudicated"
              and status in SAFE_STATUSES
              and ptype in ACCEPTED_PRICE_TYPES
              and scope not in UNREPRESENTATIVE_SCOPES
              and until is not None
              and dt.date.fromisoformat(str(checked).strip()) <= today
              and today.isoformat() <= until)
    return ok, (until if ok else None)


def price_governance(pick, adj_state, candidates, price_rows, carried, pid=None):
    """The governed price contract. Structured evidence only -- no prose."""
    # PHASE 6D FIX. txt() returns "" for an absent cell, but match_price() --
    # which feeds the deprecated `priceBasis` alias -- returns the raw cell, so
    # an absent Status became None there and "" here. Measured: 14 of 573 rows
    # diverged, and the guard that the alias must equal the canonical field
    # caught it. An absent governed value is UNKNOWN, which is null, never an
    # empty string, so the two now agree exactly and nothing reads "" as a state.
    def _g(field):
        if not pick or adj_state == "ambiguous":
            return None
        v = txt(cell(pick, field))
        return v if v else None

    num = price_record_number(pick) if adj_state != "ambiguous" else None
    cur, status, ptype, scope = (_g("Currency"), _g("Status"),
                                 _g("Price Type"), _g("Evidence Scope"))
    to = cell(pick, "Price To") if (pick and adj_state != "ambiguous") else None
    vat_raw = txt(cell(pick, "Price Includes VAT")) if (pick and adj_state != "ambiguous") else None

    # erection, from the closed lead-phrase vocabulary
    im = (carried or {}).get("installationModel") or {}
    lead = install_lead_phrase(im.get("text"))
    if lead is None:
        erection, basis_conf = "UNKNOWN", "NO_BASIS_STATED"
    elif lead in INSTALL_LEAD_ERECTION:
        erection = INSTALL_LEAD_ERECTION[lead]
        basis_conf = "EXPLICIT" if erection != "UNKNOWN" else "NOT_CONFIRMED"
    else:
        erection, basis_conf = "UNKNOWN", "NOT_CONFIRMED"   # outside the closed set

    # delivery and siteWorks: evidence carried, vocabulary not yet measured.
    axes = {"erection": erection, "siteWorks": "UNKNOWN", "delivery": "UNKNOWN"}

    # ORDER MATTERS. An ambiguous product HAS price evidence -- two governed
    # records Atlas cannot choose between -- so it must never be reported as
    # NO_PRICE. Testing num first did exactly that and was caught by the
    # contract guard before this ever reached CI.
    if adj_state == "ambiguous":
        basis_conf = "CONFLICTED"
    elif num is None:
        basis_conf = "NO_PRICE"

    checked = txt(cell(pick, "Last Price Check")) if pick else None
    safe, fresh_until = r_match(num, cur, adj_state, status, ptype, scope, checked,
                                supplier_until=supplier_price_deadlines().get(pid))
    if num is not None and not safe and adj_state != "ambiguous":
        basis_conf = "UNSAFE" if basis_conf in ("EXPLICIT", "NO_BASIS_STATED",
                                                "NOT_CONFIRMED") else basis_conf

    is_floor = bool(num is not None and isinstance(to, (int, float))
                    and not isinstance(to, bool) and to > num) or \
               bool(num is not None and ptype and ptype.strip().lower() == "starting from")

    ids = [r.get("id") for r in (candidates or []) if r.get("id")]
    return {
        "priceRecordIds": ids,
        "priceRecordIdsAvailable": len(price_rows or []),
        "priceStatus": status,
        "priceType": ptype,
        "priceScope": scope,
        "vatStatus": VAT_MAP.get((vat_raw or "").strip().lower(), "Unknown"),
        "vatRate": None,          # no structured governed rate exists in Atlas
        "priceBasisAxes": axes,
        "priceBasisClass": derive_basis_class(axes),
        "priceBasisConfidence": basis_conf,
        "priceIsRangeFloor": is_floor,
        "priceSafeForMatching": safe,
        # STAGE 3D-D2 — R-MATCH expiry; null unless eligible. priceState is
        # completed by finalise_price_state() once any hold has been applied.
        "priceFreshUntil": fresh_until,
        # Provenance WITHOUT prose: ids, governed states and the check date only.
        # Known Exclusions and Notes are deliberately excluded.
        "priceEvidenceRef": {
            "recordIds": ids,
            "adjudication": adj_state,
            "candidateCount": len(candidates or []),
            "status": status,
            "priceType": ptype,
            "evidenceScope": scope,
            "lastPriceCheck": txt(cell(pick, "Last Price Check")) if pick else None,
            "basisSource": "installationModel.leadPhrase" if lead else None,
            "basisLeadPhrase": lead if lead in INSTALL_LEAD_ERECTION else None,
        },
    }


GOVERNED_DIGEST_FIELDS = (
    "productId", "price", "currency", "priceStatus", "priceType", "priceScope",
    "vatStatus", "vatRate", "priceBasisClass", "priceBasisConfidence",
    "priceIsRangeFloor", "priceSafeForMatching", "priceRecordIds",
)


def governed_digest(products) -> str:
    """A stable fingerprint of the GOVERNED price contract only. Any
    post-generation mutation of a governed field changes it; reformatting,
    key order and non-governed fields do not."""
    rows = []
    for e in sorted(products, key=lambda r: r.get("productId") or ""):
        rows.append([("%s=%s" % (f, json.dumps(e.get(f), sort_keys=True)))
                     for f in GOVERNED_DIGEST_FIELDS])
    blob = json.dumps(rows, separators=(",", ":"), sort_keys=False)
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()


def match_irish_state(ie_state: str):
    """The ruled mapping. no-published-irish-route is NOT unavailable and is
    handled by its own boolean, so it never reaches this function as "No"."""
    if ie_state == "confirmed":
        return "Yes"
    if ie_state == "unavailable":
        return "No"
    return None                          # unknown stays unknown


# ── qualification ────────────────────────────────────────────────────────────
# classify_irish_availability — moved to atlas_common.py (Gate S1 extraction).


# ── ATLAS 487 BATCH 2 PIECE 3 (2G) — DETERMINISTIC PRICE ADJUDICATION ───────
#
# usable_price() below ends in `(verified or primary)[0]`. When more than one
# candidate survives its filters, the winner is whichever record Airtable
# happened to return first. Measured over the 33 real multi-record Products in
# the current 487 universe:
#
#     Primary Price set on ...................  0 / 33   (the filter is inert)
#     Status resolves the conflict ...........  6 / 33
#     order changes the SELECTED RECORD ...... 27 / 33
#     order changes the HOMEOWNER-VISIBLE price 17 / 33
#
# and the 17 include €7,000 vs €15,575 for the same product. That is not an
# evidence rule; it is an accident of row order.
#
# WHAT THE EVIDENCE SUPPORTS, AND WHAT IT DOES NOT.
#
# Two governed signals genuinely carry authority: an explicit Primary Price
# flag, and Atlas's own verification Status. Everything else that varies
# between competing records was tested and rejected as an authority signal:
#
#   Last Price Check — 13 pairs carry two different dates, but nothing in the
#     schema says newer supersedes older, and the Garden Office Solutions
#     records prove the opposite: there the NEWER record is `Researching` and
#     the OLDER one is `Verified`. Recency and verification point in opposite
#     directions, so recency cannot be authority.
#   Evidence Scope — 17 pairs are Product-Specific vs absent. Absent is an
#     UNKNOWN scope, not a weaker one. Promoting one over the other would be
#     reading absence as inferiority.
#   Price Type — Piece 1 established this as presentation semantics. A
#     Verified range and a Verified exact price are not ranked by their type.
#   Currency — explicitly not an authority signal. EUR does not beat GBP.
#   The price itself — neither cheaper nor dearer is more true.
#
# So where two records of equal governed authority disagree about the number
# or the currency, Atlas has no basis for choosing, and this returns
# AMBIGUOUS rather than inventing one. UNKNOWN is not permission to choose.
#
# The one refinement the evidence does support: where every surviving
# candidate yields the SAME number in the SAME currency, there is nothing to
# adjudicate — the outcome is unanimous, and only the record carrying it is in
# question. 10 of the 33 are like that (7 SIPS range-vs-exact pairs sharing a
# floor, 3 Garden Solutions pairs sharing a price). Those keep their price,
# and the record chosen is the one carrying the most governed evidence, so no
# known ceiling or VAT position is thrown away. That is a completeness rule,
# never a value judgement about the price.

# Governed verification strength. Absent status ranks 0 -- unknown, not weak.
PRICE_STATUS_RANK = {"Verified": 2, "Partially Verified": 1}

# Fields whose presence makes one record a strictly fuller account of the SAME
# adjudicated outcome. Used only to break a tie that the number cannot.
PRICE_EVIDENCE_FIELDS = (
    "Base Price", "Price From", "Price To", "Currency", "Price Type", "Status",
    "Last Price Check", "Evidence Scope", "Price Includes VAT", "Known Exclusions",
)


def price_record_number(price_rec):
    """The figure this one record would contribute, by match_price()'s own
    rule: Base Price first, then Price From, positive numbers only."""
    if not price_rec:
        return None
    for field in ("Base Price", "Price From"):
        v = cell(price_rec, field)
        if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0:
            return v
    return None


def price_evidence_weight(price_rec) -> int:
    return sum(1 for f in PRICE_EVIDENCE_FIELDS if cell(price_rec, f) is not None)


def adjudicate_price(price_rows: list) -> tuple:
    """(state, record, candidates) — adjudicated | ambiguous | missing.

    Deterministic: the result depends only on the CONTENT of the records, never
    on the order they arrive in. Every branch either selects on governed
    authority, or selects among candidates that already agree on the outcome,
    or declines to select at all."""
    rows = list(price_rows or [])
    if not rows:
        return ("missing", None, [])

    numeric = [r for r in rows if price_record_number(r) is not None]
    if not numeric:
        # Records exist but none carries a figure. Nothing to adjudicate; the
        # pick is provenance only, chosen by record id so it cannot move.
        return ("missing", sorted(rows, key=lambda r: r.get("id") or "")[0], rows)
    if len(numeric) == 1:
        return ("adjudicated", numeric[0], numeric)

    # 1 · an explicit, unique Primary Price is a governed instruction.
    primary = [r for r in numeric if cell(r, "Primary Price")]
    if len(primary) == 1:
        return ("adjudicated", primary[0], numeric)
    pool = primary or numeric

    # 2 · a uniquely strongest governed verification status.
    ranks = [PRICE_STATUS_RANK.get(cell(r, "Status"), 0) for r in pool]
    top = max(ranks)
    strongest = [r for r, k in zip(pool, ranks) if k == top]
    if len(strongest) == 1:
        return ("adjudicated", strongest[0], numeric)

    # 3 · equal authority, but every candidate says the same thing.
    outcomes = {(price_record_number(r), cell(r, "Currency")) for r in strongest}
    if len(outcomes) == 1:
        pick = sorted(strongest,
                      key=lambda r: (-price_evidence_weight(r), r.get("id") or ""))[0]
        return ("adjudicated", pick, numeric)

    # 4 · equal authority, and they disagree. Atlas cannot say which is right.
    return ("ambiguous", None, numeric)


def _positive_number(v) -> bool:
    """A real, usable money figure. QUALIFICATION v2 — PRICE HARDENING.

    `is not None` used to stand here, so a governed 0 (a Draft or Custom Quote
    placeholder that was never filled in) counted as a published price and
    carried its product into the top tier. match_price() has guarded `v > 0`
    since Batch 2 Piece 1; this function is the same rule applied one layer
    earlier, where the qualification STATE is decided. A zero is a record that
    was never completed, not a price."""
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0


def _is_quote_only(price_rec) -> bool:
    """Has the supplier PUBLISHED that this is priced by quotation?

    QUALIFICATION v2. Quote-only is a legitimate commercial state, not a
    missing price: the supplier has told us how the product is priced. It is
    recorded only where Atlas holds a positive marker — never inferred from the
    absence of a number, which stays `missing`."""
    if not price_rec:
        return False
    for field in ("Price Type", "Status"):
        if txt(cell(price_rec, field)).strip().lower() in QUOTE_ONLY_MARKERS:
            return True
    return False


def usable_price(price_rows: list) -> tuple:
    """(state, record) — verified | present-unverified | quote-only | missing.

    QUALIFICATION v2. Two corrections, both demonstrated defects:
      1. a zero/negative figure no longer counts as a published price;
      2. quote-only is separated from "no price found".
    The state no longer participates in PRODUCT evidence confidence at all —
    see qualify(). It describes the PRICE axis and nothing else."""
    if not price_rows:
        return ("missing", None)
    primary = [r for r in price_rows if cell(r, "Primary Price")] or price_rows
    verified = [r for r in primary if cell(r, "Status") in PRICE_VERIFIED_STATUSES]
    pick = (verified or primary)[0]
    has_number = any(_positive_number(cell(pick, f))
                     for f in ("Base Price", "Price From", "Price To"))
    if not has_number:
        return ("quote-only" if _is_quote_only(pick) else "missing", pick)
    return ("verified" if verified else "present-unverified", pick)


def has_contradiction(product, feat_rows, price_rows) -> str:
    status = txt(cell(product, "Verification Status"))
    if status in CONTRADICTION_STATUSES:
        return f"Verification Status = {status}"
    blobs = [txt(cell(product, "Notes")), txt(cell(product, "Description"))]
    blobs += [txt(cell(r, "Value Text")) for r in feat_rows]
    blobs += [txt(cell(r, "Notes")) for r in price_rows]
    for b in blobs:
        up = b.upper()
        for m in CONTRADICTION_MARKERS:
            if m in up:
                return f"recorded marker: {m}"
    return ""


# Located through the shared atlas_common module, not this file: the
# provenance tests run deliberately mutated COPIES of this generator from a
# temporary directory, and those still resolve atlas_common from the repo.
import atlas_common as _ac  # noqa: E402
PREVIEW_REGISTER = Path(_ac.__file__).resolve().parent.parent.parent / "atlas-tools" / "preview-only-suppliers.json"
_PREVIEW = None


def _norm_org_name(n):
    return re.sub(r"[^A-Z0-9]+", "", str(n or "").upper())


def preview_requested():
    """Normalised names of suppliers who asked to see a preview first. An
    unreadable register refuses the run: holding nobody by accident is the
    failure this exists to prevent."""
    global _PREVIEW
    if _PREVIEW is None:
        try:
            doc = json.loads(PREVIEW_REGISTER.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            fail("the preview-only register could not be read (%s)" % e)
        _PREVIEW = {_norm_org_name(r["name"]) for r in doc.get("suppliers") or []}
        if not _PREVIEW:
            fail("the preview-only register is empty; refusing to treat that as 'nobody asked'")
    return _PREVIEW


SAFETY_HOLD_REGISTER = Path(_ac.__file__).resolve().parent.parent.parent / "atlas-tools" / "safety-hold-products.json"
_SAFETY_HOLD = None


def safety_held():
    """Atlas product ids held because following PlotNua's link to them is not
    currently safe (atlas-tools/safety-hold-products.json). An unreadable
    register refuses the run, for the same reason as the preview register."""
    global _SAFETY_HOLD
    if _SAFETY_HOLD is None:
        try:
            doc = json.loads(SAFETY_HOLD_REGISTER.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            fail("the safety-hold register could not be read (%s)" % e)
        _SAFETY_HOLD = {r["productId"] for r in doc.get("holds") or []}
    return _SAFETY_HOLD


PUBLICATION_HOLD_REGISTER = Path(_ac.__file__).resolve().parent.parent.parent / "atlas-tools" / "publication-hold-products.json"
_PUBLICATION_HOLD = None


def publication_held():
    """Atlas product ids held out of the public garden-room catalogue by founder
    decision (atlas-tools/publication-hold-products.json, 26 Dec 2026). An
    unreadable register refuses the run, for the same reason as the safety hold."""
    global _PUBLICATION_HOLD
    if _PUBLICATION_HOLD is None:
        try:
            doc = json.loads(PUBLICATION_HOLD_REGISTER.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            fail("the publication-hold register could not be read (%s)" % e)
        _PUBLICATION_HOLD = {r["productId"] for r in doc.get("holds") or []}
    return _PUBLICATION_HOLD


PRICE_PRESENTATION_HOLD_REGISTER = Path(_ac.__file__).resolve().parent.parent.parent / "atlas-tools" / "price-presentation-holds.json"
_PRICE_PRESENTATION_HOLD = None


def price_presentation_holds():
    """Product id -> (qualification, optional label/reason/vatBasis), for products whose Atlas price is kept but
    must not be matched, compared or shown without its qualification
    (atlas-tools/price-presentation-holds.json; founder decision 6 Nov 2026,
    NOOK Stage 3A controlled publication). An unreadable register refuses the
    run: releasing a held price by accident is the failure this prevents."""
    global _PRICE_PRESENTATION_HOLD
    if _PRICE_PRESENTATION_HOLD is None:
        try:
            doc = json.loads(PRICE_PRESENTATION_HOLD_REGISTER.read_text(encoding="utf-8"))
        except (OSError, ValueError) as e:
            fail("the price-presentation hold register could not be read (%s)" % e)
        if doc.get("schema") != "plotnua.price-presentation-holds.v1":
            fail("the price-presentation hold register has an unknown schema")
        holds = {}
        for r in doc.get("holds") or []:
            q = (r.get("qualification") or "").strip()
            if not r.get("productId") or not q:
                fail("a price-presentation hold has no productId or no qualification")
            if r["productId"] in holds:
                fail("price-presentation hold listed twice: %s" % r["productId"])
            # Stage 3B (6 Nov 2026): optional product-specific presentation. Absent
            # on the NOOK holds, so NOOK's published record is unchanged.
            extra = {}
            for k in ("label", "reason", "region"):
                v = (r.get(k) or "").strip()
                if v:
                    extra[k] = v
            # Stage 3C (6 Nov 2026): "figure": "withheld" -- no surface shows the figure
            # (Rayco, whose figure is not a garden-room price). Absent on NOOK and ECC.
            fg = r.get("figure")
            if fg is not None:
                if fg != "withheld":
                    fail("price-presentation hold %s: figure must be 'withheld'" % r["productId"])
                extra["figure"] = fg
            # 19 Dec 2026 (founder, PR #274): a regional hold may record the date its price was
            # last checked. The existing R-MATCH window applies to it unchanged: freshUntil =
            # checked + MATCHING_WINDOW_DAYS. The browser counts a regional price as a verified
            # budget match only until that day; with no date it never does.
            ck = r.get("checked")
            if ck is not None:
                try:
                    ckd = dt.date.fromisoformat(str(ck).strip())
                except ValueError:
                    fail("price-presentation hold %s: checked must be an ISO date" % r["productId"])
                if not r.get("region"):
                    fail("price-presentation hold %s: checked applies only to a regional hold" % r["productId"])
                # As R-MATCH: a check dated after the run's as-of day does not count yet.
                if ckd <= price_as_of():
                    extra["checked"] = ckd.isoformat()
                    extra["freshUntil"] = price_fresh_until(ckd.isoformat())
            vb = r.get("vatBasis")
            if vb is not None:
                if vb not in ("included", "excluded"):
                    fail("price-presentation hold %s: vatBasis must be 'included' or 'excluded'" % r["productId"])
                extra["vatBasis"] = vb
            holds[r["productId"]] = (q, extra)
        _PRICE_PRESENTATION_HOLD = holds
    return _PRICE_PRESENTATION_HOLD


def apply_price_presentation_hold(rec, pid):
    """Additive. A held product keeps its price and its evidence; it is never
    safe for matching, and its evidence carries the qualification every
    surface must show beside the figure (or show instead of it)."""
    held = price_presentation_holds().get(pid)
    if not held:
        return
    q, extra = held
    rec["priceSafeForMatching"] = False
    if rec.get("priceBasisConfidence") in ("EXPLICIT", "NO_BASIS_STATED", "NOT_CONFIRMED"):
        rec["priceBasisConfidence"] = "UNSAFE"
    if isinstance(rec.get("priceEvidence"), dict):
        hold = {"qualification": q, "matching": "excluded"}
        hold.update(extra)
        rec["priceEvidence"]["presentationHold"] = hold


# ---------------------------------------------------------------------------
# STAGE 3D-D1 — THE SUPPLIER-TERMS VAT BASIS SURVIVES A FULL REGENERATION.
#
# Stage 3D-C2 (rule B) accepted Hansa24 Group's terms of sale (clause 5.3) as
# the evidence that its published prices include VAT. Atlas carries VAT = Yes
# on those price records, but the BASIS of that answer -- the supplier's terms,
# not a statement on the product page -- lived only in the published universe.
# A full regeneration would have emitted "VAT included" with nothing to say
# why, a stronger claim than the evidence makes.
#
# The basis is therefore re-derived here, on every run, from the evidence
# register (atlas-tools/vat-terms-evidence.json). Nothing is inferred: a
# product carries the basis only when the register names it, its organisation
# matches, its adjudicated price record is one the register checked, and
# Atlas records VAT = Yes. ANY disagreement, an unreadable register or an
# expired acceptance REFUSES THE RUN: the basis is never silently dropped and
# never extended to a product the register did not check.
# build-garden-room-prices.py R-VAT is independent of this and unchanged.
# ---------------------------------------------------------------------------
VAT_TERMS_REGISTER = Path(_ac.__file__).resolve().parent.parent.parent / "atlas-tools" / "vat-terms-evidence.json"
VAT_TERMS_SCHEMA, VAT_TERMS_VERSION = "plotnua.vat-terms-evidence", 1
VAT_TERMS_STATUSES = {"accepted", "not-relied-on"}
_VAT_TERMS = None


def _vat_yes(v):
    """Atlas's 'Price Includes VAT' answer, read as given: only an explicit Yes counts."""
    if isinstance(v, dict):
        v = v.get("name")
    return isinstance(v, str) and v.strip().lower() == "yes"


def vat_terms_register(as_of=None):
    """Product id -> (organisation, frozenset of checked price-record ids), for
    every ACCEPTED, CURRENT register entry. Refuses on anything it cannot
    vouch for."""
    global _VAT_TERMS
    if _VAT_TERMS is not None:
        return _VAT_TERMS
    try:
        doc = json.loads(VAT_TERMS_REGISTER.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        fail(f"VAT terms register {VAT_TERMS_REGISTER} could not be read ({e}). "
             "Refusing to regenerate rather than drop the supplier-terms VAT basis.")
    if not isinstance(doc, dict) or doc.get("schema") != VAT_TERMS_SCHEMA \
            or doc.get("version") != VAT_TERMS_VERSION or not isinstance(doc.get("suppliers"), list):
        fail("VAT terms register has an unknown schema or version. Refusing to regenerate.")
    today = as_of or dt.date.today()
    out, seen_orgs, seen_records = {}, set(), {}
    for e in doc["suppliers"]:
        org, status = e.get("organisation"), e.get("status")
        if not isinstance(org, str) or not org.strip():
            fail("VAT terms register: an entry has no organisation.")
        if status not in VAT_TERMS_STATUSES:
            fail(f"VAT terms register: {org} has unknown status {status!r}.")
        if org in seen_orgs:
            fail(f"VAT terms register: {org} is listed twice (contradictory evidence).")
        seen_orgs.add(org)
        if status == "not-relied-on":
            if e.get("productPagesChecked"):
                fail(f"VAT terms register: {org} is not relied on but lists products (contradictory).")
            continue
        try:
            checked = dt.date.fromisoformat(e["checked"])
            expires = dt.date.fromisoformat(e["expires"])
        except (KeyError, TypeError, ValueError):
            fail(f"VAT terms register: {org} has no valid checked/expires dates.")
        if checked > today:
            fail(f"VAT terms register: {org} is dated in the future ({checked}).")
        if expires < today:
            fail(f"VAT terms register: {org}'s terms of sale expired on {expires}. Re-read "
                 "them and renew the register before regenerating; the basis is not dropped silently.")
        if e.get("contraryWordingFound") is not False or e.get("coversWebsitePrices") is not True \
                or (e.get("rateCheck") or {}).get("result") != "consistent":
            fail(f"VAT terms register: {org}'s acceptance is not supported by its own safeguards.")
        pages = e.get("productPagesChecked")
        if not isinstance(pages, list) or not pages:
            fail(f"VAT terms register: {org} is accepted but names no products.")
        for x in pages:
            pid, recs = x.get("productId"), x.get("priceRecordIds")
            if not isinstance(pid, str) or not isinstance(recs, list) or not recs:
                fail(f"VAT terms register: {org} has a product entry without an id or price records.")
            if x.get("contraryVatWording") is not False:
                fail(f"VAT terms register: {pid} carries contrary VAT wording.")
            if pid in out:
                fail(f"VAT terms register lists {pid} twice.")
            for r in recs:
                if r in seen_records and seen_records[r] != pid:
                    fail(f"VAT terms register: price record {r} is listed under two products.")
                seen_records[r] = pid
            out[pid] = (org, frozenset(recs))
    _VAT_TERMS = out
    return _VAT_TERMS


def apply_vat_terms_basis(rec, pid):
    """Additive. Emits priceEvidence.vatBasis = "supplier-terms" for a register
    product, or refuses the run if the regenerated record disagrees with the
    register in any way. Products the register does not name are untouched."""
    hit = vat_terms_register().get(pid)
    if not hit:
        return
    org, recs = hit
    pe = rec.get("priceEvidence")
    picked = set((rec.get("priceEvidenceRef") or {}).get("recordIds") or [])
    problems = []
    if rec.get("organisation") != org:
        problems.append(f"organisation is {rec.get('organisation')!r}, register says {org!r}")
    if not isinstance(pe, dict):
        problems.append("no structured price evidence")
    else:
        if pe.get("adjudication") != "adjudicated":
            problems.append(f"price adjudication is {pe.get('adjudication')!r}")
        if not _vat_yes(pe.get("includesVat")):
            problems.append(f"Atlas VAT is {pe.get('includesVat')!r}, not Yes")
        if pe.get("presentationHold"):
            problems.append("a presentation hold applies")
    if not picked or not picked <= recs:
        problems.append(f"adjudicated price record {sorted(picked)} is not one the register checked {sorted(recs)}")
    if problems:
        fail(f"VAT terms register names {pid} ({org}) but the regenerated record disagrees: "
             + "; ".join(problems) + ". Refusing to regenerate rather than drop or invent the basis.")
    pe["vatBasis"] = "supplier-terms"


PRICE_STATES = ("eligible", "held", "conflicted", "on-request", "not-verified", "none")


def finalise_price_state(rec):
    """STAGE 3D-D2 — the one presentation state every surface reads:
         held          a presentation hold applies (its own label and qualification win)
         conflicted    competing price records Atlas cannot rank
         eligible      R-MATCH holds (figure may be shown and compared until priceFreshUntil)
         on-request    the supplier quotes each build
         not-verified  a price exists in Atlas but fails R-MATCH -- never shown as current
         none          Atlas holds no price"""
    pe = rec.get("priceEvidence") if isinstance(rec.get("priceEvidence"), dict) else {}
    num = rec.get("price")
    has_num = isinstance(num, (int, float)) and not isinstance(num, bool) and num > 0
    if pe.get("presentationHold"):
        state = "held"
        rec["priceFreshUntil"] = None
    elif (rec.get("priceEvidenceRef") or {}).get("adjudication") == "ambiguous":
        state = "conflicted"
    elif rec.get("priceSafeForMatching") is True:
        state = "eligible"
    elif pe.get("quoteOnly") is True and not has_num:
        state = "on-request"
    elif has_num:
        state = "not-verified"
    else:
        state = "none"
    if (state == "eligible") != bool(rec.get("priceFreshUntil")):
        fail(f"{rec.get('id')}: price state {state} disagrees with priceFreshUntil")
    rec["priceState"] = state


def vat_terms_self_check(emitted):
    """Every register product must be emitted carrying the basis, and nothing
    else may carry it. A register product missing from the regenerated
    universe is contradictory evidence and refuses the run."""
    reg = vat_terms_register()
    have = {e["id"] for e in emitted if (e.get("priceEvidence") or {}).get("vatBasis") == "supplier-terms"}
    other = sorted({str((e.get("priceEvidence") or {}).get("vatBasis")) for e in emitted
                    if (e.get("priceEvidence") or {}).get("vatBasis") not in (None, "supplier-terms")})
    want = set(reg)
    if have != want or other:
        fail(f"VAT basis self-check failed: emitted {len(have)}, register requires {len(want)} "
             f"(missing {sorted(want - have)[:5]}, unexpected {sorted(have - want)[:5]}, "
             f"unknown values {other}). Refusing to regenerate.")
    print(f"  Supplier-terms VAT basis: {len(have)} products, matching the register exactly")


def qualify(product, orgs, price_rows, avail_rows, feat_rows,
            all_feat_rows=None, install_rows=None) -> dict:
    """Deterministic. Same inputs, same output, every run.

    ISSUE 005 PIECE E3a — A NAMING TRAP, RECORDED SO IT CANNOT BITE AGAIN.
    `feat_rows` is NOT every Feature Value for the product. main() passes
    `ie_rows` — the IRISH AVAILABILITY subset — and blockers A-D depend on
    exactly that. Blocker E needs the whole evidence set, so it takes its own
    parameter and A-D keep the input they have always had.
    """
    name = txt(cell(product, "Product Name"))
    org_ids = links(product, "Organisation")
    org_names = [orgs.get(i, {}).get("name", "") for i in org_ids]
    url = txt(cell(product, "Product URL"))
    sources_text = txt(cell(product, "    Sources"))
    ie_state, ie_basis, ie_scope, ie_classified, ie_no_route = classify_irish_availability(feat_rows)
    price_state, price_rec = usable_price(price_rows)
    # ---- BLOCKER C ALSO READS THE INSTALLATION MODEL (20 Oct 2026) ---------
    # Founder direction, 20 Oct 2026, on the Outdoor Living ModPods: "Use the
    # existing UNRESOLVED CONTRADICTION marker for the three ModPods.
    # Temporarily exclude those three ModPods from Your Plot recommendations
    # until the supplier clarifies the installation and base terms." The
    # conflict is recorded where it lives, in the Installation Model feature
    # value, which Blocker C never read: it read the product's Notes and
    # Description, the Irish Availability rows and the price Notes only. So
    # the Installation Model rows join `feat_rows` here, for the contradiction
    # test alone; Irish availability still reads exactly what it always read.
    # Deliberately NOT every Feature Value: measured across all 8,744 Feature
    # Values on 20 Oct 2026, that would also have excluded Garden Room OAK
    # (a "DATA CONFLICT" about floor area in Planning Considerations), which
    # nobody decided. Reading the Installation Model only, the markers occur
    # on exactly three garden-room products: ModPod Nova, Vaya and Lira.
    contradiction = has_contradiction(product, list(feat_rows) + list(install_rows or []),
                                      price_rows)

    # ---- hard blockers: evidence of a reason, never absence of evidence ----
    hard = []
    if not org_ids:
        hard.append({"code": "A", "reason": "No identifiable Organisation attribution",
                     "sourceFields": ["Organisation"]})
    if ie_state == "unavailable":
        hard.append({"code": "B", "reason": "Evidence confirms unavailable in the Republic of Ireland",
                     "sourceFields": ["Product Feature Values: Irish Availability"],
                     "evidence": ie_basis})
    if contradiction:
        hard.append({"code": "C", "reason": "Recorded unresolved contradiction",
                     "sourceFields": ["Verification Status", "Notes"],
                     "evidence": contradiction})
    if not name or txt(cell(product, "Product Category")) != GARDEN_ROOMS:
        hard.append({"code": "D", "reason": "Cannot be reliably identified as a Garden Room product",
                     "sourceFields": ["Product Name", "Product Category"]})
    # ---- ISSUE 005 PIECE E3a — BLOCKER E -----------------------------------
    # Blocker D tests the Airtable CATEGORY FIELD. These products are filed
    # under Garden Rooms, so D passes them — while the research evidence for
    # the very same product says they must be excluded. D is about how a record
    # is filed; E is about what Atlas has decided.
    adjudication = category_exclusion(
        all_feat_rows if all_feat_rows is not None else feat_rows)
    if adjudication:
        _phrase, _rec_id = adjudication
        hard.append({"code": "E",
                     "reason": "Atlas has explicitly adjudicated that this product "
                               "must not participate in Garden Room recommendations",
                     "sourceFields": ["Product Feature Values: category adjudication"],
                     "evidence": _phrase,
                     "evidenceRecordId": _rec_id})

    # ---- BLOCKER F (14 Oct 2026) — THE SUPPLIER ASKED TO SEE IT FIRST -------
    # Founder brief "Garden Retreat — controlled text-only publication
    # expansion", item 5. A supplier in atlas-tools/preview-only-suppliers.json
    # replied PREVIEW to PlotNua's outreach -- Cosy Cabins: "I'd like to see how
    # Cosy Cabins would appear on PlotNua before anything is published" (2 Oct
    # 2026) -- and PlotNua's own reply put its garden-room journey inside that
    # preview. That is evidence of a reason, not absence of evidence, so it
    # excludes until the supplier answers. Leaving the register lifts it.
    held_for_preview = sorted(n for n in org_names if _norm_org_name(n) in preview_requested())
    if held_for_preview:
        hard.append({"code": "F",
                     "reason": "The supplier asked to see a preview before anything is published",
                     "sourceFields": ["atlas-tools/preview-only-suppliers.json"],
                     "evidence": ", ".join(held_for_preview)})

    # ---- BLOCKER G (19 Oct 2026) — THE LINK IS NOT CURRENTLY SAFE ------------
    # Founder direction, 19 Oct 2026: "APPROVE a temporary public-data hold on
    # the five Premium Log House products because of the reported unsafe
    # redirects." Opening the supplier's product page in a real browser
    # redirected to an advertising network and then an unrelated games site.
    # That is evidence of a reason, so it excludes, by product id, until the
    # founder lifts it (atlas-tools/safety-hold-products.json, 'lift_when').
    if product.get("id") in safety_held():
        hard.append({"code": "G",
                     "reason": "Temporarily held: the supplier's product link is not currently safe to follow",
                     "sourceFields": ["atlas-tools/safety-hold-products.json"],
                     "evidence": "Founder-approved safety hold, 19 October 2026"})

    # ---- BLOCKER H (26 Dec 2026) — A FOUNDER PUBLICATION HOLD ON ONE PRODUCT --
    # Founder direction, 26 Dec 2026: "Implement a governed product-level
    # publication hold for Garden Pod Solutions' 12 m² product." A named product
    # stays out of the public catalogue until the founder lifts it
    # (atlas-tools/publication-hold-products.json, 'lift_when'). That is evidence
    # of a reason -- a recorded founder decision -- so it excludes, by product id.
    if product.get("id") in publication_held():
        hard.append({"code": "H",
                     "reason": "Held from publication by founder decision",
                     "sourceFields": ["atlas-tools/publication-hold-products.json"],
                     "evidence": "Founder publication hold, 26 December 2026"})

    # ---- evidence signals ----
    scopes = [cell(r, "Evidence Scope") for r in feat_rows if cell(r, "Evidence Scope")]
    price_scope = cell(price_rec, "Evidence Scope") if price_rec else None
    if url:
        source_level = "product-level"
    elif sources_text or price_scope == "Product-Specific":
        source_level = "supplier-level"
    elif scopes:
        source_level = "range-level"
    else:
        source_level = "missing"

    signals = {
        "irishAvailability": ie_state,
        "irishAvailabilityBasis": ie_basis,
        "irishAvailabilityScope": ie_scope,
        "irishAvailabilityClassified": ie_classified,
        # FIX 2 — a kind of UNKNOWN, never a kind of unavailable.
        "noPublishedIrishRoute": ie_no_route,
        "price": price_state,
        "source": source_level,
        "supplierAttribution": "confirmed" if org_ids else "unresolved",
        "manufacturerAttribution": "confirmed" if any(
            "country of manufacture" in txt(cell(r, "Product Feature Value Name")).lower()
            for r in feat_rows) else "unknown",
        "productUrl": "present" if url else "missing",
        "contradiction": "recorded" if contradiction else "none",
        "productEvidenceCompleteness": txt(cell(product, "Atlas Product Certification Audit v1")) or "not assessed",
        "featureValueCount": len(feat_rows),
        "pricingRecordCount": len(price_rows),
        "availabilityRecordCount": len(avail_rows),
    }

    if hard:
        return {"status": "EXCLUDED — HARD BLOCKER", "confidenceTier": None,
                "reasons": [], "caveats": [], "hardBlockers": hard,
                "evidenceSignals": signals}

    # ---- caveats: material but never blocking ----
    caveats, reasons = [], []
    if ie_state == "unknown" and ie_no_route:
        caveats.append("Irish availability not established \u2014 the supplier's published "
                       "delivery information currently covers the UK only.")
    elif ie_state == "unknown":
        caveats.append("Irish availability is not yet confirmed. Nothing establishes it is unavailable.")
    else:
        reasons.append("Irish availability is confirmed by recorded evidence.")
    if price_state == "present-unverified":
        caveats.append("A published price is recorded but has not been verified.")
    elif price_state == "quote-only":
        # QUALIFICATION v2 — a published commercial state, not a gap. It is a
        # reason, not a caveat: the supplier HAS told us how this is priced.
        reasons.append("This product is priced by quotation, as the supplier publishes.")
    elif price_state == "missing":
        caveats.append("No usable price is recorded.")
    else:
        reasons.append("A verified price is recorded.")
    if source_level == "missing":
        caveats.append("No product-level or supplier-level source is recorded.")
    elif source_level != "product-level":
        caveats.append(f"Evidence reaches {source_level} rather than this exact product.")
    else:
        reasons.append("A product-level source is recorded.")
    if not url:
        caveats.append("Product URL is missing; product identity is established by other evidence.")
    if any("measurement basis" in txt(cell(r, "Product Feature Value Name")).lower()
           and not txt(cell(r, "Value Text")) for r in feat_rows):
        caveats.append("Measurement basis is recorded but unresolved.")
    if org_ids:
        reasons.append(f"Supplier attribution is confirmed: {', '.join(n for n in org_names if n)}.")

    # ---- tier — UNCHANGED, AND DELIBERATELY SO -----------------------------
    # QUALIFICATION v2 CALIBRATION, RECORDED SO IT IS NOT RE-ATTEMPTED BLIND.
    # Separating PRODUCT EVIDENCE from PRICE and IRISH AVAILABILITY is right,
    # and the price half of it ships in this batch. The PRODUCT half does not,
    # because none of the signals this artefact carries can measure it:
    #
    #   source_level              only ever takes two values here (314
    #                             product-level / 173 supplier-level), so the
    #                             axis collapses to "has a Product URL". The 25
    #                             URL-only Ecohouse records prove that is not
    #                             product evidence.
    #   featureValueCount         binary 0/1, and it is an Irish-availability
    #                             proxy: fvc=0 <=> irishAvailability unknown,
    #                             in all 487. Using it would leak availability
    #                             straight back into the product axis.
    #   contradiction             "none" for all 487 — contradictions are hard
    #                             blockers, so they never reach this branch.
    #   productEvidenceCompleteness  embeds Pricing (82% vs 30%) and
    #                             Availability (62% vs 30%) — the same leak.
    #   Evidence Scope = Product-Specific, counted per product, was tested as a
    #                             fifth candidate: 56.8% of its variance is
    #                             explained by WHICH ORGANISATION a product
    #                             belongs to. Loghouse scores 3 on all 8
    #                             products, Big Man 2 on all 4, Ecohouse 0.14
    #                             across 29 — it measures which intake session
    #                             populated the record, not the evidence. Oeco
    #                             Soundproof, with a live configurator and a
    #                             verified price, scores 0.
    #
    # A confidence axis built on any of these would rank suppliers by how
    # thoroughly PlotNua happened to research them, and call it product
    # evidence. The tier therefore stays exactly as it was until Atlas holds a
    # field that measures product-specific evidence directly.
    strong_identity = bool(org_ids and name)
    if (ie_state == "confirmed" and price_state in ("verified", "present-unverified")
            and source_level in ("product-level", "supplier-level") and strong_identity):
        tier, status = "HIGH_CONFIDENCE", "ELIGIBLE — HIGH CONFIDENCE"
    elif source_level == "missing":
        tier, status = "LIMITED_EVIDENCE", "ELIGIBLE — LIMITED EVIDENCE"
    else:
        tier, status = "WITH_CAVEAT", "ELIGIBLE — WITH CAVEAT"

    return {"status": status, "confidenceTier": tier,
            # PRICE AXIS ONLY. Additive, and nothing reads it yet: it makes the
            # quote-only population visible in the artefact instead of hiding
            # it inside "missing". It does not participate in the tier.
            "priceEvidence": price_state,
            "reasons": reasons,
            "caveats": caveats, "hardBlockers": [], "evidenceSignals": signals}


# ── sanity gates ─────────────────────────────────────────────────────────────
def gates(products, emitted, excluded, source_count):
    if source_count == 0:
        fail("Garden Room source count is 0. Treated as a failure, never a result — "
             "most likely the 'Garden Rooms' choice or 'Product Category' was renamed.")
    ids = [p["id"] for p in products]
    if len(ids) != len(set(ids)):
        dupes = {i for i in ids if ids.count(i) > 1}
        fail(f"Duplicate Airtable Product IDs in the source read: {sorted(dupes)[:10]}")
    if len(emitted) + len(excluded) != source_count:
        fail(f"Totals do not reconcile: {len(emitted)} eligible + {len(excluded)} excluded "
             f"!= {source_count} source Garden Rooms.")
    for e in excluded:
        if not e["qualification"]["hardBlockers"]:
            fail(f"Excluded product {e['productId']} has no recorded exclusion reason.")
    for p in emitted:
        q = p["qualification"]
        if q["hardBlockers"]:
            fail(f"Eligible product {p['productId']} carries a hard blocker.")
        if q["evidenceSignals"]["irishAvailability"] == "unavailable":
            fail(f"Product {p['productId']} is confirmed unavailable yet classified eligible.")
        if q["confidenceTier"] not in ("HIGH_CONFIDENCE", "WITH_CAVEAT", "LIMITED_EVIDENCE"):
            fail(f"Product {p['productId']} has an unrecognised confidence tier.")
    for rec in emitted + excluded:
        for k in ("productId", "productName", "organisation", "qualification"):
            if k not in rec:
                fail(f"Output record is malformed: missing {k}.")


# ── main ─────────────────────────────────────────────────────────────────────
def main():
    ap = argparse.ArgumentParser(description="Garden Room Match Qualification v1 (dry run).")
    ap.add_argument("--out-dir", required=True,
                    help="Directory for the dry-run artefacts. Never a production path.")
    ap.add_argument("--snapshot", default=None,
                    help="Read a local JSON snapshot instead of Airtable (offline testing only).")
    ap.add_argument("--write-snapshot", default=None,
                    help="Save the raw Airtable read to this path for reproducibility.")
    ap.add_argument("--production-candidate", action="store_true",
                    help="This run is the production CANDIDATE path (the refresh "
                         "workflow), not the preview dry run. Changes the artefact's "
                         "self-description only. It still writes nothing to production "
                         "and still never writes to Airtable.")
    ap.add_argument("--price-as-of", default=None,
                    help="Judge R-MATCH freshness on this date (YYYY-MM-DD) instead of today "
                         "in Europe/Dublin. For offline tests and reproducible publications.")
    ap.add_argument("--vat-terms-register", default=None,
                    help="Read the supplier-terms VAT register from this path instead of "
                         "atlas-tools/vat-terms-evidence.json. For offline tests only: it lets "
                         "a test exercise the register's refusals without touching the "
                         "production evidence.")
    ap.add_argument("--allow-production-write", action="store_true",
                    help="Refused. Present so that its absence is explicit, not implied.")
    args = ap.parse_args()

    if args.allow_production_write:
        fail("This phase is dry-run only. Production write is not implemented.")
    global PRICE_AS_OF
    if args.price_as_of:
        PRICE_AS_OF = dt.date.fromisoformat(args.price_as_of)
    print(f"  R-MATCH as of {price_as_of().isoformat()} (window {MATCHING_WINDOW_DAYS} days)")
    if args.vat_terms_register:
        global VAT_TERMS_REGISTER
        VAT_TERMS_REGISTER = Path(args.vat_terms_register).resolve()
    vat_terms_register()   # read and vet the register before Atlas is touched

    out = Path(args.out_dir)
    for forbidden in ("recommendation-universe-v1.json", "atlas-match-pool.json",
                      "atlas-recognition-pool.json", "your-plot.html"):
        if (out / forbidden).exists():
            fail(f"Refusing to write into a directory holding {forbidden}.")
    out.mkdir(parents=True, exist_ok=True)

    global VERSION
    if args.production_candidate:
        VERSION = VERSION_CANDIDATE
    if args.snapshot:
        raw = json.loads(Path(args.snapshot).read_text(encoding="utf-8"))
        print(f"Offline snapshot: {args.snapshot}")
    else:
        token = os.environ.get("AIRTABLE_TOKEN")
        if not token:
            fail("AIRTABLE_TOKEN is not set. This script reads it from the environment "
                 "only, and never accepts a credential by any other route.")
        print("Reading Atlas (read-only)…")
        try:
            raw = {
                "products":  fetch_all(token, T_PRODUCTS, PRODUCT_FIELDS),
                "pricing":   fetch_all(token, T_PRICING, PRICING_FIELDS),
                "availability": fetch_all(token, T_AVAIL, AVAIL_FIELDS),
                "featureValues": fetch_all(token, T_FEATVALS, FEATVAL_FIELDS),
                "features":  fetch_all(token, T_FEATURES, FEATURE_FIELDS),
                # ATLAS 487 BATCH 1 · JOB C — "Last Reviewed " carries a TRAILING
                # SPACE in Airtable. That is the field's real name, not a typo;
                # requesting "Last Reviewed" returns nothing. "Organisation
                # Type" was already being fetched and simply never exported.
                # TR-4 — THE GOOGLE IDENTITY FIELDS MUST BE REQUESTED HERE.
                # fetch_all sends an explicit fields[] allowlist, so a field
                # absent from this list is absent from the record, cell()
                # returns None, txt() returns "" and the googleIdentity block
                # below silently emits nothing. The block was correct; it was
                # never given the data. Identity and governance metadata only:
                # no rating, review count, review text or reviewer field is
                # requested here or anywhere else.
                "organisations": fetch_all(token, T_ORGS, ["Organisation Name", "Organisation Type", "Website",
                                                       "Headquarters", "Sources", "Last Reviewed ",
                                                       "Google Place ID", "Google Identity State",
                                                       "Google Identity Verified On",
                                                       "Google Identity Revalidate By"]),
            }
        except Exception as e:
            fail(f"Atlas read failed: {e}")
        if args.write_snapshot:
            Path(args.write_snapshot).write_text(json.dumps(raw), encoding="utf-8")

    orgs = {r["id"]: {"name": txt(cell(r, "Organisation Name"))} for r in raw["organisations"]}
    features = {r["id"]: txt(cell(r, "Feature Name")) for r in raw["features"]}
    ie_feature_ids = {fid for fid, n in features.items() if n.lower() == "irish availability"}
    install_feature_ids = {fid for fid, n in features.items() if n.lower() == "installation model"}

    garden = [p for p in raw["products"]
              if txt(cell(p, "Product Category")) == GARDEN_ROOMS]
    source_count = len(garden)
    print(f"  Garden Rooms read: {source_count}")

    by_product = {"pricing": {}, "availability": {}, "featureValues": {}}
    for key, rows in (("pricing", raw["pricing"]), ("availability", raw["availability"]),
                      ("featureValues", raw["featureValues"])):
        for r in rows:
            for pid in links(r, "Product"):
                by_product[key].setdefault(pid, []).append(r)

    emitted, excluded = [], []
    # ISSUE 005 PIECE D4b — long-form evidence, keyed by canonical product id.
    detail_products = {}
    unclassified_ie = 0
    no_route_count = 0
    for p in sorted(garden, key=lambda r: (txt(cell(r, "Product Name")), r["id"])):
        pid = p["id"]
        fv = by_product["featureValues"].get(pid, [])
        ie_rows = [r for r in fv if set(links(r, "Feature")) & ie_feature_ids] or [
            r for r in fv if "irish availability" in txt(cell(r, "Product Feature Value Name")).lower()]
        install_rows = [r for r in fv if set(links(r, "Feature")) & install_feature_ids]
        q = qualify(p, orgs, by_product["pricing"].get(pid, []),
                    by_product["availability"].get(pid, []), ie_rows,
                    all_feat_rows=fv,   # E3a: fv is EVERY Feature Value for pid
                    install_rows=install_rows)   # Blocker C, 20 Oct 2026
        if not q["evidenceSignals"]["irishAvailabilityClassified"]:
            unclassified_ie += 1
        if q["evidenceSignals"].get("noPublishedIrishRoute"):
            no_route_count += 1

        org_names = [orgs.get(i, {}).get("name", "") for i in links(p, "Organisation")]
        rec = {
            # BRIDGE PIECE 1 — the Match contract. `id` and `name` are the
            # canonical Airtable record id and Product Name, and they sit on
            # EVERY record including excluded ones, so the exclusions audit is
            # identifiable by the same key Match, Compare, My Plot and Product
            # Detail all use.
            "id": pid,
            "name": txt(cell(p, "Product Name")),
            "organisation": next((n for n in org_names if n), None),
            "productId": pid,
            "productCode": txt(cell(p, "Product Code")),
            "productName": txt(cell(p, "Product Name")),
            "productType": txt(cell(p, "Product Type")),
            "productCategory": txt(cell(p, "Product Category")),
            # The structured evidence is preserved, moved to its own key so the
            # flat Match `organisation` above can be the display string the
            # website reads. Nothing is lost.
            "organisationEvidence": [{"id": i, "name": orgs.get(i, {}).get("name", "")}
                                     for i in links(p, "Organisation")],
            "productUrl": txt(cell(p, "Product URL")) or None,
            "verificationStatus": txt(cell(p, "Verification Status")) or None,
            "qualification": q,
        }
        if q["hardBlockers"]:
            excluded.append(rec)
        else:
            price_rows = by_product["pricing"].get(pid, [])
            # ATLAS 487 BATCH 2 PIECE 3 (2G) — was `_, pick = usable_price(...)`,
            # whose tie-break was row order. adjudicate_price() decides on
            # governed evidence or declines.
            adj_state, pick, adj_candidates = adjudicate_price(price_rows)
            # R1 — THE QUOTE-ONLY STATE REACHES THE PAGE.
            #
            # usable_price() has always separated "the supplier prices this
            # by quotation" from "Atlas holds no price", and the runtime has
            # always been able to render it: pnPriceView() tests
            # priceEvidence.quoteOnly before it tests for a missing number.
            # The two were never connected. Measured across the shipped
            # artefacts, 0 of 477 products carried the key, so every
            # quote-only supplier was published as "Price not published" --
            # which says the maker has not published a price, when the maker
            # has published HOW it prices.
            #
            # Computed from the same rows and the same helper. No new
            # inference, no new field in Atlas, no supplier named.
            _px_state, _px_rec = usable_price(price_rows)
            _quote_only = (_px_state == "quote-only")
            # An AMBIGUOUS product still HAS evidence -- two records Atlas
            # cannot choose between -- and none of it is discarded. The record
            # fields stay null because no single record won; the count and the
            # state say what is actually true, so nothing downstream has to
            # infer "no record" from "no number".
            if adj_state == "ambiguous":
                rec["priceEvidence"] = {
                    "base": None, "from": None, "to": None, "currency": None,
                    "priceType": None, "status": None, "includesVat": None,
                    "evidenceScope": None,
                    "adjudication": "ambiguous",
                    # Ambiguity outranks quote-only: two disagreeing numeric
                    # records is a different problem from "priced on enquiry",
                    # and the runtime tests ambiguity first for the same reason.
                    "quoteOnly": False,
                    "candidateCount": len(adj_candidates),
                }
            else:
                # Renamed so the flat numeric `price` Match reads can take that key.
                # The structured evidence is preserved in full, not summarised away.
                rec["priceEvidence"] = None if not pick else {
                    "base": cell(pick, "Base Price"), "from": cell(pick, "Price From"),
                    "to": cell(pick, "Price To"), "currency": cell(pick, "Currency"),
                    "priceType": cell(pick, "Price Type"), "status": cell(pick, "Status"),
                    "includesVat": cell(pick, "Price Includes VAT"),
                    "evidenceScope": cell(pick, "Evidence Scope"),
                    "adjudication": adj_state,
                    "quoteOnly": _quote_only,
                    "candidateCount": len(adj_candidates) or (1 if pick else 0),
                }
            # ---- ISSUE 005 PIECE D2 — THE PIPE STOPS LEAKING ---------------
            # `if key not in carried` discarded every Atlas Feature Value after
            # the first for any key. D1 measured 396 records lost that way
            # across the 490, before any catalogue widening.
            #
            # features[key] KEEPS ITS EXACT SHAPE. Every consumer reads a single
            # object — atlasFeatureRead() and pnVatPosition() in your-plot.html,
            # feature_text() and feature_m2() here, and the i5b/i5c guards — and
            # all of them read .text/.number/.unit. An array would make .text
            # undefined and silently empty the whole C-C3 evidence architecture
            # instead of failing loudly, so the array was rejected on evidence.
            #
            # The complete set is carried alongside, in `records`, and ONLY where
            # Atlas actually holds more than one. Single-record keys are
            # unchanged apart from truth metadata Atlas genuinely has.
            #
            # PRIMARY SELECTION IS UNCHANGED, DELIBERATELY. Nine Garden Rooms
            # have a numeric "Floor Area" record contradicting an "Internal
            # Floor Area" record that says NO AREA PUBLISHED, NOTHING ESTIMATED.
            # Preferring the number would hand each of them an area, move
            # ranking, and overrule a record that explicitly refuses to
            # estimate. D2 records the conflict and leaves the decision to the
            # founder; it does not quietly pick the prettier answer.
            #
            # `records` order is ARRIVAL order and carries NO precedence. Each
            # entry carries its own evidenceScope, confirmationState and status
            # so a consumer can adjudicate on evidence rather than on position.
            carried = {}
            for r in by_product["featureValues"].get(pid, []):
                fname = next((features.get(i, "") for i in links(r, "Feature")), "")
                key = FEATURES_WANTED.get(fname.lower())
                if not key:
                    continue
                # QUALIFICATION v2 — EXPORT HYGIENE. Rendered text only; the
                # number, unit and scope are structural and untouched.
                one = {"text": homeowner_text(cell(r, "Value Text")),
                       "number": cell(r, "Value Number"),
                       "unit": cell(r, "Unit"),
                       "evidenceScope": cell(r, "Evidence Scope")}
                # Fetched by FEATVAL_FIELDS and previously thrown away. Present
                # only where Atlas holds a value, so absent keeps meaning
                # "Atlas holds nothing here" rather than "Atlas holds nothing".
                conf = cell(r, "Confirmation State")
                stat = cell(r, "Status")
                if conf: one["confirmationState"] = conf
                if stat: one["status"] = stat
                one["feature"] = fname or None
                if key not in carried:
                    carried[key] = dict(one)          # primary: selection unchanged
                    carried[key]["records"] = [one]
                else:
                    carried[key]["records"].append(one)

            # A single record needs no set, and naming its Atlas feature is only
            # useful where two aliases competed. Keeping both off the 2,446
            # single-record keys is what holds the payload growth down.
            for _v in carried.values():
                if len(_v["records"]) < 2:
                    _v.pop("records")
                    _v.pop("feature", None)
            rec["features"] = carried

            # ---- ISSUE 005 PIECE D4b — the same carry, into the detail file --
            # Identical D2 semantics: nothing is discarded, colliding evidence
            # is preserved in records[], and truth metadata is kept only where
            # Atlas holds it. This dict never touches `rec`, so no long-form
            # prose can reach the core Match universe.
            detail = {}
            for r in by_product["featureValues"].get(pid, []):
                fname = next((features.get(i, "") for i in links(r, "Feature")), "")
                key = DETAIL_FEATURES_WANTED.get(fname.lower())
                if not key:
                    continue
                # QUALIFICATION v2 — EXPORT HYGIENE, detail artefact.
                one = {"text": homeowner_text(cell(r, "Value Text")),
                       "evidenceScope": cell(r, "Evidence Scope")}
                conf = cell(r, "Confirmation State")
                stat = cell(r, "Status")
                if conf: one["confirmationState"] = conf
                if stat: one["status"] = stat
                one["feature"] = fname or None
                if key not in detail:
                    detail[key] = dict(one)
                    detail[key]["records"] = [one]
                else:
                    detail[key]["records"].append(one)
            for _v in detail.values():
                if len(_v["records"]) < 2:
                    _v.pop("records")
                    _v.pop("feature", None)
            # A product with no long-form evidence is simply absent from the
            # detail artefact. Absent is not an error and not an empty entry.
            # ---- ISSUE 005 PIECE E2 — PROVENANCE ---------------------------
            # `"    Sources"` — the leading spaces are Airtable's field name,
            # not a typo — has been READ by this generator since Piece 5 and
            # never emitted. 363 of 490 products carry it.
            #
            # It is exported as the text Atlas holds, at PRODUCT level, because
            # that is the only attribution the schema supports. No URL parsing,
            # no per-field attribution, no invented relationship between a
            # source and a particular Feature Value.
            src = homeowner_text(cell(p, "    Sources"))
            if src:
                detail_products.setdefault(pid, {})[DETAIL_PROVENANCE_KEY] = {
                    "text": src, "evidenceScope": None}

            if detail:
                detail_products.setdefault(pid, {}).update(detail)

            # ---- BRIDGE PIECE 1 — the flat Match view -----------------------
            # Built from the evidence already gathered above. Added beside the
            # qualification block, never instead of it.
            sig = q["evidenceSignals"]
            # ATLAS 487 BATCH 2 PIECE 3 (2G) — an ambiguous product has no
            # adjudicated record, so it has no number, no currency and no
            # status to report. It stays ELIGIBLE and unpriced, exactly as the
            # eight zero-placeholder records already do since Piece 1.
            num, cur, basis = (None, None, None) if adj_state == "ambiguous" else match_price(pick)
            avail_rows_p = by_product["availability"].get(pid, [])
            rec.update({
                "price": num,                       # numeric or null, never 0-for-unknown
                "currency": cur or ("EUR" if num is not None else None),
                # DEPRECATED. Carries the price record's verification STATUS,
                # never a commercial basis. 19 live readers in your-plot.html
                # depend on it, so it is retained unchanged and is NOT the
                # source of any basis language. Read priceStatus instead.
                "priceBasis": basis,
                "floorAreaM2": feature_m2(carried, "floorArea"),
                "glazing": feature_text(carried, "glazing"),
                "insulation": feature_text(carried, "insulation"),
                "manufactureCountry": feature_text(carried, "countryOfManufacture"),
                "designLanguage": feature_text(carried, "designLanguage"),
                "irishAvailabilityConfirmationState": match_irish_state(sig["irishAvailability"]),
                # your-plot.html's normalizePoolProduct derives the confirmation
                # state from a BOOLEAN `irishAvailability`, not from the string
                # above — measured, not assumed. So the boolean is emitted too,
                # carrying exactly the ruled mapping: confirmed -> true,
                # unavailable -> false, unknown -> absent (never false). The
                # page therefore needs no change to read this contract.
                "irishAvailability": (True if sig["irishAvailability"] == "confirmed"
                                      else False if sig["irishAvailability"] == "unavailable"
                                      else None),
                "availabilityStatus": next(
                    (txt(cell(r, "Availability")) for r in avail_rows_p
                     if txt(cell(r, "Availability"))), None),
                "noPublishedIrishRoute": bool(sig.get("noPublishedIrishRoute")),
                "qualificationTier": q["confidenceTier"],
                # PRICE AXIS, additive and currently unread. The key is
                # priceEvidenceSTATE: `priceEvidence` is already taken by the
                # structured price-record object set above, and overwriting it
                # would destroy Product Detail's evidence.
                "priceEvidenceState": q["priceEvidence"],
                "qualificationCaveats": q["caveats"],
            })
            # PHASE 6C — the governed price contract, additive.
            rec.update(price_governance(pick, adj_state, adj_candidates,
                                        price_rows, carried, pid))
            # NOOK Stage 3A (founder decision 6 Nov 2026): a held price is kept
            # but never matched, compared or shown without its qualification.
            apply_price_presentation_hold(rec, pid)
            # STAGE 3D-D1 — the 3D-C2 VAT basis, re-derived from its register.
            apply_vat_terms_basis(rec, pid)
            finalise_price_state(rec)
            emitted.append(rec)

    gates(garden, emitted, excluded, source_count)
    vat_terms_self_check(emitted)

    tiers = {t: sum(1 for e in emitted if e["qualification"]["confidenceTier"] == t)
             for t in ("HIGH_CONFIDENCE", "WITH_CAVEAT", "LIMITED_EVIDENCE")}
    # QUALIFICATION v2 — the price axis, counted in its own right so the
    # quote-only population is visible rather than buried inside "missing".
    price_axis = {s: sum(1 for e in emitted
                         if e["qualification"]["evidenceSignals"]["price"] == s)
                  for s in ("verified", "present-unverified", "quote-only", "missing")}
    ie = {s: sum(1 for e in emitted + excluded
                 if e["qualification"]["evidenceSignals"]["irishAvailability"] == s)
          for s in ("confirmed", "unknown", "unavailable")}
    blockers = {}
    for e in excluded:
        for b in e["qualification"]["hardBlockers"]:
            blockers[b["code"]] = blockers.get(b["code"], 0) + 1

    # ---- ISSUE 005 PIECE E3a — name every category-adjudicated exclusion ----
    # Operator diagnostics, printed to the run log and never sent to a
    # homeowner. A silent exclusion is indistinguishable from a bug, so each
    # one states the product, the supplier, the phrase Atlas used and the
    # record that authorises it.
    _cat_excluded = [e for e in excluded
                     if any(b["code"] == "E" for b in e["qualification"]["hardBlockers"])]
    print(f"\n  Category-integrity exclusions (Blocker E): {len(_cat_excluded)}")
    for e in _cat_excluded:
        _b = [b for b in e["qualification"]["hardBlockers"] if b["code"] == "E"][0]
        print(f"    {e['productId']}  {e.get('productName') or '?'}"
              f"  [{e.get('organisation') or 'no organisation'}]")
        print(f"      authorised by {_b.get('evidenceRecordId')}: \"{_b.get('evidence')}\"")

    payload = {
        "schema": SCHEMA,
        "version": VERSION,
        "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "sourceBase": BASE_ID,
        "qualificationRuleVersion": RULE_VERSION,
        # Truthful: False only when the caller declares the production
        # candidate path. Preview runs are unchanged.
        "dryRun": not args.production_candidate,
        "sourceGardenRoomCount": source_count,
        "eligibleCount": len(emitted),
        "highConfidenceCount": tiers["HIGH_CONFIDENCE"],
        "withCaveatCount": tiers["WITH_CAVEAT"],
        "limitedEvidenceCount": tiers["LIMITED_EVIDENCE"],
        "excludedCount": len(excluded),
        "exclusionSummaryByReason": blockers,
        "confirmedIrishAvailabilityCount": ie["confirmed"],
        "unknownIrishAvailabilityCount": ie["unknown"],
        "confirmedUnavailableCount": ie["unavailable"],
        "unclassifiedIrishAvailabilityCount": unclassified_ie,
        "noPublishedIrishRouteCount": no_route_count,
        "missingPriceCount": price_axis["missing"],
        # QUALIFICATION v2 — the price axis reported separately from product
        # evidence. quote-only is a published commercial state and is counted
        # as such; it is no longer folded into "missing".
        "priceEvidenceSummary": price_axis,
        "quoteOnlyPriceCount": price_axis["quote-only"],
        # ---- PHASE 6C — PRODUCTION-CANDIDATE METADATA -----------------------
        # organisationCount is the DISTINCT organisations actually represented
        # among the emitted products, not the size of the Organisations table.
        "organisationCount": len({e.get("organisation") for e in emitted
                                  if e.get("organisation")}),
        "governedPriceContractVersion": GOVERNED_CONTRACT_VERSION,
        "governedDigest": governed_digest(emitted),
        "sourceKind": ("airtable-live" if not args.snapshot else "offline-snapshot"),
        "missingProductUrlCount": sum(1 for e in emitted + excluded
                                      if not e.get("productUrl")),
        "products": emitted,
    }
    audit = {"schema": SCHEMA + ".exclusions", "generated": payload["generated"],
             "qualificationRuleVersion": RULE_VERSION,
             "excludedCount": len(excluded), "excluded": excluded}

    payload = redact_tree(payload)   # contact details withheld from published text (contact_redaction.py)
    (out / "garden-room-recommendation-universe-v1.json").write_text(
        json.dumps(payload, indent=2, sort_keys=False) + "\n", encoding="utf-8")
    (out / "garden-room-exclusions-v1.json").write_text(
        json.dumps(audit, indent=2) + "\n", encoding="utf-8")

    # ---- ISSUE 005 PIECE D4b — THE DETAIL EVIDENCE ARTEFACT -----------------
    # Keyed by canonical Airtable product id, which is the ONLY join. No price,
    # no ranking, no qualification, no organisation — nothing that would make
    # this a second copy of the product.
    detail_products = redact_tree(detail_products)   # contact details withheld (contact_redaction.py)
    detail_payload = {
        "schema": SCHEMA + ".detail",
        "version": VERSION,
        "generated": payload["generated"],
        "sourceBase": BASE_ID,
        # ISSUE 005 PIECE E2.1 — the provenance key is a CATEGORY IN THE DATA,
        # so it must be declared here too. E2 added `sources` to every product
        # entry but left this declaration derived from DETAIL_FEATURES_WANTED
        # alone, and the validator correctly refused the file:
        #   "category present in the data but not declared: 'sources'"
        # Publication is all-or-none, so that single undeclared key would have
        # blocked the whole 06:15 run even after the NameError was fixed. This
        # is the same expression the partition writer already uses below.
        "categories": sorted(set(DETAIL_FEATURES_WANTED.values())) + [DETAIL_PROVENANCE_KEY],
        "productCount": len(detail_products),
        "recordCounts": {k: sum(len(v[k].get("records", [None]))
                                for v in detail_products.values() if k in v)
                         for k in sorted(set(DETAIL_FEATURES_WANTED.values()))
                                  + [DETAIL_PROVENANCE_KEY]},
        "products": detail_products,
    }
    (out / "garden-room-detail-evidence-v1.json").write_text(
        json.dumps(detail_payload, indent=2, sort_keys=False) + "\n", encoding="utf-8")

    # ---- ISSUE 005 PIECE E2 — ONE PARTITION PER CATEGORY --------------------
    # Same shape as the combined file, one category each, so the validator and
    # the runtime reader need no special case: a partition IS a detail artefact
    # that happens to declare one category.
    #
    # The combined file above is still written, byte-compatible with D4b, so
    # the currently deployed page keeps working while the runtime moves over.
    # ---- ISSUE 005 PIECE E2a — SUPPLIER EVIDENCE ---------------------------
    # Only organisations actually attributed to an exported Garden Room. The
    # other suppliers in the table are not this artefact's business.
    _linked_orgs = set()
    for _p in garden:
        for _oid in links(_p, "Organisation"):
            _linked_orgs.add(_oid)

    supplier_evidence = {}
    for _r in raw["organisations"]:
        _oid = _r["id"]
        if _oid not in _linked_orgs:
            continue
        _hq = txt(cell(_r, "Headquarters"))
        _rec = {}
        for _key, _label in SUPPLIER_LABELS.items():
            _v = supplier_segment(_hq, _label)
            if _v:
                _rec[_key] = _v
        _src = txt(cell(_r, "Sources"))
        if _src:
            _rec["sources"] = _src
        # ---- ISSUE 007 — SUPPLIER OPERATIONS EVIDENCE ----------------------
        # The Headquarters segments above are governed PROSE with no source and
        # no per-segment date, so nothing derived from them can pass PlotNua's
        # value-AND-source gate. These typed fields are the certified layer:
        # each one is set only from a page whose visible content supports the
        # claim, and each carries that page and the date it was read.
        #
        # Merged here, into `locality`, so it travels with the prose it types
        # and stays inside the partition that NOTHING in the eligibility path
        # reads. The keys are deliberately named apart from the frozen
        # `deliveryConfirmed` / `installationConfirmed` that marketEligibility()
        # branches on, and the validator refuses those names outright.
        #
        # Certification is a human act recorded in a file, not something this
        # generator derives. An organisation absent from the file simply has no
        # typed evidence — which is a finding, not a negative.
        _ops = SUPPLIER_OPS_EVIDENCE.get(_oid)
        if _ops:
            for _k in SUPPLIER_OPS_KEYS:
                _v = _ops.get(_k)
                if isinstance(_v, str) and _v.strip():
                    _rec[_k] = _v.strip()
        if not _rec:
            continue
        # `locality`, NOT `irish`. marketEligibility reads `.irish` and
        # getEligibleAtlasPool filters the pool on it; an empty `.irish` would
        # change the sentence a homeowner reads from "Atlas has not
        # established" to "Atlas read the maker's delivery information", which
        # for these suppliers is not true. Results Eligibility v1 is frozen.
        # ATLAS 487 BATCH 1 · JOBS B and C — two governed Organisation fields,
        # emitted at record TOP LEVEL beside `name`, deliberately NOT inside
        # `locality`. `locality` is the set parsed out of the Headquarters
        # prose blob; these two are structured governed fields and must not be
        # mixed in with parsed text or subjected to segment parsing.
        #
        # Organisation Type is an Airtable single-select. It is carried EXACTLY
        # as governed — no grouping, no maker/intermediary derivation, no
        # sentence. Any such conclusion is a presentation decision for a later
        # Piece, made from this exact value.
        #
        # Last Reviewed is the governed review date and the only honest source
        # for an assessment dateline. Absent stays absent: a missing date is
        # simply not emitted, never replaced by `generated`, by the workflow
        # run time or by today.
        _entry = {
            "name": orgs.get(_oid, {}).get("name", ""),
            "locality": _rec,
        }
        _otype = txt(cell(_r, "Organisation Type"))
        if _otype:
            _entry["organisationType"] = _otype
        _reviewed = txt(cell(_r, "Last Reviewed "))
        if _reviewed:
            _entry["lastReviewed"] = _reviewed
        # GOOGLE IDENTITY — an IDENTIFIER AND A STATE, never reputation content.
        # PlotNua stores a Place ID so Google's own component can fetch and
        # render Google's own rating and reviews. No rating, review count or
        # review text is ever written here.
        #
        # Guarded so this is a no-op until the Airtable fields exist: an absent
        # field yields "" and nothing is emitted. Only "Verified" renders on
        # Results; ambiguous / unresolved / none are carried for internal
        # record and are silent to the homeowner.
        _gpid = txt(cell(_r, "Google Place ID"))
        _gstate = txt(cell(_r, "Google Identity State")).strip().lower()
        if _gpid and _gstate:
            _gi = {"state": _gstate, "placeId": _gpid}
            _gverified = txt(cell(_r, "Google Identity Verified On"))
            if _gverified:
                _gi["verifiedOn"] = _gverified
            # TR-4 — REVALIDATION TARGET. A Place ID is storable indefinitely
            # under Google's published guidance, but a business can move, merge
            # or close, so the record carries the date by which the identity is
            # to be re-proved rather than pretending the ID is eternally true.
            # Same guarded shape: absent field yields "" and nothing is emitted.
            _grevalidate = txt(cell(_r, "Google Identity Revalidate By"))
            if _grevalidate:
                _gi["revalidateBy"] = _grevalidate
            _gbasis = txt(cell(_r, "Google Identity Basis"))
            if _gbasis:
                _gi["basis"] = _gbasis
            _entry["googleIdentity"] = _gi
        supplier_evidence[_oid] = _entry

    # Shaped as a PARTITION, not a special case: same keys, same index entry,
    # same validator run, same atomic publication. Only its per-record shape
    # differs, and that is what the validator dispatches on.
    supplier_evidence = redact_tree(supplier_evidence)   # contact details withheld (contact_redaction.py)
    supplier_doc = {
        "schema": SCHEMA + ".detail",
        "version": VERSION,
        "generated": payload["generated"],
        "categories": [DETAIL_SUPPLIER_KEY],
        "productCount": len(supplier_evidence),
        "products": supplier_evidence,
    }
    _sup_file = (DETAIL_PARTITION_PREFIX + DETAIL_SUPPLIER_KEY
                 + DETAIL_PARTITION_SUFFIX)
    _sup_raw = json.dumps(supplier_doc, indent=2, sort_keys=False) + "\n"
    (out / _sup_file).write_text(_sup_raw, encoding="utf-8")
    print(f"  supplier evidence: {len(supplier_evidence)} organisations, "
          f"{len(_sup_raw)} bytes")

    detail_index = {
        "schema": SCHEMA + ".detail.index",
        "version": VERSION,
        "generated": payload["generated"],
        "partitions": [],
    }
    _all_categories = sorted(set(DETAIL_FEATURES_WANTED.values())) + [DETAIL_PROVENANCE_KEY]
    for _cat in _all_categories:
        _prods = {pid: {_cat: rec[_cat]} for pid, rec in detail_products.items() if _cat in rec}
        if not _prods:
            continue
        _part = {
            "schema": SCHEMA + ".detail",
            "version": VERSION,
            "generated": payload["generated"],
            "sourceBase": BASE_ID,
            "categories": [_cat],
            "productCount": len(_prods),
            "recordCounts": {_cat: sum(len(v[_cat].get("records", [None])) for v in _prods.values())},
            "products": _prods,
        }
        _name = DETAIL_PARTITION_PREFIX + _cat.lower() + DETAIL_PARTITION_SUFFIX
        _text = json.dumps(_part, indent=2, sort_keys=False) + "\n"
        (out / _name).write_text(_text, encoding="utf-8")
        detail_index["partitions"].append({
            "category": _cat, "file": _name,
            "productCount": _prods and len(_prods) or 0,
            "recordCount": _part["recordCounts"][_cat],
            "rawBytes": len(_text.encode("utf-8")),
        })
    # ISSUE 005 PIECE E2a — the supplier partition is a first-class partition:
    # same shape, same validator, same atomic publication. It is declared here
    # so the runtime learns of it the same way it learns of every other, and
    # so it CANNOT be published without being validated.
    detail_index["partitions"].append({
        "category": DETAIL_SUPPLIER_KEY,
        "file": _sup_file,
        "productCount": len(supplier_evidence),
        "recordCount": sum(len(v["locality"]) for v in supplier_evidence.values()),
        "rawBytes": len(_sup_raw),
    })

    (out / DETAIL_INDEX_FILE).write_text(
        json.dumps(detail_index, indent=2, sort_keys=False) + "\n", encoding="utf-8")

    lines = [
        "GARDEN ROOM MATCH QUALIFICATION v1 — DRY RUN",
        f"generated {payload['generated']}   rule {RULE_VERSION}",
        "",
        f"  Garden Rooms read            {source_count:>5}",
        f"  ELIGIBLE                     {len(emitted):>5}",
        f"    High Confidence            {tiers['HIGH_CONFIDENCE']:>5}",
        f"    With Caveat                {tiers['WITH_CAVEAT']:>5}",
        f"    Limited Evidence           {tiers['LIMITED_EVIDENCE']:>5}",
        f"  EXCLUDED — hard blocker      {len(excluded):>5}",
        "",
        "  Irish availability",
        f"    confirmed                  {ie['confirmed']:>5}",
        f"    unknown                    {ie['unknown']:>5}",
        f"    confirmed unavailable      {ie['unavailable']:>5}",
        f"    unclassified lead phrase   {unclassified_ie:>5}   (treated as unknown)",
        f"    no published Irish route   {no_route_count:>5}   (a kind of unknown, never unavailable)",
        "",
        f"  Missing price                 {payload['missingPriceCount']:>5}",
        f"  Missing Product URL           {payload['missingProductUrlCount']:>5}",
        "",
        "  Exclusions by reason",
    ] + [f"    {k}  {v:>5}" for k, v in sorted(blockers.items())] + [
        "", "  NOTHING WAS WRITTEN TO AIRTABLE. NOTHING PRODUCTION WAS TOUCHED.",
    ]
    report = "\n".join(lines) + "\n"
    (out / "garden-room-qualification-report.txt").write_text(report, encoding="utf-8")
    print(report)


if __name__ == "__main__":
    main()
