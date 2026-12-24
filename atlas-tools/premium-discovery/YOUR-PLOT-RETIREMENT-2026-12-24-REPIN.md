# Your Plot shortlist retirement: footer re-pin (24 Dec 2026)

Founder instruction, 24 Dec 2026: the Your Plot garden-room shortlist (the Eircode journey) is retired from public access, and the
footer link `<a href="your-plot.html">Your Plot</a>` becomes `<a href="your-plot.html?myplot=1">My Plot</a>` on every page.
This is the only change to these pages. It is handled the same way as the 29 Nov 2026 Instagram correction (PN-INSTAGRAM-2026-11-29-REPIN.md).

- `prove-premium-garden-room-prices.py`: before re-pinning, the old pin was checked against the old file. The snapshot was then re-pinned with only the footer link target and its label changed.
- `prove-premium-discovery-a-home-for-art.py`: the snapshot must equal the page as released at 0cb456d, so it is unchanged. The guard's BASE-link mapping (`seo_gr2_home`) maps `your-plot.html` to `your-plot.html?myplot=1`. "Your Plot" → "My Plot" is declared in EDITORIAL and ADDED_SENTENCES. Nothing else is relaxed.
- Hidden Bins, Hidden Cars, Driveway Income, Parcel House and Power Station: the hashed footer section (`post_main`) was re-pinned. For each page, the old hash was first checked against the page on main, and the git diff was checked to be only the footer line.
- Living in the Garden, Natural Swimming, Garden Retreat, The Borrowed Garden, Above and Beyond, Home Exchange and Your Home on Screen: the footer string in each snapshot was replaced. Each content guard and its fault test still pass.
