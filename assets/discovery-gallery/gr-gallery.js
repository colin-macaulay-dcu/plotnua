(() => {
  'use strict';
  const config = JSON.parse(document.getElementById('mx-data').textContent);
  const gallery = document.getElementById('retreat-gallery');
  const grid = gallery.querySelector('.dg-grid');
  const makerSelect = gallery.querySelector('[name="maker"]');
  const priceSelect = gallery.querySelector('[name="price"]');
  const sortSelect = gallery.querySelector('[name="sort"]');
  const count = gallery.querySelector('[data-results]');
  const more = gallery.querySelector('[data-more]');
  const clear = gallery.querySelector('[data-clear]');
  const routeLinks = [...document.querySelectorAll('[data-category]')];
  const makers = JSON.parse(document.getElementById('retreat-maker-links').textContent);
  const keys = ['saunas', 'hot-tubs', 'cold-plunges'];
  const labels = ['Saunas', 'Hot tubs', 'Cold plunges'];
  const byName = (a, b) => a.name.localeCompare(b.name, 'en-IE');
  const pageSize = 12;
  const bands = { under2: [0, 2000], '2to5': [2000, 5000], '5to10': [5000, 10000], '10plus': [10000, Infinity] };
  const collections = Object.fromEntries(config.tabs.map((tab, index) => {
    const products = tab.makers.flatMap(maker => maker.p.map(([id, name, type, status, price, extra]) => {
      const [figure, ...terms] = price.split(' · ');
      const euro = figure.match(/€\s*([\d,]+(?:\.\d+)?)/);
      return {
        id, name, type, maker: maker.m, figure, terms: terms.join(' · '),
        amount: euro ? Number(euro[1].replaceAll(',', '')) : null,
        image: extra?.img?.[0], productUrl: extra?.href
      };
    }));
    return [keys[index], { label: labels[index], products, makers: tab.makers.map(maker => maker.m) }];
  }));
  const saunaIllustrations = JSON.parse(document.getElementById('retreat-sauna-illustrations')?.textContent || '[]');
  const hotTubIllustrations = JSON.parse(document.getElementById('retreat-hot-tub-illustrations')?.textContent || '[]');
  const coldPlungeImages = JSON.parse(document.getElementById('retreat-cold-plunge-images')?.textContent || '[]');
  const illustrationByProduct = new Map([...saunaIllustrations, ...hotTubIllustrations, ...coldPlungeImages].map(({ id, image }) => [id, image]));
  for (const product of [...collections.saunas.products, ...collections['hot-tubs'].products, ...collections['cold-plunges'].products]) {
    const illustration = illustrationByProduct.get(product.id);
    if (illustration) product.image = illustration;
  }
  for (const key of ['saunas', 'cold-plunges']) {
    const collection = collections[key];
    const editorial = document.getElementById('retreat-editorial-' + key);
    collection.products.push(...JSON.parse(editorial?.textContent || '[]'));
    collection.makers = [...new Set(collection.products.map(product => product.maker))]
      .sort((a, b) => a.localeCompare(b, 'en-IE'));
  }
  let category = '';
  let visible = pageSize;

  function link(href, label, className) {
    const element = document.createElement('a');
    element.className = className;
    element.href = href;
    element.textContent = label;
    if (new URL(href, location.href).origin !== location.origin) {
      element.target = '_blank';
      element.rel = 'noopener noreferrer';
    }
    return element;
  }

  const imageDescriptions = {
    'AI illustration': ['✦', 'This AI-generated image shows how the product might look in a garden. Check the supplier’s photos and specifications for the actual model.'],
    'Photograph': ['▣', 'A camera photograph. The installation, surroundings and optional extras may vary.'],
    'Visualisation': ['◇', 'A rendered view showing how the product is intended to look. Check the supplier’s specifications for dimensions and finishes.']
  };
  let imageInfoId = 0;
  let activeImageInfo = null;

  function imageInfo(kind) {
    const [symbol, description] = imageDescriptions[kind];
    const wrapper = document.createElement('span');
    wrapper.className = 'dg-image-info';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dg-chip';
    button.textContent = kind + ' ⓘ';

    const panel = document.createElement('span');
    panel.className = 'dg-image-tooltip';
    panel.id = 'dg-image-tooltip-' + ++imageInfoId;
    panel.setAttribute('role', 'tooltip');
    panel.hidden = true;
    button.setAttribute('aria-describedby', panel.id);
    const heading = document.createElement('strong');
    heading.setAttribute('aria-hidden', 'true');
    const icon = document.createElement('span');
    icon.className = 'dg-info-icon';
    icon.textContent = symbol;
    heading.append(icon, kind);
    panel.append(heading, description);
    wrapper.append(button, panel);

    function close() {
      panel.hidden = true;
      if (activeImageInfo?.wrapper === wrapper) activeImageInfo = null;
    }
    function open() {
      activeImageInfo?.close();
      panel.hidden = false;
      activeImageInfo = { wrapper, close };
    }
    wrapper.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') open();
    });
    wrapper.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !button.matches(':focus-visible')) close();
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) open();
    });
    button.addEventListener('blur', close);
    button.addEventListener('click', event => {
      if (panel.hidden || event.pointerType === 'mouse' || event.detail === 0) open();
      else close();
    });
    return wrapper;
  }

  document.addEventListener('pointerdown', event => {
    if (activeImageInfo && !activeImageInfo.wrapper.contains(event.target)) activeImageInfo.close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') activeImageInfo?.close();
  });

  function card(product) {
    const item = document.createElement('li');
    const tile = document.createElement('article');
    tile.className = 'dg-tile' + (product.image ? '' : ' is-text');
    tile.dataset.product = product.id;
    item.append(tile);

    if (product.image) {
      const media = document.createElement('figure');
      const keepFullImage = product.image.uncropped || ['Irish Sauna Company', 'OGNYX'].includes(product.maker);
      media.className = keepFullImage ? 'dg-media gr-gallery-full-image' : 'dg-media';
      const img = document.createElement('img');
      img.alt = product.image.alt;
      img.loading = 'lazy';
      img.decoding = 'async';
      const chip = imageInfo(product.image.kind);
      const credit = product.image.creditHref
        ? link(product.image.creditHref, product.image.credit, 'dg-cap')
        : document.createElement('span');
      if (!product.image.creditHref) {
        credit.className = 'dg-cap';
        credit.textContent = product.image.credit;
      }
      img.addEventListener('error', () => {
        media.remove();
        credit.remove();
        tile.classList.add('is-text');
      }, { once: true });
      img.src = product.image.src;
      media.append(img, chip);
      tile.append(media, credit);
    }

    const name = document.createElement('h3');
    name.className = 'dg-name';
    name.textContent = product.name;
    const maker = document.createElement('p');
    maker.className = 'dg-meta';
    maker.textContent = product.maker;
    const row = document.createElement('div');
    row.className = 'dg-row';
    const price = document.createElement('div');
    price.className = 'dg-price';
    const figure = document.createElement('span');
    figure.className = 'dg-fig' + (product.amount === null ? ' is-muted' : '');
    figure.textContent = product.figure;
    price.append(figure);
    if (product.terms) {
      const terms = document.createElement('span');
      terms.className = 'dg-scope';
      terms.textContent = product.terms;
      price.append(terms);
    }
    row.append(price);
    tile.append(name, maker, row);
    const href = product.productUrl || makers[product.maker];
    if (href) tile.append(link(href, product.productUrl ? 'View product' : 'View maker', 'dg-link'));
    return item;
  }

  function route() {
    const url = new URLSearchParams(location.hash.split('?')[1] || '');
    const key = location.hash.match(/^#\/retreat\/(saunas|hot-tubs|cold-plunges)(?:\?|$)/)?.[1];
    return { key, price: url.get('price'), maker: url.get('maker'), sort: url.get('sort') };
  }

  function compareRepresentative(a, b) {
    const showPreview = !['low', 'high'].includes(sortSelect.value);
    return (showPreview ? Number(Boolean(b.featuredPreview)) - Number(Boolean(a.featuredPreview)) : 0) ||
      Number(Boolean(b.image)) - Number(Boolean(a.image)) ||
      Number(Boolean(b.productUrl)) - Number(Boolean(a.productUrl)) || byName(a, b);
  }

  function render() {
    const { products } = collections[category];
    const band = bands[priceSelect.value];
    const showcase = document.getElementById('wl-arctic');
    const showArctic = Boolean(showcase && category === 'saunas' && !makerSelect.value && !priceSelect.value);
    if (showcase) showcase.hidden = !showArctic;
    const matching = products.filter(product =>
      (!showArctic || product.maker !== 'Arctic Wellness') &&
      (!makerSelect.value || product.maker === makerSelect.value) &&
      (!band || (product.amount !== null && product.amount >= band[0] && product.amount < band[1]))
    );
    // Pick from matching models so a maker stays visible when another model fits the price band.
    const byMaker = new Map();
    for (const product of matching.sort(compareRepresentative)) {
      if (!byMaker.has(product.maker)) byMaker.set(product.maker, product);
    }
    const filtered = [...byMaker.values()];
    filtered.sort((a, b) => {
      if (sortSelect.value === 'az') return byName(a, b);
      if (sortSelect.value === 'low') return (a.amount ?? Infinity) - (b.amount ?? Infinity) || byName(a, b);
      if (sortSelect.value === 'high') return (b.amount ?? -Infinity) - (a.amount ?? -Infinity) || byName(a, b);
      return Number(Boolean(b.image)) - Number(Boolean(a.image)) || byName(a, b);
    });
    grid.replaceChildren(...filtered.slice(0, visible).map(card));
    count.textContent = filtered.length
      ? 'Showing ' + Math.min(filtered.length, visible) + ' of ' + filtered.length + (filtered.length === 1 ? ' maker' : ' makers')
      : 'No products match these filters.';
    clear.hidden = !makerSelect.value && !priceSelect.value;
    more.hidden = visible >= filtered.length;
  }

  function applyRoute() {
    const state = route();
    if (!state.key && category) return;
    category = state.key || keys[0];
    visible = pageSize;
    const collection = collections[category];
    makerSelect.replaceChildren(new Option('Maker', ''), ...collection.makers.map(name => new Option(name, name)));
    makerSelect.value = collection.makers.includes(state.maker) ? state.maker : '';
    priceSelect.value = Object.hasOwn(bands, state.price) ? state.price : '';
    sortSelect.value = ['az', 'low', 'high'].includes(state.sort) ? state.sort : '';
    gallery.querySelector('[data-sauna-guide]').hidden = category !== 'saunas';
    routeLinks.forEach(element => {
      const selected = element.dataset.category === category;
      element.classList.toggle('is-on', selected);
      if (selected) element.setAttribute('aria-current', 'true');
      else element.removeAttribute('aria-current');
    });
    render();
  }

  function setFilters() {
    const params = new URLSearchParams();
    for (const select of [priceSelect, makerSelect, sortSelect]) {
      if (select.value) params.set(select.name, select.value);
    }
    location.hash = '#/retreat/' + category + (params.size ? '?' + params : '');
  }

  const scrollToGallery = () => gallery.querySelector('.gr-gallery-controls').scrollIntoView({ block: 'start' });
  routeLinks.forEach(element => {
    const collection = collections[element.dataset.category];
    const caption = element.querySelector('.lg-gx-n');
    if (caption) caption.textContent = collection.products.length + ' ' + collection.label.toLowerCase() + ' · ' + collection.makers.length + ' makers';
    element.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!gallery.contains(element)) {
        requestAnimationFrame(() => {
          scrollToGallery();
          gallery.querySelector('.gr-gallery-controls').focus({ preventScroll: true });
        });
      }
    });
  });
  [priceSelect, makerSelect, sortSelect].forEach(select => select.addEventListener('change', setFilters));
  clear.addEventListener('click', () => {
    makerSelect.value = '';
    priceSelect.value = '';
    setFilters();
    priceSelect.focus();
  });
  more.addEventListener('click', () => {
    const previous = visible;
    visible += pageSize;
    render();
    const firstNewLink = grid.children[previous]?.querySelector('.dg-link');
    if (firstNewLink) firstNewLink.focus();
  });
  window.addEventListener('hashchange', applyRoute);
  applyRoute();
  if (route().key && !document.getElementById('wl-products')) requestAnimationFrame(scrollToGallery);
})();
