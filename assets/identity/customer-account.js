(() => {
  const $ = id => document.getElementById(id);
  const say = message => { $('account-status').textContent = message; };
  const eur = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
  const date = new Intl.DateTimeFormat('en-IE', { dateStyle: 'medium', timeZone: 'Europe/Dublin' });
  const emailForm = $('account-email');
  const codeForm = $('account-code');
  let email = '';
  let nextOrderPage = null;
  let orderView = 0;
  const checkPages = {
    'disc026-compute-readiness': 'disc026-compute-readiness-check.html',
    'disc036-extension-brief': 'discovery-extend-the-house.html',
  };

  async function api(path, body) {
    const response = await fetch('/api/customer/' + path, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const error = new Error(data?.error || 'Your account is currently unavailable. Please try again later.');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function node(tag, value) {
    const result = document.createElement(tag);
    if (value) result.textContent = value;
    return result;
  }

  function run(button, work) {
    button.disabled = true;
    return work().catch(error => {
      if (error.status === 401) showLogin();
      say(error.message);
    }).finally(() => { button.disabled = false; });
  }

  function localSaves() {
    let data;
    try { data = JSON.parse(localStorage.getItem('plotnua.myplot.v1') || 'null'); } catch { return []; }
    if (!data) return [];
    if (Array.isArray(data)) data = { saved: data.map(productId => ({ productId })) };
    if (data.schema > 1) return [];
    const list = key => Array.isArray(data[key]) ? data[key] : [];
    const records = new Map();
    const add = (kind, key, title, detail) => records.set(kind + ':' + key, { kind, key, title, detail });
    for (const item of list('saved')) {
      if (typeof item?.productId === 'string' && /^[\w-]{1,120}$/.test(item.productId)) {
        add('building', item.productId, item.name || 'Saved building', item.supplier);
      }
    }
    for (const item of list('journeys')) {
      if (typeof item?.journeyId === 'string' && /^[\w-]{1,120}$/.test(item.journeyId)) {
        add('discovery', item.journeyId, item.title || 'Saved discovery');
      }
    }
    for (const item of list('added')) {
      try {
        const url = new URL(item?.url);
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) continue;
        if (url.href.length <= 1024) add('link', url.href, item.name || url.hostname, item.supplier);
      } catch { /* The other saved items can still be imported. */ }
    }
    return [...records.values()];
  }

  function itemHref(item) {
    if (item.kind === 'building') return '/your-plot.html?product=' + encodeURIComponent(item.key);
    if (item.kind === 'discovery') {
      return /^disc\d+-[a-z0-9-]+$/.test(item.key) ? '/' + (checkPages[item.key] ?? item.key + '.html') : null;
    }
    try {
      const url = new URL(item.key);
      if (['https:', 'http:'].includes(url.protocol)) return url.href;
    } catch { /* An invalid URL is displayed as text only. */ }
    return null;
  }

  function renderSaved(items) {
    $('saved-list').replaceChildren(...items.map(item => {
      const row = node('li');
      const summary = node('div');
      const href = itemHref(item);
      const title = node(href ? 'a' : 'strong', item.title);
      if (href) title.href = href;
      summary.append(title);
      if (item.detail) summary.append(node('p', item.detail));
      const remove = node('button', 'Remove');
      remove.className = 'quiet';
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Remove ' + item.title + ' from account');
      remove.addEventListener('click', () => run(remove, async () => {
        await api('remove', { kind: item.kind, key: item.key });
        await loadProfile();
        say('Item removed from your account.');
      }));
      row.append(summary, remove);
      return row;
    }));
    $('saved-empty').hidden = items.length > 0;
    const keys = new Set(items.map(item => item.kind + ':' + item.key));
    $('import-panel').hidden = !localSaves().some(item => !keys.has(item.kind + ':' + item.key));
  }

  function orderLabel(order) {
    if (order.paymentStatus === 'refunded') return 'Refunded';
    if (order.paymentStatus === 'partially_refunded') return 'Partially refunded';
    if (order.status === 'refund_pending') return 'Refund pending';
    if (order.status === 'disputed') return 'Payment under review';
    if (order.status === 'cancelled') return 'Cancelled';
    if (order.deliveryStatus === 'delivered') return 'Delivered';
    if (order.deliveryStatus === 'dispatched') return 'Dispatched';
    return 'Paid';
  }

  async function loadOrders(initial) {
    const view = orderView;
    const path = initial ? 'orders' : 'orders?before=' + encodeURIComponent(nextOrderPage);
    const { orders, next } = await api(path);
    if (view !== orderView) return;
    nextOrderPage = next;
    $('more-orders').hidden = !next;
    $('order-status').textContent = initial && !orders.length ? 'No purchases found for this email yet.' : '';
    $('order-list').append(...orders.map(order => {
      const row = node('li');
      const item = node('div');
      item.append(node('strong', order.title), node('p', order.artist), node('p', [order.reference, order.basket].filter(Boolean).join(' · ')));
      const summary = node('div');
      summary.className = 'order-summary';
      summary.append(node('strong', orderLabel(order)));
      const amount = Number.isSafeInteger(order.paidAmount) ? eur.format(order.paidAmount / 100) : '';
      const paid = new Date(order.paidAt);
      summary.append(node('p', [amount, Number.isNaN(+paid) ? '' : date.format(paid)].filter(Boolean).join(' · ')));
      row.append(item, summary);
      return row;
    }));
  }

  async function loadProfile() {
    const profile = await api('profile');
    $('account-address').textContent = profile.email;
    $('customer-name').value = profile.name;
    renderSaved(profile.saved);
    return profile;
  }

  function showLogin() {
    orderView++;
    $('account-content').hidden = true;
    $('account-sign-in').hidden = false;
    $('account-address').textContent = '';
    $('customer-name').value = '';
    $('saved-list').replaceChildren();
    $('order-list').replaceChildren();
    $('order-status').textContent = '';
    $('more-orders').hidden = true;
    nextOrderPage = null;
    codeForm.reset();
    codeForm.hidden = true;
    emailForm.hidden = false;
  }

  async function openAccount() {
    await loadProfile();
    $('account-sign-in').hidden = true;
    $('account-content').hidden = false;
    say('');
    $('order-list').replaceChildren();
    $('order-status').textContent = 'Loading orders…';
    const view = ++orderView;
    try { await loadOrders(true); } catch (error) {
      if (view !== orderView) return;
      if (error.status === 401) showLogin();
      else $('order-status').textContent = 'Orders are temporarily unavailable. Reload the page to try again.';
    }
  }

  emailForm.addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
      email = $('customer-email').value.trim();
      await api('code', { email });
      $('code-recipient').textContent = 'Enter the code sent to ' + email + '.';
      emailForm.hidden = true;
      codeForm.hidden = false;
      $('customer-code').focus();
      say('');
    });
  });
  codeForm.addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
      await api('verify', { email, code: $('customer-code').value });
      codeForm.reset();
      await openAccount();
    });
  });
  $('change-email').addEventListener('click', () => {
    codeForm.hidden = true;
    emailForm.hidden = false;
    $('customer-email').focus();
    say('');
  });
  $('import-saves').addEventListener('click', event => run(event.currentTarget, async () => {
    const profile = await api('profile');
    const keys = new Set(profile.saved.map(item => item.kind + ':' + item.key));
    const items = localSaves().filter(item => !keys.has(item.kind + ':' + item.key));
    const { added } = await api('import', { items: items.slice(0, 250) });
    await loadProfile();
    say(added === items.length
      ? `${added} ${added === 1 ? 'item' : 'items'} added to your account.`
      : `${added} items added. Your account can hold up to 250 saved items.`);
  }));
  $('account-name').addEventListener('submit', event => {
    event.preventDefault();
    run(event.submitter, async () => {
      await api('profile', { name: $('customer-name').value });
      say('Your display name was saved.');
    });
  });
  $('more-orders').addEventListener('click', event => run(event.currentTarget, () => loadOrders(false)));
  $('sign-out').addEventListener('click', event => run(event.currentTarget, async () => {
    await api('logout', {});
    showLogin();
    email = '';
    emailForm.reset();
    $('customer-email').focus();
    say('You’re signed out.');
  }));

  openAccount().catch(error => {
    if (error.status === 401) {
      showLogin();
      say('');
    } else {
      say(error.message);
    }
  });
})();
