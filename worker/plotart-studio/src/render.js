import { exhibitionBlocks } from './lib.js';
/* PlotArt Studio · gallery preview (Phase 2). A line-for-line port of atlas-tools/plotart_gallery_pages.py (Phase 1,
   approved design) so the artist previews EXACTLY what will be published. test/prove-studio.mjs renders the same
   gallery through both and requires identical markup (image file names and sizes aside). Images in a preview are
   the Studio's private preview copies, served only to the signed-in artist and the founder. */

const E = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const ENQUIRY_ADDRESS = 'hello@plotnua.ie';
const STATUS = { available: 'Available', reserved: 'Reserved', sold: 'Sold', not_for_sale: 'Not for sale' };
const SHOWN = ['available', 'reserved', 'sold', 'not_for_sale'];
// Python's urllib.parse.quote (safe "/"): JS leaves !'()* alone and escapes "/".
const pyQuote = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%2F/g, '/');
const g6 = v => String(Number(Number(v).toPrecision(6)));

export const shown = p => p.works.filter(w => SHOWN.includes(w.availability));
const euro = n => '€' + Number(n).toLocaleString('en-US');
// The artist's name as the public template writes it (plotart_gallery_pages.name_words / name_heading, 1 Dec 2026): each
// word kept on one line; in a letter-spaced name two or more spaces separate the words. The text is unchanged.
const nameParts = name => String(name).split(/\S\s{2,}\S/.test(String(name).trim()) ? /(\s{2,})/ : /(\s+)/);
export function nameWords(name) {
  return nameParts(name).map((x, i) => (i % 2 ? E(x) : (x ? `<span class="pa-ag-nw">${E(x)}</span>` : ''))).join('');
}
export function nameHeading(name) {
  const longest = Math.max(1, ...nameParts(name).filter((x, i) => !(i % 2) && x).map(x => x.length));
  return `<h1 style="--pa-name-ch:${longest}">${nameWords(name)}</h1>`;
}

export function priceLine(w) {
  if (w.availability === 'available') return w.price_eur ? euro(w.price_eur) : 'Price on request';
  return STATUS[w.availability];
}
// Centimetres and inches (1 Dec 2026): the same whole-number rule as plotart_gallery_pages.py (cm_millionths, inch_tenths)
// and plotart-wall-size.js. The figure's shortest decimal form (String(n), the same digits as Python's repr) is taken in
// millionths of a cm; inches are rounded once, half up, to tenths. No toFixed, no Math.round.
const MICRO = 1e6;
export function cmMillionths(v) {
  const n = Number(v);
  if (!(n >= 0) || !(n < 4 * MICRO)) throw new Error('size out of range');
  const s = String(n);
  if (/e/.test(s)) return 0;                       // below 1e-6 cm (larger numbers are refused above)
  const [i, f = ''] = s.split('.');
  return Number(i) * MICRO + Number((f + '000000').slice(0, 6));
}
// a / b rounded half up, for whole numbers below 2^53 (checked exactly, never trusting a floating-point quotient).
export function divHalfUp(a, b) {
  const num = 2 * a + b, den = 2 * b;
  let q = Math.floor(num / den);
  while (q * den > num) q--;
  while ((q + 1) * den <= num) q++;
  return q;
}
export function inchTenths(v) { return divHalfUp(cmMillionths(v) * 1000, 254 * MICRO); }
export function inchText(v) { const t = inchTenths(v); return `${Math.floor(t / 10)}.${t % 10}`; }
export function sizeLine(w) {
  if (!w.h_cm || !w.w_cm) return ['', ''];        // an unfinished artwork in a preview
  const dims = [w.h_cm, w.w_cm].concat(w.d_cm ? [w.d_cm] : []);
  return [dims.map(g6).join(' × ') + ' cm', dims.map(inchText).join(' × ') + ' in'];
}
// What people see: "100 × 70 cm (39.4 × 27.6 in)"; '' for an unfinished artwork in a preview.
// Each group is held together with no-break spaces (as size_text), so a card breaks only between cm and inches.
export function sizeText(w) { const [cm, inch] = sizeLine(w); return cm ? `${cm.replace(/ /g, '\u00a0')} (${inch.replace(/ /g, '\u00a0')})` : ''; }
// Preview images: one size, served from the Studio ("img/<image id>"), so the markup matches the published page.
const pick = i => ({ file: i.id, pixels: [i.pw || i.width, i.ph || i.height] });
const srcset = i => `img/${i.id} ${i.pw || i.width}w`;
const mainImage = w => w.images.find(i => i.role === 'main');

export function enquiryHref(p, w) {
  const a = p.artist;
  let subj, body;
  if (w) {
    subj = `PlotArt enquiry: ${w.title} by ${a.display_name} [PA-${a.slug}-${w.id}]`;
    body = `Hello,\n\nI'd like to ask about "${w.title}" by ${a.display_name}.\n\n`;
  } else {
    subj = `PlotArt enquiry: ${a.display_name} [PA-${a.slug}]`;
    body = `Hello,\n\nI'd like to ask about work by ${a.display_name}.\n\n`;
  }
  return `mailto:${ENQUIRY_ADDRESS}?subject=${pyQuote(subj)}&body=${pyQuote(body)}`;
}
export const metaLine = a => [a.practice, a.location ? a.location.line : a.county].filter(Boolean).join(' · ');   // Phase C: the confirmed public location, else the county as today

// A published gallery with no works on show (founder decision 1 Nov 2026); identical to plotart_gallery_pages.empty_works.
export function emptyWorks(a) {
  const first = a.display_name.includes(' ') ? a.display_name.split(' ')[0] : a.display_name;
  return `<div class="pa-ag-empty"><p class="pa-ag-empty-t">New work coming soon</p><p class="pa-ag-empty-l">${E(first)} isn&#x27;t showing any works at the moment. You can still get in touch through PlotArt.</p></div>`;
}

export function artistBody(p) {
  const a = p.artist, works = shown(p), name = a.display_name;
  // one or two works sit larger and centred (founder decision 1 Nov 2026): the size hint follows the layout
  const sizes = { 1: '(max-width:639px) 92vw, 720px', 2: '(max-width:639px) 92vw, 520px' }[works.length] || '(max-width:639px) 92vw, (max-width:1023px) 46vw, 31vw';
  const tiles = works.map(w => {
    const im = mainImage(w), d = pick(im);
    return `\n    <li class="pa-ag-work is-${w.availability.replace(/_/g, '-')}"><a class="pa-ag-tile" href="${E(w.slug)}.html" data-pa-track="artist_artwork">` +
      `<span class="pa-ag-art"><img src="img/${E(d.file)}" srcset="${E(srcset(im))}" sizes="${sizes}" ` +
      `width="${d.pixels[0]}" height="${d.pixels[1]}" alt="${E(im.alt)}" loading="lazy" decoding="async"></span>` +
      `<span class="pa-ag-cap"><span class="pa-ag-title">${E(w.title)}</span><span class="pa-ag-sub">${E([w.year ? String(w.year) : null, w.medium, sizeText(w)].filter(Boolean).join(' · '))}</span>` +
      `<span class="pa-ag-status">${E(priceLine(w))}</span></span></a></li>`;
  });
  let portrait = '';
  if (a.portrait) {
    const d = pick(a.portrait);
    portrait = `<span class="pa-ag-portrait"><img src="img/${E(d.file)}" width="${d.pixels[0]}" height="${d.pixels[1]}" alt="${E(a.portrait.alt)}"></span>`;
  }
  const links = [];
  if (a.website) links.push(`<a href="${E(a.website)}" rel="noopener nofollow" data-pa-track="artist_website">Website <span aria-hidden="true">↗</span></a>`);
  if (a.instagram) links.push(`<a href="https://www.instagram.com/${E(a.instagram)}/" rel="noopener nofollow" data-pa-track="artist_instagram">Instagram <span aria-hidden="true">↗</span></a>`);
  const bio = paragraphs(a.bio).map(x => `<p>${E(x)}</p>`).join('');
  const meta = metaLine(a);
  const cv = exhibitionsSection(a);
  return `
<section class="pa-ag-hero${portrait ? ' has-portrait' : ''}"><div class="pa-wrap">
  <nav class="pa-crumb" aria-label="Breadcrumb"><a href="../../gallery/">Virtual Gallery</a><span aria-hidden="true">/</span><span aria-current="page">${E(name)}</span></nav>
  <div class="pa-ag-id">${portrait}<div>
    ${a.founding ? '<span class="pa-gcard-badge">Founding Artist</span>' : ''}${nameHeading(name)}
    ${meta ? `<p class="pa-ag-meta">${E(meta)}</p>` : ''}${a.statement ? `<p class="pa-ag-statement">${E(a.statement)}</p>` : ''}${cv ? EXHIBITIONS_JUMP : ''}
  </div></div>
</div></section>

<section class="pa-ag-works" aria-labelledby="agWorksH"><div class="pa-wrap">
  <div class="pa-ag-head"><h2 id="agWorksH">Works</h2><p>${works.length ? `${works.length} ${works.length === 1 ? 'artwork' : 'artworks'}` : 'None on show right now'}</p></div>
  ${works.length ? `<ol class="pa-ag-grid">${tiles.join('')}
  </ol>` : emptyWorks(a)}
</div></section>

<section class="pa-ag-about" aria-labelledby="agAboutH"><div class="pa-wrap pa-ag-about-in">
  <h2 id="agAboutH">About ${E(name.includes(' ') ? name.split(' ')[0] : name)}</h2>
  <div class="pa-ag-bio">${bio}${links.length ? `<p class="pa-ag-links">${links.join('')}</p>` : ''}</div>
</div></section>
${cv}
<section class="pa-ag-enq"><div class="pa-wrap pa-ag-enq-in">
  <p class="pa-ag-enq-t">Interested in ${nameWords(name)}'s work?</p>
  <p class="pa-ag-enq-l">Send an enquiry through PlotArt and we'll put you in touch with the artist.</p>
  <a class="pa-btn pa-btn--solid" href="${E(enquiryHref(p))}" data-pa-track="artist_enquiry">Enquire through PlotArt</a>
</div></section>
`;
}

export function artworkBody(p, w, prev, next) {
  const a = p.artist, imgs = w.images, im = imgs[0], d = pick(im);
  const size = sizeText(w);
  const rows = [['Medium', w.medium]];
  if (w.materials) rows.push(['Materials', w.materials]);
  if (size) rows.push(['Size', size]);
  if (w.year) rows.push(['Year', String(w.year)]);
  const dl = rows.map(([k, v]) => `<div><dt>${E(k)}</dt><dd>${E(v)}</dd></div>`).join('');
  const views = imgs.length > 1 ? `<ul class="pa-aw-views" aria-label="More views">${imgs.slice(1).map(i =>
    `<li><a href="img/${E(pick(i).file)}"><img src="img/${E(pick(i).file)}" alt="${E(i.alt)}" loading="lazy" decoding="async"></a></li>`).join('')}</ul>` : '';
  const credit = im.photo_credit ? ` <span>Photo: ${E(im.photo_credit)}</span>` : '';
  const av = w.availability;
  const cta = ['available', 'reserved'].includes(av)
    ? `<a class="pa-btn pa-btn--solid" href="${E(enquiryHref(p, w))}" data-pa-track="artwork_enquiry">${av === 'available' ? 'Enquire to purchase' : 'Ask to be told if it becomes available'}</a>` +
      `<p class="pa-aw-cta-note">Buy directly from the artist: your enquiry is passed to ${E(a.display_name)} through PlotArt, and you agree the price, delivery and payment together. Nothing is paid until you have both agreed.</p>`
    : `<a class="pa-btn pa-btn--ghost" href="${E(enquiryHref(p))}" data-pa-track="artwork_enquiry_other">Ask about ${E(a.display_name)}'s other work</a>`;
  const ai = w.ai_involvement && w.ai_involvement !== 'none' ? `<p class="pa-aw-ai"><strong>AI disclosure.</strong> ${E(w.ai_note)}</p>` : '';
  const nav = `<nav class="pa-aw-pn" aria-label="More works by ${E(a.display_name)}">${prev ? `<a href="${E(prev.slug)}.html" rel="prev"><span aria-hidden="true">←</span> ${E(prev.title)}</a>` : '<span></span>'}<a href="index.html">All works</a>${next ? `<a href="${E(next.slug)}.html" rel="next">${E(next.title)} <span aria-hidden="true">→</span></a>` : '<span></span>'}</nav>`;
  return `
<section class="pa-aw"><div class="pa-wrap">
  <nav class="pa-crumb" aria-label="Breadcrumb"><a href="../../gallery/">Virtual Gallery</a><span aria-hidden="true">/</span><a href="index.html">${E(a.display_name)}</a><span aria-hidden="true">/</span><span aria-current="page">${E(w.title)}</span></nav>
  <div class="pa-aw-in">
    <figure class="pa-aw-fig"><span class="pa-aw-frame"><img src="img/${E(d.file)}" srcset="${E(srcset(im))}" sizes="(max-width:1023px) 94vw, 62vw" width="${d.pixels[0]}" height="${d.pixels[1]}" alt="${E(im.alt)}" decoding="async" fetchpriority="high"></span>${views}
      <figcaption>${E(a.display_name)}, <i>${E(w.title)}</i>${credit}</figcaption></figure>
    <div class="pa-aw-info">
      <p class="pa-aw-artist"><a href="index.html">${E(a.display_name)}</a>${a.founding ? ' <span class="pa-gcard-badge">Founding Artist</span>' : ''}</p>
      <h1>${E(w.title)}</h1>
      <p class="pa-aw-price is-${av.replace(/_/g, '-')}">${E(priceLine(w))}</p>
      <div class="pa-aw-cta">${cta}</div>
      <dl class="pa-aw-dl">${dl}</dl>
      ${w.description ? `<p class="pa-aw-desc">${E(w.description)}</p>` : ''}
      ${ai}
    </div>
  </div>
  ${nav}
</div></section>
`;
}

const FINE = "Artworks in this gallery are offered by the artist. PlotArt introduces buyers to artists. The artist is the seller and arranges delivery. Photographs of artworks are supplied by the artist and credited where taken by someone else.";
// The artist's private preview carries the public site's standard header (PlotArt design standard, founder approval
// 29 Nov 2026; plotart_shell.std_header), with every link off.
export function previewPage(title, body, bar) {
  return `<!DOCTYPE html>
<html lang="en-IE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${E(title)}</title>
<meta name="robots" content="noindex, nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Hanken+Grotesk:wght@400;500;600;700&display=swap">
<link rel="icon" href="/assets/brand/plotart-favicon-32.png" type="image/png" sizes="32x32">
<link rel="stylesheet" href="/assets/plotart.css">
<link rel="stylesheet" href="/assets/studio.css">
</head>
<body class="pa">
<div class="st-pv-bar" role="note">${bar}</div>
<header class="pa-head pa-head--std">
  <div class="pa-wrap">
    <span class="pa-brand"><img class="pa-logo" src="/assets/brand/plotart-logo-stacked.svg" width="63" height="62" alt=""></span>
    <nav class="pa-nav" aria-label="PlotArt (preview: links off)"><a class="pa-nav-g" aria-current="true">Contemporary</a><a class="pa-nav-g">Spaces</a><a class="pa-nav-g">Being</a><a class="pa-nav-c">Host Art</a><a class="pa-nav-c">Art for Hire</a></nav>
    <div class="pa-util"><a class="pa-pill pa-pill--out"><span class="pa-pn" style="display:inline-flex;align-items:baseline;white-space:nowrap"><img class="pa-pn-p" src="/assets/plotnua-icon.svg" alt="" width="18" height="18" style="display:block;flex:none;max-width:none;width:1.22em;height:1.22em;margin:-0.27em -0.2em 0 -0.29em;position:relative;top:0.215em"><span class="pa-sr">P</span>lotNua</span> <span aria-hidden="true">↗</span></a><a class="pa-ulogin">Artist login</a></div>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="pa-foot"><div class="pa-wrap"><p class="fine">${E(FINE)}</p></div></footer>
</body>
</html>`;
}

/* Exhibitions & Achievements (Phase C, 25 Nov 2026): its own section after "About", and a discreet link to it under the
   artist's name; both only when the artist has written something. Same markup as
   atlas-tools/plotart_gallery_pages.exhibitions_section. */
const EXHIBITIONS_JUMP = '<p class="pa-ag-jump"><a href="#exhibitions">Exhibitions &amp; Achievements <span aria-hidden="true">↓</span></a></p>';
export function exhibitionsSection(a) {
  if (!a.exhibitions) return '';
  const body = exhibitionBlocks(a.exhibitions).map(([k, x]) => k === 'h' ? `<h3>${E(x)}</h3>`
    : k === 'ul' ? `<ul>${x.map(i => `<li>${E(i)}</li>`).join('')}</ul>` : `<p>${E(x)}</p>`).join('');
  return `<section class="pa-ag-cv" id="exhibitions" aria-labelledby="agCvH"><div class="pa-wrap pa-ag-about-in">
  <h2 id="agCvH">Exhibitions &amp; Achievements</h2>
  <div class="pa-ag-cv-body">${body}</div>
</div></section>
`;
}

/* A biography's paragraphs (18 Nov 2026): a blank line always starts a paragraph, and so does a single line break after the
   end of a sentence; a line break mid-sentence (pasted fixed-width text) reads as a space. Same rule as
   atlas-tools/plotart_gallery_pages.paragraphs, so the Studio preview matches the published gallery. */
export function paragraphs(text) {
  const out = [];
  for (const block of String(text || '').replace(/\r\n/g, '\n').split(/\n\s*\n/)) {
    let cur = '';
    for (const raw of block.split('\n')) {
      const line = raw.trim(); if (!line) continue;
      cur = cur ? cur + ' ' + line : line;
      if (/[.!?…:;"”’')\]]\s*$/.test(line)) { out.push(cur); cur = ''; }
    }
    if (cur) out.push(cur);
  }
  return out;
}
