import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import site from '../src/index.js';
import orders from '../../plotart-studio/src/customer-orders.js';

const origin = 'https://plotnua.ie';
const authOrigin = 'https://customerpreview.supabase.co';
const buyer = 'buyer@example.test';
const other = 'other@example.test';
const buyerId = 'c03f4860-2a7b-4b15-a8b4-6fc390a85944';
const otherId = '3799c73e-e719-47c2-9dc8-bc4303eb7bcc';
const codeFor = email => email === buyer ? '123456' : '01234567';

function database(sql) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(sql);
  return {
    sqlite,
    prepare(query) {
      return { bind(...params) {
        const statement = sqlite.prepare(query);
        return {
          first: async () => statement.get(...params),
          all: async () => ({ results: statement.all(...params) }),
          run: async () => ({ meta: statement.run(...params) }),
        };
      } };
    },
    batch(statements) {
      sqlite.exec('BEGIN');
      return Promise.all(statements.map(statement => statement.all ? statement.all() : statement.run()))
        .then(result => { sqlite.exec('COMMIT'); return result; }, error => { sqlite.exec('ROLLBACK'); throw error; });
    },
  };
}

export function fixture() {
  const customerDb = database(readFileSync(new URL('../customer-schema.sql', import.meta.url), 'utf8'));
  const migration = readFileSync(new URL('../../plotart-studio/migrations/0017_managed_checkout_pilot.sql', import.meta.url), 'utf8');
  const orderDb = database(migration.match(/CREATE TABLE IF NOT EXISTS checkout_orders \([\s\S]*?\n\);/)[0]);
  const add = orderDb.sqlite.prepare(`
    INSERT INTO checkout_orders (id, reference, artist_id, artwork_id, enquiry_ref, status, payment_status,
      fulfilment_status, buyer_email, livemode, paid_at, artwork_snapshot, seller, amount_received_cents,
      created_by, created_at, updated_at)
    VALUES (?, ?, 'artist', 'artwork', 'PA-B-PREVIEW', ?, ?, ?, ?, ?, ?, ?, '{"name":"Sample Artist"}',
      120000, 'fixture', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z')
  `);
  const paidAt = '2026-12-24T12:00:00.000Z';
  add.run('1', 'PA-O-PREVIEW-ONE', 'delivered', 'paid', 'delivered', buyer.toUpperCase(), 1, paidAt, '{"title":"Winter Light"}');
  add.run('2', 'PA-O-PREVIEW-TWO', 'refunded', 'refunded', 'none', other, 1, paidAt, '{"title":"Private Order"}');
  add.run('3', 'PA-O-PREVIEW-TEST', 'paid', 'paid', 'none', buyer, 0, paidAt, '{"title":"Test Order"}');
  add.run('4', 'PA-O-PREVIEW-OPEN', 'checkout_open', 'open', 'none', buyer, 1, null, '{"title":"Unpaid Order"}');

  const pending = new Set();
  const mockAuth = async (url, options) => {
    assert.ok(url.startsWith(authOrigin + '/auth/v1/'));
    const body = JSON.parse(options.body);
    if (![buyer, other].includes(body.email)) return Response.json({}, { status: 400 });
    if (url.endsWith('/otp')) {
      pending.add(body.email);
      return Response.json({});
    }
    if (body.token !== codeFor(body.email) || !pending.delete(body.email)) return Response.json({}, { status: 400 });
    return Response.json({ user: {
      id: body.email === buyer ? buyerId : otherId,
      email: body.email,
      email_confirmed_at: paidAt,
    } });
  };
  const env = {
    CUSTOMER_ACCOUNTS_ENABLED: 'true',
    CUSTOMER_ACCOUNT_ORIGIN: origin,
    CUSTOMER_AUTH_URL: authOrigin,
    CUSTOMER_AUTH_KEY: 'test',
    CUSTOMER_DATA: customerDb,
    CUSTOMER_ORDER_SERVICE: { fetch: (url, options) => orders.fetch(new Request(url, options), { DB: orderDb }) },
  };
  return { env, mockAuth, add, paidAt };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) test('customer account: sign-in, saves, isolation, order history, pagination and sign-out', async t => {
  const { env, mockAuth, add, paidAt } = fixture();
  t.mock.method(globalThis, 'fetch', mockAuth);
  const get = (path, cookie) => site.fetch(new Request(origin + '/api/customer/' + path, { headers: cookie ? { Cookie: cookie } : {} }), env);
  const post = (path, data, cookie, requestOrigin = origin) => site.fetch(new Request(origin + '/api/customer/' + path, {
    method: 'POST', headers: { Origin: requestOrigin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(data),
  }), env);
  const signIn = async email => {
    assert.equal((await post('code', { email })).status, 200);
    assert.equal((await post('verify', { email, code: '654321' })).status, 400);
    const result = await post('verify', { email, code: codeFor(email) });
    assert.equal(result.status, 200);
    const cookie = result.headers.get('Set-Cookie');
    assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/);
    return cookie.split(';')[0];
  };
  assert.equal((await get('orders')).status, 401);
  const session = await signIn(buyer);
  const secondDevice = await signIn(buyer);
  const otherSession = await signIn(other);
  const item = { kind: 'building', key: 'recQmO34TajMZh10v', title: 'Monaco 28', detail: 'Gardenhouse24' };
  assert.equal((await post('import', { items: [item] }, session, 'https://other.example')).status, 403);
  assert.equal((await post('import', { items: [{ kind: 'link', key: 'javascript:void(0)' }] }, session)).status, 400);
  assert.deepEqual(await (await post('import', { items: [item, item] }, session)).json(), { ok: true, added: 1 });
  assert.equal((await post('profile', { name: 'Sample Buyer' }, session)).status, 200);
  const profile = await get('profile', secondDevice);
  assert.equal(profile.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await profile.json(), { email: buyer, name: 'Sample Buyer', saved: [item] });
  assert.deepEqual((await (await get('profile', otherSession)).json()).saved, []);
  const history = await (await get('orders', session)).json();
  assert.deepEqual(history.orders.map(order => order.title), ['Winter Light']);
  assert.equal(history.orders[0].basket, 'PA-B-PREVIEW');
  assert.equal('buyer_email' in history.orders[0], false);
  assert.deepEqual((await (await get('orders', otherSession)).json()).orders.map(order => order.title), ['Private Order']);
  for (let i = 0; i < 26; i++) {
    add.run(`old${i}`, `PA-O-OLDER-${i}`, 'paid', 'paid', 'none', buyer, 1, paidAt, '{"title":"A prior purchase"}');
  }
  const firstPage = await (await get('orders', session)).json();
  const secondPage = await (await get('orders?before=' + encodeURIComponent(firstPage.next), session)).json();
  assert.equal(firstPage.orders.length, 25);
  assert.equal(secondPage.orders.length, 2);
  assert.equal(new Set([...firstPage.orders, ...secondPage.orders].map(order => order.reference)).size, 27);
  assert.equal((await post('remove', item, session)).status, 200);
  assert.deepEqual((await (await get('profile', secondDevice)).json()).saved, []);
  assert.equal((await post('logout', {}, session)).status, 200);
  assert.equal((await get('profile', session)).status, 401);
  assert.equal((await get('profile', secondDevice)).status, 200);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) test('staging sign-in requires an approved test inbox', async t => {
  const { env, mockAuth } = fixture();
  const auth = t.mock.method(globalThis, 'fetch', mockAuth);
  const code = email => site.fetch(new Request(origin + '/api/customer/code', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  }), env);
  env.CUSTOMER_ACCOUNTS_STAGE_ONLY = 'true';
  assert.equal((await code(buyer)).status, 503);
  env.CUSTOMER_ACCOUNT_TEST_EMAILS = buyer;
  assert.equal((await code(other)).status, 403);
  assert.equal(auth.mock.callCount(), 0);
  assert.equal((await code(buyer)).status, 200);
  assert.equal(auth.mock.callCount(), 1);
});
