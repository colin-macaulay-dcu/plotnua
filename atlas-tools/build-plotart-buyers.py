#!/usr/bin/env python3
"""Build/check the PlotArt buyer pages from reviewed copy and approved public exports."""
import html
import re
import sys
from pathlib import Path

import plotart_seo as SEO
import plotart_search_content as C

ROOT = Path(__file__).resolve().parent.parent
SORT_CSS = 'assets/plotart-sort.css'
SORT_JS = 'assets/plotart-sort.js'
COUNTY_CSS = 'assets/plotart-county.css'
COUNTY_JS = 'assets/plotart-county.js'
CSS = '''/* PlotArt buyer pages: editorial reading and uncropped original work. */
.pa-guide-hero{padding:76px 0 60px;border-bottom:1px solid var(--line,rgba(237,235,231,.14))}
.pa-guide-hero h1{font-family:var(--serif);font-weight:400;font-size:clamp(44px,6vw,82px);line-height:1.03;letter-spacing:-.025em;margin:16px 0 26px;max-width:920px}
.pa-guide-hero .pa-lede{max-width:780px}.pa-guide-actions{display:flex;gap:14px;flex-wrap:wrap;margin-top:28px}
.pa-guide-jumps{display:flex;flex-wrap:wrap;gap:12px 26px;padding:28px 0;border-bottom:1px solid rgba(237,235,231,.14);font-size:14px}
.pa-guide-section{padding:58px 0;border-bottom:1px solid rgba(237,235,231,.12)}
.pa-guide-reading{max-width:820px}.pa-guide-section h2{font-family:var(--serif);font-size:clamp(30px,3.5vw,44px);font-weight:400;line-height:1.15;margin:0 0 24px}
.pa-guide-section h3{font-size:19px;line-height:1.35;margin:28px 0 10px}.pa-guide-section p,.pa-guide-section li{line-height:1.8}
.pa-guide-section p{margin:0 0 18px}.pa-guide-section ul,.pa-guide-section ol{padding-left:24px}.pa-guide-section li+li{margin-top:12px}
.pa-guide-note{font-size:14px;opacity:.8}.pa-guide-callout{padding:26px;border-left:2px solid #EDEBE7;background:rgba(237,235,231,.035);margin:28px 0}
.pa-guide-callout p:last-child{margin-bottom:0}.pa-guide-table{overflow-x:auto;margin:28px 0;max-width:100%}.pa-guide-table:focus-visible{outline:2px solid #EDEBE7;outline-offset:4px}
.pa-guide-table table{width:100%;border-collapse:collapse;text-align:left;min-width:520px}.pa-guide-table caption{text-align:left;font-size:14px;margin-bottom:14px}
.pa-guide-table th,.pa-guide-table td{border-bottom:1px solid rgba(237,235,231,.15);padding:16px 14px;vertical-align:top}.pa-guide-table tbody th{font-weight:400}.pa-guide-table td:last-child{white-space:nowrap}
.pa-guide-works{list-style:none!important;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px 28px;padding:0!important;margin:34px 0}
.pa-guide-works li{margin:0!important;min-width:0}.pa-guide-art{display:flex;align-items:center;justify-content:center;min-height:320px;background:rgba(237,235,231,.025);padding:18px}
.pa-guide-art img{display:block;width:100%;height:360px;object-fit:contain;object-position:center}.pa-guide-works h3{font-family:var(--serif);font-size:27px;font-weight:400;margin:20px 0 10px}
.pa-guide-works p{font-size:14px;line-height:1.6;margin-bottom:8px}.pa-guide-related{display:flex;gap:14px;flex-wrap:wrap;padding:40px var(--gut) 60px}
.pa-guide-available{padding-top:0}.pa-band{border-top:1px solid var(--line,rgba(237,235,231,.14));padding-top:34px;max-width:1080px}
.pa-band .pa-band-h{font-family:var(--sans);font-size:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--stone,#b8b6b2);margin:0 0 18px}
.pa-band-list{list-style:none!important;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:28px 22px;padding:0!important;margin:0 0 18px}
.pa-band-list li{margin:0!important;min-width:0}.pa-band-art{display:flex;align-items:center;justify-content:center;aspect-ratio:1;background:rgba(237,235,231,.025);padding:12px}
.pa-band-art img{display:block;width:100%;height:100%;object-fit:contain;object-position:center}
.pa-band-label{font-size:12px;letter-spacing:.06em;color:var(--stone,#b8b6b2);margin:12px 0 4px}.pa-band-t{font-family:var(--serif);font-size:21px;line-height:1.2;margin:0 0 4px}
.pa-band-t a{text-decoration:none}.pa-band-m{font-size:14px;line-height:1.5;margin:0}.pa-band-more{font-size:15px;margin:0}
.pa-international-quote{display:inline-flex;align-items:center;min-height:44px;font-size:14px;text-underline-offset:.2em}
.pa-international-feature{display:grid;grid-template-columns:1.15fr 1fr;align-items:center;gap:clamp(24px,5vw,72px);margin:28px 0 42px;padding-bottom:38px;border-bottom:1px solid var(--line)}
.pa-international-feature .pa-band-art{min-width:0}.pa-international-feature h3{font-family:var(--serif);font-size:clamp(28px,4vw,47px);font-weight:400;margin:12px 0 18px}
.pa-international-feature .pa-band-t,.pa-international-feature .pa-band-m{margin-bottom:4px}.pa-international-feature .pa-international-portfolio{margin:8px 0 0}
@media(max-width:700px){.pa-international-feature{grid-template-columns:1fr}}
@media(max-width:900px){.pa-band-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.pa-guide-hero{padding:44px 0 38px}.pa-guide-section{padding:40px 0}.pa-guide-works{grid-template-columns:1fr;gap:38px}.pa-guide-art img{height:auto;max-height:520px}.pa-guide-art{min-height:0}.pa-guide-callout{padding:20px}.pa-guide-jumps{gap:12px 20px}.pa-guide-actions .pa-btn{max-width:100%;white-space:normal}}
'''

BUY = '''
<section class="pa-guide-hero"><div class="pa-wrap">
<p class="pa-eyebrow">PlotArt · A buyer’s guide</p>
<h1>Buying original art<br>in Ireland.</h1>
<p class="pa-lede">Find a work you want to live with. Understand what you’re buying, what the price includes and how to take the next step with the artist.</p>
<div class="pa-guide-actions"><a class="pa-btn pa-btn--solid" href="artworks/">Browse available Irish art →</a><a class="pa-btn pa-btn--ghost" href="original-art-under-500/">Explore affordable original art →</a><a class="pa-btn pa-btn--ghost" href="#art-prices">See current artwork prices ↓</a></div>
<nav class="pa-guide-jumps" aria-label="In this guide"><a href="#where-to-buy">Where to buy</a><a href="#original-or-print">Originals and prints</a><a href="#art-prices">Art prices</a><a href="#choose-art">Choosing a work</a><a href="#how-to-buy">How to enquire</a></nav>
</div></section>
<section class="pa-guide-section" id="where-to-buy"><div class="pa-wrap pa-guide-reading">
<p class="pa-eyebrow">Start with the artist</p><h2>Where can you buy original Irish art?</h2>
<p>You can explore work through an artist’s own studio or website, a physical gallery, an exhibition or an online gallery. The useful starting point is a particular artist and a particular work: who made it, what it is, whether it is available and who will arrange the sale.</p>
<p>PlotArt brings individual artists’ galleries together online. You can read their biographies, see each artwork in full and check its stated medium, dimensions, asking price and availability. When a piece interests you, send an enquiry through PlotArt to the artist.</p>
<div class="pa-guide-callout"><h3>How buying through PlotArt works</h3><p>Each artist is the seller of their own work. Selected works can be bought online through PlotArt’s secure checkout, with insured delivery within the Republic of Ireland included in the displayed price; seller details and returns arrangements are shown before you pay. For any work, you can enquire with the artist and agree the sale directly, including collection or delivery. An enquiry is a way to ask questions; it is not a purchase or a reservation.</p></div>
<p>For names you already know, use <a href="gallery/">the A–Z of artists in the Artists’ Gallery</a>. If you are beginning with a style, explore <a href="abstract-contemporary-art-ireland.html">abstract and contemporary Irish art</a>. To see every work currently on offer in one place, browse <a href="artworks/">all available artworks</a>.</p>
</div></section>
<section class="pa-guide-section" id="original-or-print"><div class="pa-wrap pa-guide-reading">
<h2>Original painting, original print or reproduction?</h2>
<p>Read the description rather than relying on the word “print” alone. An original print can be a work made through a printmaking process; a reproduction reproduces the image of another artwork. A monoprint may be a unique work, while an edition may contain a stated number of impressions. The artist’s description should explain the particular piece.</p>
<p>Ask what you will receive: a unique work, an editioned print or a reproduction; the materials and support; any edition number; and whether it is signed. If the description combines processes, such as printmaking with hand-applied paint, ask the artist to explain how that work was made.</p>
<p>These distinctions matter when comparing prices. Two pieces with similar colours and dimensions may be different kinds of object. For background on the terminology, see the <a href="https://www.nationalgalleries.org/art-and-artists/glossary-terms/monoprint-0">National Galleries of Scotland’s introduction to monoprints</a>.</p>
</div></section>
<section class="pa-guide-section" id="art-prices"><div class="pa-wrap">
<div class="pa-guide-reading"><p class="pa-eyebrow">The price of a particular work</p><h2>How much does original art cost in Ireland?</h2>
<p>There is no single price that describes original Irish art. Compare the asking price of the specific work with its medium, size, whether it is unique or editioned, the artist’s practice and what is included. A small reproduction and a large, unique work are different purchases.</p>
<p>On PlotArt, the artist supplies the asking price. “Price on request” means you need to ask the artist for that information. The list below shows available works and the prices currently published in their galleries.</p></div>
COLLECTION
<div class="pa-guide-reading"><h3>Compare the total cost</h3><ul><li><strong>Framing:</strong> is the work framed, and are the stated dimensions for the artwork or the frame?</li><li><strong>VAT:</strong> does the quoted total include any VAT that applies?</li><li><strong>Collection or delivery:</strong> who arranges it, where can the work be sent and what will it cost?</li><li><strong>Installation:</strong> does the work need particular fixings or professional installation, and who arranges that?</li></ul>
<p>Ask for the agreed work, price and arrangements in writing before paying. Choose a piece for its artistic and personal appeal.</p></div>
</div></section>
<section class="pa-guide-section" id="choose-art"><div class="pa-wrap pa-guide-reading">
<h2>Choosing a painting or artwork for your home</h2>
<p>For a room-by-room approach, read <a href="choose-art-for-living-room.html">how to choose art for your living room</a>, with a printable buying checklist.</p>
<p>Compare proportions before choosing a work with the free <a href="art-size-calculator.html">PlotArt art size calculator</a>. Enter the furniture or clear wall width and the outer artwork dimensions to see the relationship.</p>
<p>Looking for a statement piece? Browse <a href="large-artworks/">large original artworks</a> of 100 cm or more.</p>
<p>Buying a first original or a gift? Browse <a href="original-art-under-500/">original art for smaller budgets</a>. Drawn to place? See <a href="landscape-paintings-ireland/">landscape paintings</a> by artists based or working in Ireland.</p>
<p>Ready for a first significant purchase? See <a href="original-art-under-1000/">original art for a first significant purchase</a> and the guide to <a href="collecting-art-ireland/">starting an art collection</a>. By medium: <a href="oil-paintings-ireland/">oil paintings</a>, <a href="original-prints-ireland/">original prints and limited editions</a> and <a href="mixed-media-art-ireland/">mixed media and collage</a>. Buying for a workplace? See <a href="art-for-offices/">art for offices</a>.</p>
<ol><li><strong>Begin with your response.</strong> Spend time with the image and the artist’s description. Look for something you want to return to, beyond a colour match.</li><li><strong>Measure the space.</strong> Check the artwork’s actual dimensions and any frame dimensions. Mark the outline on the wall with removable paper to help judge the scale.</li><li><strong>Read the medium and support.</strong> A work on paper, a canvas and a sculptural object can need different display arrangements. Ask the artist about care, light and hanging.</li><li><strong>Look closely.</strong> Ask for additional photographs or details if surface, texture, condition or colour is important to your decision. A screen cannot show every quality of a physical work.</li><li><strong>Confirm the details.</strong> Availability can change. Ask about the exact piece, the total price and whether an in-person viewing can be arranged.</li></ol>
</div></section>
<section class="pa-guide-section" id="how-to-buy"><div class="pa-wrap pa-guide-reading">
<h2>Ready to ask about a work?</h2><p>Open the artwork page. Where online purchase is available, you can add the work to your basket; otherwise choose “Enquire to purchase”. PlotArt passes enquiries to the artist so they can reply directly.</p>
<div class="pa-guide-callout"><h3>A useful first enquiry</h3><p>Is this work still available? Could you confirm the total price, whether it is framed, the overall dimensions and the collection or delivery options? I would also like to know whether a viewing is possible.</p></div>
<p>Buying from outside the Republic of Ireland? Read our <a href="buy-irish-art-from-abroad.html">guide to buying Irish art from abroad</a> for delivery enquiries and practical information.</p>
<p>Take the time you need to understand the work and the arrangements. Each artist’s gallery is a starting point for that conversation.</p>
</div></section>
'''

ABSTRACT = '''
<section class="pa-guide-hero"><div class="pa-wrap">
<p class="pa-eyebrow">PlotArt · Explore the work</p><h1>Abstract &amp; contemporary<br>Irish art.</h1>
<p class="pa-lede">Colour, shape, surface and gesture. Discover work that gives you something new to notice, and meet the artists behind it.</p>
<div class="pa-guide-actions"><a class="pa-btn pa-btn--solid" href="#available-work">Explore available work ↓</a><a class="pa-btn pa-btn--ghost" href="buy-original-art-ireland.html">Read the buying guide →</a></div>
<nav class="pa-guide-jumps" aria-label="On this page"><a href="#available-work">Available work</a><a href="#abstract-art">What is abstract art?</a><a href="#contemporary-art">What is contemporary art?</a><a href="#look-at-art">Looking and choosing</a></nav>
</div></section>
<section class="pa-guide-section" id="available-work"><div class="pa-wrap"><p class="pa-eyebrow">From the published collection</p><h2>A starting point for discovery.</h2>
COLLECTION
</div></section>
<section class="pa-guide-section" id="abstract-art"><div class="pa-wrap pa-guide-reading">
<h2>What is abstract art?</h2><p>Abstract art gives colour, shape, line, texture and relationships between forms a central role. It may move away from a recognisable subject or work without a depicted subject at all. You do not have to identify a scene or an object before responding to it.</p>
<p>For a starting definition, the <a href="https://imma.ie/what-is-art/glossary-of-art-terms/">Irish Museum of Modern Art’s glossary</a> describes abstract art through its emphasis on formal elements rather than depicting subject matter.</p>
<p>When exploring abstract paintings or works on paper, notice where your eye moves, how marks relate to each other and what changes when you look again. An artist’s title or statement can offer another way into the work, without having to settle its meaning for you.</p>
</div></section>
<section class="pa-guide-section" id="contemporary-art"><div class="pa-wrap pa-guide-reading">
<h2>What is contemporary Irish art?</h2><p>Contemporary art refers broadly to current and recent artistic practice. It is not one visual style: it can include painting, printmaking, drawing, sculpture, installation and other approaches. Contemporary work can be abstract or figurative.</p>
<p><a href="https://imma.ie/what-is-art/series-1-1970-now/modern-and-contemporary-art/">IMMA’s introduction to modern and contemporary art</a> explains why the terms overlap in everyday use but describe different ideas in art history.</p>
<p>On PlotArt, begin with an individual artist’s work and account of their practice. The gallery brings their biography, images, medium, dimensions, availability and enquiry route together.</p>
</div></section>
<section class="pa-guide-section" id="look-at-art"><div class="pa-wrap pa-guide-reading">
<h2>How to choose abstract art you want to live with</h2>
<h3>Look at the whole work, then its details</h3><p>Give the composition time before moving to the next image. Look for contrasts, repeated forms and shifts in colour or surface. Explore other works by the artist to see what connects them and what changes.</p>
<h3>Check the physical object</h3><p>“Abstract” describes an approach, rather than a material or a guarantee of uniqueness. Check whether a piece is a painting, an original print, a mixed-media work or a reproduction. Read the dimensions and ask about framing and display.</p>
<h3>Consider scale as well as colour</h3><p>A large work can change the balance of a space; a smaller work can invite a closer encounter. Measure the place you have in mind and consider the distance from which you will usually see it. Ask the artist for more information if you cannot judge the scale from the photographs.</p>
<h3>Make the enquiry specific</h3><p>Ask about the exact piece you like: its availability, total price, materials, framing and collection or delivery. Where a viewing is possible, the artist can explain how to arrange it. PlotArt passes enquiries to the artist, who is the seller.</p>
<p>For price comparisons, originals and editions, and practical questions before buying, read <a href="buy-original-art-ireland.html">Buying original art in Ireland</a>.</p>
</div></section>
'''

import plotart_living_room_content as LIVING

INTERNATIONAL = '''
<section class="pa-guide-hero"><div class="pa-wrap">
<p class="pa-eyebrow">PlotArt · International collectors</p>
<h1>Buy Irish art<br>from abroad.</h1>
<p class="pa-lede">For anyone with a connection to Ireland, discover original work that captures its places and everyday life. Ask the artist for a delivery quote to the USA, Germany or wherever you call home.</p>
<div class="pa-guide-actions"><a class="pa-btn pa-btn--solid" href="#selection">Explore the collection ↓</a><a class="pa-btn pa-btn--ghost" href="#how-to-enquire">How overseas delivery works ↓</a><a class="pa-btn pa-btn--ghost" href="irische-kunst-kaufen.html" lang="de">Auf Deutsch →</a></div>
</div></section>
<section class="pa-guide-section" id="selection" aria-labelledby="international-selection"><div class="pa-wrap">
<h2 id="international-selection">Ireland, in Original Art</h2>
<p>From seaweed gathering on Inis Mór to the river and marshes of Sligo. Explore work inspired by the places and details that stay with us.</p>
<p class="pa-guide-note">Artwork prices are in euro. Delivery is quoted separately. Open a work for its framing details and artist statement.</p>
COLLECTION
</div></section>
<section class="pa-guide-section" id="find-art"><div class="pa-wrap pa-guide-reading">
<h2>A connection to Ireland, wherever you live.</h2>
<p>Whether Ireland is home, part of your heritage or somewhere that inspires you, there is more to discover than familiar landscapes. Explore the work of individual artists and their own interpretations of place, identity, colour and daily life.</p>
<div class="pa-guide-actions"><a class="pa-btn pa-btn--ghost" href="gallery/">Contemporary →</a><a class="pa-btn pa-btn--ghost" href="spaces/">Spaces →</a><a class="pa-btn pa-btn--ghost" href="being/">Being →</a><a class="pa-btn pa-btn--ghost" href="everyday/">Everyday →</a></div>
<p class="pa-guide-note">You can also browse <a href="landscape-paintings-ireland/">landscape paintings</a>, <a href="abstract-contemporary-art-ireland.html">abstract and contemporary art</a> or <a href="original-art-under-500/">original art for smaller budgets</a>.</p>
</div></section>
<section class="pa-guide-section" id="destinations"><div class="pa-wrap pa-guide-reading">
<h2>Buying Irish art internationally</h2>
<p>International delivery is by enquiry. The artist is the seller and must confirm whether delivery is possible for your chosen artwork and address. The Republic of Ireland online purchase option does not cover overseas delivery.</p>
<h3>United States and Canada</h3><p>Include your destination and ZIP or postal code. Ask the artist to confirm insured shipping, the estimated delivery time and any import charges before you pay. Selected works above show dimensions in both centimetres and inches.</p>
<h3>United Kingdom</h3><p>Confirm whether the destination is Northern Ireland or Great Britain. Ask the artist to establish the delivery arrangements, costs and any customs documentation before you agree to buy.</p>
<h3>Germany and the rest of Europe</h3><p>Tell the artist the destination country and postal code. Delivery options can differ according to the artwork and destination. Buyers in Germany can also read our <a href="irische-kunst-kaufen.html" lang="de">Hinweise zum Versand nach Deutschland</a>.</p>
<h3>Australia and other destinations</h3><p>Ask whether the artist can arrange suitable transport and packing for your address, especially for large, glazed or particularly fragile pieces. Availability and timing must be confirmed individually.</p>
</div></section>
<section class="pa-guide-section" id="delivery"><div class="pa-wrap pa-guide-reading">
<h2>What to confirm before buying</h2>
<ul><li><strong>Total price:</strong> artwork, packing, transport and any associated charges. The listed Irish price does not establish an international delivered price.</li><li><strong>Currency:</strong> displayed prices are in euro. Check conversion and any payment-provider fees before paying.</li><li><strong>Artwork and packing:</strong> confirm the exact medium, dimensions, framing and appropriate packing.</li><li><strong>Insured transport:</strong> ask which carrier will be used, what transit cover is provided, delivery timing, and how to report damage.</li><li><strong>Import charges and returns:</strong> establish who is responsible for any customs, taxes or clearance charges, how returns would work and the cost of returning the artwork.</li></ul>
<p>If specialist transport is needed, explore <a href="services.html">independent art services and providers</a>. Confirm the arrangements and total in writing with the artist before paying.</p>
<div class="pa-guide-callout"><h3>Delivery in Ireland</h3><p>Selected artworks available for online purchase include insured Republic of Ireland delivery in the displayed price; check the artwork’s label for its geographic scope. Overseas orders require a separate enquiry and agreement.</p></div>
</div></section>
<section class="pa-guide-section" id="how-to-enquire"><div class="pa-wrap pa-guide-reading">
<h2>Ask about an artwork</h2>
<ol><li>Find the artwork you love in the collection.</li><li>Open its page and select “Enquire to purchase”.</li><li>Include your destination country and postal code, and ask whether delivery can be arranged. The artist will need to confirm the final price and arrangements before any payment.</li></ol>
<div class="pa-guide-callout"><h3>Example enquiry</h3><p>I’m interested in this artwork and live in [country, postal code]. Would you be able to arrange delivery? Could you confirm the total price, insured transport options, estimated timing and any additional costs?</p></div>
<div class="pa-guide-actions"><a class="pa-btn pa-btn--solid" href="artworks/">Find your artwork →</a><a class="pa-btn pa-btn--ghost" href="buy-original-art-ireland.html">Read our buying guide →</a></div>
</div></section>
'''

INTERNATIONAL_GERMAN = '''
<section class="pa-guide-hero"><div class="pa-wrap">
<p class="pa-eyebrow">PlotArt · Für Kunstinteressierte in Deutschland</p>
<h1>Originale irische Kunst kaufen</h1>
<p class="pa-lede">Entdecken Sie zeitgenössische Kunst aus Irland, von der Küste auf Inis Mór bis zur Flusslandschaft von Sligo. Über PlotArt können Sie direkt bei den Künstlerinnen und Künstlern nach dem Versand nach Deutschland fragen.</p>
<div class="pa-guide-actions"><a class="pa-btn pa-btn--solid" href="#selection">Werke entdecken ↓</a><a class="pa-btn pa-btn--ghost" href="#versand">Versand nach Deutschland ↓</a><a class="pa-btn pa-btn--ghost" href="buy-irish-art-from-abroad.html" lang="en">English →</a></div>
</div></section>
<section class="pa-guide-section" id="selection" aria-labelledby="international-selection"><div class="pa-wrap">
<h2 id="international-selection">Irland in der Kunst</h2>
<p>Irische Landschaftsbilder und Küstenmotive, ausgewählt aus den Galerien von PlotArt.</p>
<p class="pa-guide-note">Die Preise sind in Euro angegeben. Versandkosten werden separat berechnet. Die verlinkten Werkseiten sind auf Englisch und enthalten Angaben zur Rahmung, sofern verfügbar.</p>
COLLECTION
</div></section>
<section class="pa-guide-section" id="versand"><div class="pa-wrap pa-guide-reading">
<h2>Versand nach Deutschland anfragen</h2>
<ol><li>Wählen Sie ein Werk aus und klicken Sie auf „Versandkosten anfragen“.</li>
<li>Ergänzen Sie Ihre Postleitzahl und fragen Sie nach dem Gesamtpreis inklusive Verpackung und versichertem Versand, der voraussichtlichen Lieferzeit und den Rückgabebedingungen.</li>
<li>Die Künstlerin oder der Künstler verkauft das Werk und bestätigt die Lieferbedingungen sowie die Zahlungsart vor dem Kauf.</li></ol>
<p>Der Online-Kauf auf PlotArt gilt für Lieferungen innerhalb der Republik Irland. Für Lieferungen nach Deutschland vereinbaren Sie den Versand direkt mit der Künstlerin oder dem Künstler.</p>
<p><a href="landscape-paintings-ireland/" hreflang="en">Weitere Landschaftsbilder entdecken</a> · <a href="coastal-art-ireland/" hreflang="en">Weitere Küstenmotive entdecken</a></p>
</div></section>
'''

PAGES = {
    SEO.INTERNATIONAL_PATHS[0]: ('Buy Irish Art from Abroad | Irish Landscapes | PlotArt',
        'Discover original Irish landscapes, coastal art and work inspired by life in Ireland. Request a delivery quote for the USA, Germany or another destination.', INTERNATIONAL),
    SEO.INTERNATIONAL_PATHS[1]: ('Originale irische Kunst kaufen | Versand nach Deutschland | PlotArt',
        'Entdecken Sie originale Landschaftsbilder und Küstenmotive aus Irland. Fragen Sie einen versicherten Versand nach Deutschland direkt bei den Kunstschaffenden an.', INTERNATIONAL_GERMAN),
    LIVING.PATH: (LIVING.TITLE, LIVING.DESCRIPTION, LIVING.BODY),
    'buy-original-art-ireland.html': ('Buy Original Irish Art | Prices & Buying Guide | PlotArt',
        'Where to buy original Irish art, how artwork prices work and what to ask before buying. Explore live artist-supplied prices and enquire through PlotArt.', BUY),
    'abstract-contemporary-art-ireland.html': ('Abstract & Contemporary Irish Art | PlotArt',
        'Explore abstract and contemporary Irish art, discover available work and meet the artists. Read a practical introduction to choosing original artwork.', ABSTRACT),
}


def render(path, packages):
    title, desc, body = PAGES[path]
    language = 'de' if path == SEO.INTERNATIONAL_PATHS[1] else 'en-IE'
    indexable = SEO.indexable(path, SEO.switches())
    if path in C.HUB_META:     # SEO and analytics package (26 Nov 2026): generated title and description (section 2.4)
        title, desc = C.hub_meta(path, packages)
    home = (ROOT / 'plotart/index.html').read_text()
    header = re.search(r'<header class="pa-head.*?</header>', home, re.S).group(0)
    header = header.replace(' aria-current="page"', '')
    footer = re.search(r'<footer class="pa-foot[^"]*">.*?</footer>', home, re.S).group(0)
    head = home.split('<head>', 1)[1].split('</head>', 1)[0].replace('\n<link rel="stylesheet" href="assets/plotart-join.css">', '').replace('\n<link rel="stylesheet" href="assets/plotart-home.css">', '').replace('\n<link rel="stylesheet" href="assets/plotart-galleries.css">', '').replace('\n<link rel="stylesheet" href="assets/plotart-beyond.css">', '')  # the Join styles (14 Nov 2026), featured-artwork styles (17 Nov 2026), gallery-entrance styles (24 Nov 2026) and Beyond the Gallery styles (25 Nov 2026) belong to the homepage only
    head = re.sub(r'<title>.*?</title>', '<title>'+html.escape(title)+'</title>', head)
    for kind, key, value in [('name','description',desc),('property','og:title',title),('property','og:description',desc),('name','twitter:title',title),('name','twitter:description',desc),('property','og:url',SEO.canonical(path))]:
        head = re.sub(r'<meta '+kind+'="'+key+'" content="[^"]*">', '<meta '+kind+'="'+key+'" content="'+html.escape(value,quote=True)+'">', head)
    head = re.sub(r'<link rel="canonical" href="[^"]+">', '<link rel="canonical" href="'+SEO.canonical(path)+'">', head)
    if not indexable:
        head = head.replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">')
        head = re.sub(r'<link rel="canonical" href="[^"]+">\n?', '', head)
    head += '<link rel="stylesheet" href="assets/plotart-guides.css">\n'
    if path in SEO.INTERNATIONAL_PATHS and indexable:
        for alternate_language, alternate_path in zip(('en', 'de'), SEO.INTERNATIONAL_PATHS):
            head += f'<link rel="alternate" hreflang="{alternate_language}" href="{SEO.canonical(alternate_path)}">\n'
    if language == 'de':
        head = head.replace('content="en_IE"', 'content="de_DE"')
    price_sort = path == 'abstract-contemporary-art-ireland.html'
    if price_sort:
        head += '<link rel="stylesheet" href="'+SORT_CSS+'">\n'
        head += '<link rel="stylesheet" href="'+COUNTY_CSS+'">\n'
    if 'COLLECTION' in body:
        body = body.replace('COLLECTION', C.BEGIN+'\n'+C.content(path,packages)+'\n'+C.END)
    if path == LIVING.PATH:
        head += '<style>.pa-living-example{margin:34px 0}.pa-living-example img{display:block;width:100%;height:auto}.pa-living-example figcaption{font-size:14px;line-height:1.65;max-width:820px;margin-top:16px;opacity:.85}</style>\n'
    related = '<div class="pa-wrap pa-guide-related"><a class="pa-btn pa-btn--ghost" href="gallery/">Contemporary Irish art →</a><a class="pa-btn pa-btn--ghost" href="spaces/">Irish landscape &amp; seascape art →</a><a class="pa-btn pa-btn--ghost" href="being/">Irish figurative art &amp; portraiture →</a><a class="pa-btn pa-btn--ghost" href="everyday/">Animal, still life &amp; boat art →</a><a class="pa-btn pa-btn--ghost" href="'+('abstract-contemporary-art-ireland.html' if path == 'buy-original-art-ireland.html' else 'buy-original-art-ireland.html')+'">'+('Abstract &amp; contemporary art →' if path.startswith('buy-') else 'Buying art &amp; prices →')+'</a></div>'
    german = language == 'de'
    skip = 'Zum Inhalt' if german else 'Skip to content'
    shell_language = ' lang="en"' if german else ''
    content_language = ' lang="de"' if german else ''
    related = '' if german else related
    return f'<!DOCTYPE html>\n<html lang="{language}" class="no-js">\n<head>'+head+f'</head>\n<body class="pa"{shell_language}>\n<a class="pa-skip" href="#main"{content_language}>{skip}</a>\n'+header+f'\n<main id="main" class="pa-guide"{content_language}>'+body+related+'</main>\n'+footer+'\n<script src="assets/plotart.js" defer></script>\n'+('<script src="'+SORT_JS+'" defer></script>\n<script src="'+COUNTY_JS+'" defer></script>\n' if price_sort else '')+'<script src="/assets/identity/pn-menu.js?v=1" defer></script>\n</body>\n</html>\n'


def main():
    packages=SEO.public_packages(ROOT)
    expected={ROOT/'plotart'/p:render(p,packages) for p in PAGES}
    expected[ROOT/'plotart/assets/plotart-guides.css']=CSS
    if '--check' in sys.argv:
        bad=[str(p.relative_to(ROOT)) for p,t in expected.items() if not p.exists() or p.read_text()!=t]
        if bad:raise SystemExit('BUYER GUIDES · differ from reviewed source: '+', '.join(bad))
        print('BUYER GUIDES · OK — pages and styles match reviewed copy and public collection; nothing written')
    else:
        for p,t in expected.items():p.write_text(t)
        print('BUYER GUIDES · built pages and styles')

if __name__=='__main__':main()
