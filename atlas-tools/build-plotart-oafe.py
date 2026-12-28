#!/usr/bin/env python3
"""LotArt campaign page: writes plotart/original-art-for-everyone/index.html
(public at https://plotart.ie/original-art-for-everyone/) with the standard PlotArt header and footer, the page's own ivory
identity (plotart/assets/oafe.css) and the founder-approved master poster, unaltered, as the principal visual: the master PNG itself (byte-identical, carrying
its signed OpenAI C2PA credential) as the fallback and og:image, and two WebP re-encodings of it (hash-bound derivatives in
image-provenance-records.json). Governance 2.0 Rule 2: the poster is a declared AI illustration; by founder decision PN-FDR-2026-12-03-OAFE-POSTER-CAPTION
(this graphic only) it carries no visible caption and its alt text discloses the AI generation instead.
Run atlas-tools/plotart-standard-chrome.py after this builder (the header and footer are applied there).

A campaign invitation while the initiative is in development: no entry mechanism, prize values, dates, confirmed sponsors, campaign artworks or funding claims. Partnership
conversations use the existing business address (hello@plotnua.ie); no form, database or new infrastructure.
Written only while the launch switch oafe_page is on; with it off the page is removed.

  python3 atlas-tools/build-plotart-oafe.py ROOT"""
import html
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plotart_seo as SEO  # noqa: E402
import plotart_shell as S  # noqa: E402

PATH = "original-art-for-everyone/index.html"
TITLE = "LotArt | PlotArt"
DESC = "LotArt is PlotArt’s home for original art giveaways and raffles, with campaigns from PlotArt and its partners."
STATEMENT = "Original art enriches our lives. We want more people to experience the joy of owning it."
MAIL = "mailto:hello@plotnua.ie?subject=" + "Original%20Art.%20For%20Everyone.%20%E2%80%93%20partnership"
POSTER_ALT = ("AI-generated campaign graphic: Original Art. For Everyone. Supporting Irish Artists. PlotArt, "
              "with the PlotArt P drawn in fine flowing lines.")
OG = ('\n<meta property="og:image" content="https://plotnua.ie/plotart/assets/campaign/original-art-for-everyone.png">'
      '\n<meta property="og:image:width" content="1086">\n<meta property="og:image:height" content="1448">'
      '\n<meta property="og:image:alt" content="%s">\n<meta name="twitter:card" content="summary_large_image">'
      '\n<meta name="twitter:image" content="https://plotnua.ie/plotart/assets/campaign/original-art-for-everyone.png">'
      '\n<link rel="preload" as="image" type="image/webp" href="../assets/campaign/original-art-for-everyone-1086.webp" '
      'imagesrcset="../assets/campaign/original-art-for-everyone-720.webp 720w, ../assets/campaign/original-art-for-everyone-1086.webp 1086w" '
      'imagesizes="(max-width: 900px) min(560px, 92vw), 620px">') % html.escape(POSTER_ALT)

TITLE_STYLE = """
<style>
.oafe-title{ margin-bottom:clamp(36px, 5vw, 72px); }
.oafe-title h1{ color:var(--oafe-anth); font-size:clamp(64px, 10vw, 120px); line-height:.9; margin:0 0 20px; }
.oafe-title p{ color:var(--oafe-anth-2); font-size:18px; margin:0; }
.oafe-title p + p{ margin-top:6px; }
</style>"""

BODY = """<div class="oafe">
  <div class="oafe-title">
    <h1>LotArt</h1>
    <p>Original art giveaways and raffles, presented by PlotArt.</p>
    <p>New campaigns from PlotArt and our partners will be announced here.</p>
  </div>
  <section class="oafe-hero" aria-label="Original Art. For Everyone.">
    <figure class="oafe-poster">
      <picture>
        <source type="image/webp" srcset="../assets/campaign/original-art-for-everyone-720.webp 720w, ../assets/campaign/original-art-for-everyone-1086.webp 1086w" sizes="(max-width: 900px) min(560px, 92vw), 620px">
        <img src="../assets/campaign/original-art-for-everyone.png" width="1086" height="1448" alt="%s" fetchpriority="high">
      </picture>
    </figure>
    <div class="oafe-intro">
      <p class="oafe-statement">%s</p>
      <p class="oafe-explainer">Through Original Art. For Everyone., we are inviting an individual or business to sponsor the purchase of an original work by a practising Irish artist at their full agreed price. PlotArt would help the artwork find a home with someone who might otherwise struggle to afford original art.</p>
    </div>
  </section>
  <section class="oafe-benefits" aria-labelledby="oafe-benefits-h">
    <h2 id="oafe-benefits-h">One artwork. Four benefits.</h2>
    <div class="oafe-benefit-grid">
      <div><h3>For the patron</h3><p>An opportunity to champion Irish creativity, help widen access to art and lend their voice to a lasting cultural initiative.</p></div>
      <div><h3>For the sponsor</h3><p>A meaningful way to support Irish creativity, demonstrate generosity, connect with new audiences and receive recognition for making art more accessible.</p></div>
      <div><h3>For the artist</h3><p>A full-price sale, recognition for their creative work and the opportunity to reach new audiences.</p></div>
      <div><h3>For the recipient</h3><p>The opportunity to own an original Irish artwork and enjoy it as part of everyday life.</p></div>
    </div>
  </section>
  <section class="oafe-people" aria-labelledby="oafe-people-h">
    <h2 id="oafe-people-h">The people behind the initiative</h2>
    <p class="oafe-people-note">To be announced as the initiative develops.</p>
    <div class="oafe-people-grid">
      <div class="oafe-person"><div class="oafe-person-space" aria-hidden="true"></div><h3>Patrons</h3></div>
      <div class="oafe-person"><div class="oafe-person-space" aria-hidden="true"></div><h3>Sponsors</h3></div>
      <div class="oafe-person"><div class="oafe-person-space" aria-hidden="true"></div><h3>Artists</h3></div>
      <div class="oafe-person"><div class="oafe-person-space" aria-hidden="true"></div><h3>Recipients</h3></div>
    </div>
  </section>
  <section class="oafe-partner" aria-labelledby="oafe-partner-h">
    <h2 id="oafe-partner-h">Be part of something new.</h2>
    <div class="oafe-partner-body">
      <p>Our ambition is to build a long-term programme of cultural partnerships. Through artist stories, social media and potential press and podcast coverage, we hope to celebrate the work, recognise the sponsor and share the story of the artwork finding its new home, with the recipient's consent.</p>
      <p>We are in the early stages of designing the initiative and welcome ideas from individuals, businesses, cultural patrons and creative partners, including new ways to share the story through poetry, spoken word and other creative approaches. A fair recipient selection process and its terms will be agreed before launch.</p>
      <a class="oafe-link" href="%s" data-pa-track="oafe_partner_email">Partner with us</a>
    </div>
  </section>
</div>""" % (html.escape(POSTER_ALT), html.escape(STATEMENT), MAIL)

FINE = ("LotArt is presented by PlotArt, part of PlotNua. "
        "Artworks in PlotArt galleries are offered by their artists: PlotArt introduces buyers; the artist is the seller.")


def main(root):
    out = os.path.join(root, "plotart", PATH)
    if SEO.switches().get("oafe_page") is not True:
        if os.path.exists(out):
            os.remove(out)
            print("removed", out)
        return
    _p, doc = S.artist_page(PATH, TITLE, DESC, BODY, scripts=("plotart.js",), current="oafe", fine=FINE,
                            styles=("../assets/oafe.css",), body_class="pa-oafe", head_extra=OG + TITLE_STYLE)
    doc = doc.replace('<meta name="theme-color" content="#27282A">', '<meta name="theme-color" content="#F4F0EB">', 1)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(doc)
    print("wrote", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
