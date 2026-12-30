"""Build the approved Home Wellness routes from the current Garden Retreat catalogue."""
import json
import re
from html import escape


def render_garden_retreat(s):
    def section(key):
        m=re.search(r'<section\b[^>]*\bid="'+key+r'"[^>]*>.*?</section>',s,re.S)
        assert m, key
        return m[0].replace('article-section reveal','article-section')
    aroma=s[s.index('<details class="gr-bespoke" id="aromabuff'):s.index('<aside class="gr-bespoke"')]
    indoor_images=re.findall(r'<img data-kind="Photograph" src="([^"]+)" alt="([^"]+)"',aroma)
    assert len(indoor_images)==3
    arctic=re.search(r'(<div class="pn-sc pn-sc--in-gallery".*?</article>)',s,re.S)[1]
    arctic_src=re.search(r'<img src="([^"]+)"',arctic)[1]
    outdoor='assets/disc001/img/Garden-Retreat-POSSIBLE-FINAL-960.webp'
    def chip(kind,description):
        return f'<details class="wl-info" data-image-info-managed><summary>{kind} ⓘ</summary><p>{description}</p></details>'
    def tile(href,title,desc,photo,alt,source,notes):
        return f'<article class="wl-route" data-image-info-managed><img src="{photo}" alt="{alt}"><a href="{href}"><h2>{title}</h2><p>{desc} <span aria-hidden="true">→</span></p></a>{chip(source,notes)}</article>'
    def room_image(i):
        url,alt=indoor_images[i]
        return f'<figure data-image-info-managed><img src="{url}" alt="{alt}">{chip("Photograph","Supplier photograph courtesy of AromaBuff.")}</figure>'
    indoor_listing = re.search(r'<script type="application/json" id="wellness-editorial-indoors">([^<]+)</script>', s)
    indoor_products = json.loads(indoor_listing[1]) if indoor_listing else []
    indoor_cards = []
    for product in indoor_products:
        image = product["image"]
        indoor_cards.append(f'''<article class="wl-feature wl-editorial" id="{escape(product["id"])}">
          <figure data-image-info-managed>
            <img src="{escape(image["src"])}" alt="{escape(image["alt"])}" width="1080" height="810" loading="lazy" decoding="async">
            {chip(image["kind"], escape(image["credit"]))}
          </figure>
          <div><p class="wl-kicker">{escape(product["maker"])} · Indoor infrared sauna</p>
            <h2>{escape(product["name"])}</h2><p>{escape(product["figure"])} · {escape(product["terms"])}</p>
            <p class="wl-credit">{escape(image["credit"])}</p>
            <a class="wl-action" href="{escape(product["productUrl"])}">View the sauna ↗</a>
          </div>
        </article>''')
    home_panel=f'''
    <section class="wl-shell wl-view" data-view="home">
      <header class="wl-heading"><h1>Home Wellness</h1><p>From a quiet room inside to a retreat in the garden.</p></header>
      <div class="wl-routes">
        {tile("#/indoors","Indoors","Discover Indoor Wellness",*indoor_images[0],"Photograph","Supplier photograph courtesy of AromaBuff.")}
        {tile("#/outdoors","Outdoors","Explore Garden Retreat",outdoor,"Garden sauna, hot tub and cold plunge in an Irish garden","AI illustration","An AI-generated concept for Garden Retreat.")}
      </div>
    </section>
    <section class="wl-shell wl-view" data-view="indoors" hidden>
      <a class="wl-back" href="#/home">← Home Wellness</a>
      <header class="wl-heading"><h1>Indoor Wellness</h1><p>Explore compact steam and infrared saunas for the home.</p></header>
      <article class="wl-feature">
        {room_image(0)}
        <div><p class="wl-kicker">Indoor steam sauna</p><h2>AromaBuff Fitosauna</h2><p>A one-person steam sauna with a wooden seat and separate steam generator. AromaBuff describes its footprint as roughly one square metre.</p><a class="wl-action" href="https://aromabuff.com/collections/saunas">View the Fitosauna range ↗</a></div>
      </article>
      <div class="wl-support">{room_image(1)}{room_image(2)}</div>
      <p class="wl-credit">Photographs courtesy of AromaBuff.</p>
      {"".join(indoor_cards)}
    </section>
    '''
    showcase=f'''
    <article id="wl-arctic" class="wl-feature" hidden>
      <figure data-image-info-managed><img src="{arctic_src}" alt="Arctic Wellness sauna with dark timber cladding and an open porch beside water" referrerpolicy="no-referrer">{chip("Photograph","Supplier photograph courtesy of Arctic Wellness.")}</figure>
      <div><p class="wl-kicker">Featured sauna maker</p><h3>Arctic Wellness</h3><p>Outdoor saunas and ice baths, supplied and installed from Dublin.</p><a class="wl-action" href="https://plotnua.ie/suppliers/arctic-wellness.html">Explore the Arctic Wellness showcase →</a></div>
    </article>
    '''
    a=s.index('<section class="lg-gx gr-gallery" id="retreat-gallery"')
    b=s.index('<!-- PLOTNUA-GR-RESTRUCTURE',a)
    gallery=s[a:b].replace('<div class="lg-gx-top">','<div class="lg-gx-top">\n<a class="wl-back" id="wl-outdoor-back" href="#/home">← Home Wellness</a>')
    gallery=gallery.replace('<div class="pn-dg lg-dg">','<div class="pn-dg lg-dg" id="wl-products" hidden>\n<h2 class="wl-collection-title" id="wl-collection-title" tabindex="-1"></h2>\n'+showcase)
    gallery=gallery.replace('href="#before-you-install"><span class="lg-gx-t">Before you install','href="#before-you-install"><span class="lg-gx-t">Before you install')
    gallery=gallery.replace('<p class="lg-gx-foot">','<p class="lg-gx-foot" id="wl-gallery-note" hidden>')
    gallery=gallery.replace('<p class="lg-gx-show gr-gallery-navigation"><a href="#suppliers">Meet the makers</a>','<p class="lg-gx-show gr-gallery-navigation" id="wl-gallery-links" hidden>')
    gallery=gallery.replace('<noscript><p><a href="#explore-makers">Open the A–Z maker directory</a> to browse with JavaScript off.</p></noscript>','')
    fp=re.search(r'<figure class="gr-fp".*?</figure>',s,re.S)[0]
    practical=s[s.index('  <section class="article-section reveal" id="could-it-work"'):s.index('\n</div>\n</main>')]
    practical=practical.replace('article-section reveal','article-section')
    directory_start=s.index('  <section class="article-section reveal" id="explore-makers"')
    directory_end=s.index('  <!-- GR-CH05',directory_start)
    directory=s[directory_start:directory_end].replace('article-section reveal','article-section')
    guide='''<div class="article wl-guide wl-view" data-view="guide" hidden><a class="wl-back" href="#/outdoors">← Garden Retreat</a>'''+section('before-you-install')+fp+section('compare')+practical+'</div>'
    directory='<div class="article wl-view" data-view="directory" hidden><a class="wl-back" href="#/outdoors">← Garden Retreat</a>'+directory+'</div>'
    s=s[:a]+home_panel+'<div class="wl-view" data-view="outdoor" hidden>'+gallery+'</div>'+guide+directory+s[s.index('</main>',b):]
    c=s.index('<!-- PROPERTY BRAIN, PATTERN C.')
    d=s.index('<footer>',c)
    s=s[:c]+s[d:]
    s=s.replace('<header class="d-hero gr-hero','<header id="wl-outdoor-hero" hidden class="d-hero gr-hero',1)
    style='''
    <style>
    .wl-view[hidden], #wl-outdoor-hero[hidden], #wl-products[hidden], #wl-arctic[hidden], #wl-gallery-note[hidden], #wl-gallery-links[hidden]{display:none!important}
    .wl-shell{width:min(1180px,calc(100% - 64px));margin:0 auto;padding:clamp(34px,6vw,82px) 0}
    .wl-heading{margin:0 0 clamp(20px,4vw,36px)}.wl-heading h1,.wl-route h2,.wl-feature h2,.wl-feature h3,.wl-collection-title{font-family:"Instrument Serif",Georgia,serif;font-weight:400;line-height:.96;color:#f3ebdd;margin:0}
    .wl-heading h1{font-size:clamp(60px,10vw,128px);letter-spacing:-.03em}.wl-heading p{color:#d4d7cb;font-size:clamp(16px,2vw,21px);margin:14px 0 0}
    .wl-routes,.wl-support{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
    .wl-route,.wl-feature,.wl-support figure{background:#26332b;border:1px solid #ffffff24;border-radius:20px;overflow:hidden}
    .wl-route{position:relative;min-height:clamp(280px,34vw,420px);isolation:isolate;display:grid;align-items:end}.wl-route>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}.wl-route:first-child>img{object-position:center 55%}.wl-route:last-child>img{object-position:72% center}.wl-route>a{min-height:100%;display:grid;align-content:end;text-decoration:none;padding:26px;background:linear-gradient(180deg,transparent 25%,#101812e8 88%);color:#e2efa5}.wl-route>a:hover p{text-decoration:underline}.wl-route h2{font-size:clamp(46px,6vw,78px)}.wl-route p{margin:9px 0 0}
    .wl-back,.wl-action{color:#dce99c!important;text-underline-offset:5px;font-weight:600}.wl-back{display:inline-block;margin:0 0 18px}.wl-feature{display:grid;grid-template-columns:1.04fr 1fr}.wl-feature figure,.wl-support figure{margin:0;position:relative;min-width:0}.wl-feature figure img,.wl-support img{width:100%;height:100%;object-fit:cover;display:block}.wl-feature figure img{height:clamp(250px,33vw,390px)}.wl-feature>div{align-self:center;padding:clamp(20px,4vw,48px)}.wl-feature h2,.wl-feature h3{font-size:clamp(40px,6vw,69px)}.wl-feature p{color:#d4d7cb;margin:.7rem 0 1.1rem}.wl-feature .wl-kicker{color:#e7bc9a;text-transform:uppercase;letter-spacing:.13em;font-size:.73rem;font-weight:700}.wl-support{margin-top:16px}.wl-editorial{margin-top:24px}.wl-support img{height:clamp(185px,28vw,330px);object-position:center 54%}.wl-credit{margin-top:12px;color:#cad0c4}
    .wl-info{position:absolute;top:10px;left:10px;z-index:2;max-width:calc(100% - 20px);color:#f3ebdd;font:500 .78rem/1.35 system-ui}.wl-info summary{list-style:none;padding:5px 9px;border-radius:999px;background:#17231feb;border:1px solid #fff5;cursor:pointer;width:max-content}.wl-info summary::-webkit-details-marker{display:none}.wl-info p{display:none;margin:0;background:#17231f;border:1px solid #fff5;padding:8px 10px;border-radius:9px;max-width:min(230px,65vw);color:#f3ebdd}.wl-info:hover p,.wl-info[open] p,.wl-info:focus-within p{display:block}
    .wl-collection-title{font-size:clamp(42px,6vw,78px);margin:24px 0 18px;scroll-margin-top:90px}.wl-feature+ .gr-gallery-controls{margin-top:20px}.wl-guide{padding-top:32px}.wl-guide [id],#explore-makers{scroll-margin-top:85px}
    @media(max-width:680px){.wl-shell{width:calc(100% - 32px)}.wl-routes,.wl-feature{grid-template-columns:1fr}.wl-route>a{padding:18px}.wl-route{min-height:248px}.wl-feature figure img{height:260px}}
    </style>
    '''
    router='''
    <script>
    (() => {
      const view = Object.fromEntries([...document.querySelectorAll('[data-view]')].map(e => [e.dataset.view,e]));
      const hero = document.getElementById('wl-outdoor-hero');
      const products = document.getElementById('wl-products');
      const note = document.getElementById('wl-gallery-note');
      const links = document.getElementById('wl-gallery-links');
      const title = document.getElementById('wl-collection-title');
      const names = {saunas:'Outdoor saunas','hot-tubs':'Outdoor hot tubs','cold-plunges':'Cold plunges'};
      let previous;
      function show() {
        const hash = location.hash;
        const collection = hash.match(/^#\\/retreat\\/([^?]+)/)?.[1];
        const anchor = hash.startsWith('#/') ? null : document.getElementById(hash.slice(1));
        const key = collection && names[collection] ? 'outdoor' :
          hash === '#/outdoors' ? 'outdoor' : hash === '#/indoors' ? 'indoors' :
          anchor?.closest('[data-view]')?.dataset.view || (/^#p-rec/.test(hash) ? 'directory' : hash === '#/home' ? 'home' : 'outdoor');
        const page = collection || key;
        document.title = (key === 'home' ? 'Home Wellness' : key === 'indoors' ? 'Indoor Wellness' :
          key === 'guide' ? 'Before You Install' : collection ? names[collection] : 'Garden Retreat') + ' | PlotNua';
        for (const [name, el] of Object.entries(view)) el.hidden = name !== key;
        hero.hidden = key !== 'outdoor' || Boolean(collection);
        products.hidden = note.hidden = links.hidden = !collection;
        if (collection) title.textContent = names[collection];
        if (previous !== page) {
          previous = page;
          requestAnimationFrame(() => { if (anchor) anchor.scrollIntoView(); else window.scrollTo(0,0); });
        } else if (anchor) requestAnimationFrame(() => anchor.scrollIntoView());
      }
      window.addEventListener('hashchange',show);
      show();
    })();
    </script>
    '''
    s=s.replace('</head>',style+'</head>',1)
    s=s.replace('gr-gallery.js?v=8','gr-gallery.js?v=9',1)
    s=s.replace('</body>',router+'</body>',1)
    return s
