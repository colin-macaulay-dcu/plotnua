# PlotNua Instagram handle correction: re-pin (29 Nov 2026)

Founder approval, 29 Nov 2026: PlotNua's Instagram link changes from `https://instagram.com/plotnua` to `https://www.instagram.com/plot.nua/` on every PlotNua page and Premium Discovery snapshot. PlotArt (`@plotart.ie`) is separate and untouched.

The only change is that one string, replaced in 37 pages and 8 Premium snapshots.
- `prove-premium-garden-room-prices.py`: its fingerprinted snapshot was re-pinned after checking that the old pin matched the old file and that old→new differs only by this string.
- `prove-premium-discovery-a-home-for-art.py`: its snapshot must equal the page as released at 0cb456d, so the snapshot is unchanged. Instead, the guard's existing BASE-link mapping (`seo_gr2_home`) also maps the old Instagram URL to the new one, exactly once. Nothing else is relaxed.
- `prove-premium-discovery-hidden-bins.py`: the hashed footer section (`post_main` in `hidden-bins-base.json`) was re-pinned after checking that the old hash matched the released page and that the footer link is the only changed fact.
- Same footer re-pin (old hash verified against the released page; link the only changed fact) for Hidden Cars, Driveway Income, Parcel House and Power Station.
