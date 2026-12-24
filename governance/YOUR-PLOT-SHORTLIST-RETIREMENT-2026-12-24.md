# Your Plot garden-room shortlist: retired from public access (24 Dec 2026)

Founder instruction, 24 Dec 2026: temporarily retire public access to the old Your Plot garden-room shortlist
(the Eircode form and the product results it leads to). My Plot, saved Discoveries and all saved data stay as they are.
This is a temporary retirement: the shortlist code is kept in full so it can return.

## What changed

| Where | Before | Now |
|---|---|---|
| `your-plot.html`, first script in `<head>` | none | `RETIRED = true`: a public visit to the journey is replaced, before anything paints, by Living in the Garden. `?product=<Atlas id>` goes to `discovery-living-in-the-garden.html?yp=<id>`, which opens that building; everything else goes to `#/rooms/`. **Exempt:** `?myplot=1` (My Plot) and `?discovery=residential` (garden-home route). Local development hosts are exempt so the journey's own tests still run. |
| 37 site footers | `<a href="your-plot.html">Your Plot</a>` (the Eircode form) | `<a href="your-plot.html?myplot=1">My Plot</a>` |
| Living in the Garden, Garden Rooms building view (`assets/discovery-gallery/lg-gallery.js`, v=7) | "Open in Your Plot" → `your-plot.html?product=<id>` | removed; `?yp=<id>` handler added |
| Supplier showcases (`suppliers/*.html` and their builders in `supplier-preview-system/`) | "A garden room" → `your-plot.html?discovery=garden-room&via=<slug>` | removed. Where it was the only guided route (NOOK Prefab, Garden Room Ireland, Elm Landscaping) the "Let PlotNua do the homework" option is not shown. The Mobile Pods and Don Modular Homes keep "A garden home"; Gardenhouse24 keeps its WhatsApp route. |
| `atlas-tools/prove-my-plot-view.py` | M8 required footers to open the Eircode journey | M8: footers open My Plot and nothing links to the retired journey. M9: the redirect is first in `<head>`, exempts My Plot and the garden-home route, and the journey code is still present. 17 planted faults caught. |

## Not changed

- The journey's own code in `your-plot.html` (Eircode form, matching, results, enquiries).
- My Plot: the `?myplot=1` view, `plotnua.myplot.v1` and every other saved key on the device.
- Saving a Discovery on any Discovery page.

## To bring the shortlist back

1. In `your-plot.html`, set `RETIRED` to `false` (or delete the block).
2. Restore the "Open in Your Plot" link: pass it as `acts()`'s fourth argument in `lg-gallery.js` (the comment there has the exact markup), and bump the script version.
3. Restore the supplier "A garden room" routes in the six builders (each has a dated comment) and rebuild those pages.
4. Decide the footer label: My Plot, Your Plot, or both.
5. Update M8 and M9 in `atlas-tools/prove-my-plot-view.py`.
