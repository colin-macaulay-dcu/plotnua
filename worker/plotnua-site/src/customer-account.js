const SESSION = '__Host-plotnua-customer';
const SESSION_AGE = 7 * 24 * 60 * 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ITEM_LIMIT = 250;
const PAGE_SIZE = 25;

const json = (body, status = 200, headers = {}) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
});
const error = (message, status) => json({ error: message }, status);
const emailAddress = value => String(value ?? '').trim().toLowerCase();
const cookie = (value, age) => `${SESSION}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const seconds = () => Math.floor(Date.now() / 1000);
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';

async function hash(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

function readSessionToken(request) {
  return request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-plotnua-customer=([a-f0-9-]{72})(?:;|$)/)?.[1];
}

async function auth(env, endpoint, payload) {
  let response;
  try {
    response = await fetch(`${env.CUSTOMER_AUTH_URL}/auth/v1/${endpoint}`, {
      method: 'POST',
      redirect: 'manual',
      headers: { apikey: env.CUSTOMER_AUTH_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    // Never log a provider response body, email address, code or secret.
    console.warn('Customer auth connection failed', { operation: endpoint, errorType: error?.name });
    throw error;
  }
  if (response.status >= 500 || (response.status >= 300 && response.status < 400)) {
    console.warn('Customer auth provider unavailable', { operation: endpoint, status: response.status });
    throw new Error('Customer authentication provider unavailable');
  }
  return response;
}

function savedItem(value) {
  const kind = value?.kind;
  let key = text(value?.key, 1024);
  const detail = text(value?.detail, 180);
  if (kind === 'building' || kind === 'discovery') {
    if (!/^[\w-]{1,120}$/.test(key)) return null;
  } else if (kind === 'link') {
    try {
      const url = new URL(key);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
      key = url.href;
    } catch { return null; }
  } else {
    return null;
  }
  return { kind, key, title: text(value.title, 180) || key, detail };
}

async function orderHistory(env, email, before) {
  // The reader is an internal Worker service with a single read-only operation.
  const response = await env.CUSTOMER_ORDER_SERVICE.fetch('https://customer-orders.internal/history', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, before, limit: PAGE_SIZE }),
  });
  if (!response.ok) throw new Error('Customer order history unavailable');
  return response.json();
}

export async function customerAccount(request, env, url) {
  const action = url.pathname.slice('/api/customer/'.length);
  const stageOnly = env.CUSTOMER_ACCOUNTS_STAGE_ONLY === 'true';
  const testEmails = new Set(String(env.CUSTOMER_ACCOUNT_TEST_EMAILS || '').split(',').map(emailAddress).filter(email => EMAIL.test(email)));
  if (env.CUSTOMER_ACCOUNTS_ENABLED !== 'true' || !env.CUSTOMER_DATA ||
      !env.CUSTOMER_ORDER_SERVICE || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(env.CUSTOMER_AUTH_URL || '') ||
      !env.CUSTOMER_AUTH_KEY || (stageOnly && !testEmails.size)) return error('Customer accounts are currently unavailable.', 503);

  const db = env.CUSTOMER_DATA;
  try {
    let input = {};
    if (request.method === 'POST') {
      if (request.headers.get('Origin') !== url.origin) return error('Request refused.', 403);
      if (request.headers.get('Content-Type') !== 'application/json') return error('Invalid request.', 415);
      if (!request.body) return error('Invalid request.', 400);
      const reader = request.body.getReader();
      const decoder = new TextDecoder();
      let raw = '', byteCount = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        byteCount += value.byteLength;
        if (byteCount > 300_000) {
          await reader.cancel();
          return error('Request is too large.', 413);
        }
        raw += decoder.decode(value, { stream: true });
      }
      try { input = JSON.parse(raw + decoder.decode()); } catch { return error('Invalid request.', 400); }
      if (!input || typeof input !== 'object' || Array.isArray(input)) return error('Invalid request.', 400);
    } else if (request.method !== 'GET') {
      return error('Method not allowed.', 405);
    }

    if (request.method === 'POST' && ['code', 'verify'].includes(action)) {
      const email = emailAddress(input.email);
      if (email.length > 254 || !EMAIL.test(email)) return error('Enter a valid email address.', 400);
      if (stageOnly && !testEmails.has(email)) return error('Use an approved staging email address.', 403);
      if (action === 'code') {
        const response = await auth(env, 'otp', { email, create_user: true });
        if (response.status === 429) return error('Wait a minute before requesting another code.', 429);
        if (!response.ok) return error('A code could not be sent. Please try again shortly.', 503);
        return json({ ok: true });
      }
      if (typeof input.code !== 'string' || !/^\d{6,10}$/.test(input.code)) return error('Enter the code from your email.', 400);
      const response = await auth(env, 'verify', { email, token: input.code, type: 'email' });
      if (response.status === 429) return error('Too many attempts. Please try again shortly.', 429);
      if (!response.ok) return error('That code could not be verified. Request a fresh one.', 400);
      const { user } = await response.json();
      if (!user?.email_confirmed_at || emailAddress(user.email) !== email ||
          !/^[0-9a-f-]{36}$/i.test(user.id || '')) throw new Error('Unexpected verified customer identity');
      const token = crypto.randomUUID() + crypto.randomUUID();
      const previous = readSessionToken(request);
      const statements = [
        db.prepare('DELETE FROM customer_sessions WHERE expires_at <= ?').bind(seconds()),
        db.prepare('INSERT INTO customer_sessions VALUES (?, ?, ?, ?)').bind(await hash(token), user.id, email, seconds() + SESSION_AGE),
      ];
      if (previous) statements.push(db.prepare('DELETE FROM customer_sessions WHERE token_hash = ?').bind(await hash(previous)));
      await db.batch(statements);
      return json({ ok: true }, 200, { 'Set-Cookie': cookie(token, SESSION_AGE) });
    }

    const token = readSessionToken(request);
    const key = token ? await hash(token) : null;
    if (request.method === 'POST' && action === 'logout') {
      if (key) await db.prepare('DELETE FROM customer_sessions WHERE token_hash = ?').bind(key).run();
      return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
    }
    const session = key && await db.prepare('SELECT customer_id, email FROM customer_sessions WHERE token_hash = ? AND expires_at > ?')
      .bind(key, seconds()).first();
    if (!session || (stageOnly && !testEmails.has(session.email))) return error('Sign in to continue.', 401);
    const { customer_id: customer, email } = session;
    if (request.method === 'GET') {
      if (action === 'orders') {
        const before = url.searchParams.get('before');
        if (before && !/^\d{4}-\d\d-\d\dT[0-9:.]+Z\|PA-O-[A-Z0-9-]+$/i.test(before)) return error('Invalid order page.', 400);
        return json(await orderHistory(env, email, before));
      }
      if (action !== 'profile') return error('Not found.', 404);
      const [profile, saved] = await db.batch([
        db.prepare('SELECT display_name FROM customer_profiles WHERE customer_id = ?').bind(customer),
        db.prepare('SELECT kind, item_key AS key, title, detail FROM customer_saves WHERE customer_id = ? ORDER BY title COLLATE NOCASE').bind(customer),
      ]);
      return json({ email, name: profile.results[0]?.display_name || '', saved: saved.results });
    }
    if (action === 'profile') {
      if (typeof input.name !== 'string' || input.name.length > 80) return error('Use up to 80 characters for your name.', 400);
      await db.prepare('INSERT INTO customer_profiles VALUES (?, ?) ON CONFLICT(customer_id) DO UPDATE SET display_name = excluded.display_name')
        .bind(customer, input.name.trim()).run();
    } else if (action === 'remove') {
      const item = savedItem(input);
      if (!item) return error('Invalid saved item.', 400);
      await db.prepare('DELETE FROM customer_saves WHERE customer_id = ? AND kind = ? AND item_key = ?')
        .bind(customer, item.kind, item.key).run();
    } else if (action === 'import') {
      if (!Array.isArray(input.items) || input.items.length > ITEM_LIMIT) return error('Import up to 250 saved items at a time.', 400);
      const items = input.items.map(savedItem);
      if (items.some(item => !item)) return error('One or more saved items are invalid.', 400);
      const values = JSON.stringify(items);
      const { meta } = await db.prepare(`
        WITH items AS (
          SELECT DISTINCT value ->> '$.kind' AS kind, value ->> '$.key' AS item_key,
            value ->> '$.title' AS title, value ->> '$.detail' AS detail FROM json_each(?)
        )
        INSERT OR IGNORE INTO customer_saves
        SELECT ?, kind, item_key, title, detail FROM items
        WHERE NOT EXISTS (SELECT 1 FROM customer_saves AS saved
          WHERE saved.customer_id = ? AND saved.kind = items.kind AND saved.item_key = items.item_key)
        LIMIT MAX(0, ? - (SELECT COUNT(*) FROM customer_saves WHERE customer_id = ?))
      `).bind(values, customer, customer, ITEM_LIMIT, customer).run();
      return json({ ok: true, added: meta.changes });
    } else {
      return error('Not found.', 404);
    }
    return json({ ok: true });
  } catch {
    // Keep email addresses, codes, cookies and order data out of application logs.
    return error('Your account is temporarily unavailable. Please try again.', 503);
  }
}
