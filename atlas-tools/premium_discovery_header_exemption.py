#!/usr/bin/env python3
"""Remove only the separately governed PlotNua global header from premium-page proofs.

Premium Discovery guards continue to pin each page's hero and disclosure. The
global header is generated and proved independently by pn_header.py and
prove-global-header.py, so a canonical navigation update must not re-baseline a
premium hero.
"""

import re


HEADER_BLOCK = re.compile(
    r"<!-- PLOTNUA HEADER v2 · (BAR|ROW) · BEGIN.*?"
    r"<!-- PLOTNUA HEADER v2 · \1 · END -->",
    re.S,
)


def strip_global_header(source):
    kinds = HEADER_BLOCK.findall(source)
    if sorted(kinds) != ["BAR", "ROW"]:
        raise ValueError(
            "expected exactly the canonical PlotNua BAR and ROW header blocks; "
            "found %r" % kinds
        )
    return HEADER_BLOCK.sub("", source)
