/**
 * Sandbox end-to-end tests (no dependencies, no sockets, no wrangler).
 * Drives the real Worker router in-process with CHECKOUT_PROVIDER=fake and
 * TEST_MODE, walking the full flow: session -> sandbox hosted pay -> paid
 * order -> signed download -> recovery, plus webhook security, idempotency,
 * and server-side pricing.
 *
 * D1 and R2 are faked with in-memory tables implementing the same narrow
 * binding surface the Worker uses (prepare/bind/first/all/run, bucket.get).
 * SQL *syntax* is validated separately against real SQLite (schema.sql).
 *
 * Run: npm test (from server/)
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../src/router.js';
import { Store } from '../src/store.js';
import { getProvider } from '../src/providers.js';
import { getStorage } from '../src/storage.js';
import { getMailer } from '../src/email.js';
import { getProduct, getPrice } from '../src/catalog.js';
import { loadConfig } from '../src/config.js';
import { hmacHex } from '../src/signing.js';

const ORIGIN = 'http://127.0.0.1:8787';

const ORDER_INSERT_COLUMNS = [
  'id', 'token', 'product_id', 'email', 'amount', 'currency', 'status',
  'provider', 'provider_ref', 'test_mode', 'created_at', 'updated_at',
  'paid_at', 'last_event_id', 'email_error',
];

/** In-memory D1: routes the exact statement shapes store.js emits. */
function makeFakeDb() {
  const orders = new Map();
  const events = new Map();
  const idem = new Map();
  const downloads = [];

  function runQuery(sql, params, mode) {
    if (sql.startsWith('SELECT id, token, product_id')) {
      if (sql.includes('WHERE id = ?')) {
        const row = orders.get(params[0]) || null;
        return mode === 'first' ? row : [row].filter(Boolean);
      }
      if (sql.includes('WHERE provider = ? AND provider_ref = ?')) {
        const row = [...orders.values()].find((o) => o.provider === params[0] && o.provider_ref === params[1]) || null;
        return mode === 'first' ? row : [row].filter(Boolean);
      }
      if (sql.includes("WHERE email = ? AND status = 'paid'")) {
        return [...orders.values()].filter((o) => o.email === params[0] && o.status === 'paid');
      }
      if (sql.includes('ORDER BY created_at')) {
        return [...orders.values()].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      }
    }
    if (sql.startsWith('INSERT INTO orders')) {
      const row = {};
      ORDER_INSERT_COLUMNS.forEach((col, i) => {
        row[col] = params[i];
      });
      if (orders.has(row.id)) throw new Error(`Order ${row.id} already exists.`);
      orders.set(row.id, row);
      return null;
    }
    if (sql.startsWith('UPDATE orders SET')) {
      const setClause = sql.slice('UPDATE orders SET '.length, sql.lastIndexOf(' WHERE id = ?'));
      const cols = setClause.split(', ').map((part) => part.split(' = ?')[0]);
      const id = params[params.length - 1];
      const row = orders.get(id);
      if (row) cols.forEach((col, i) => {
        row[col] = params[i];
      });
      return null;
    }
    if (sql.startsWith('SELECT 1 AS found FROM webhook_events')) {
      return events.has(params[0]) ? { found: 1 } : null;
    }
    if (sql.startsWith('INSERT OR REPLACE INTO webhook_events')) {
      events.set(params[0], { id: params[0], record: params[1], processed_at: params[2] });
      return null;
    }
    if (sql.startsWith('SELECT value FROM idempotency')) {
      return idem.has(params[0]) ? { value: idem.get(params[0]).value } : null;
    }
    if (sql.startsWith('INSERT OR REPLACE INTO idempotency')) {
      idem.set(params[0], { key: params[0], value: params[1], stored_at: params[2] });
      return null;
    }
    if (sql.startsWith('INSERT INTO downloads')) {
      downloads.push({ entry: params[0], at: params[1] });
      return null;
    }
    if (sql.startsWith('SELECT entry FROM downloads')) {
      return downloads.slice(-params[0]).reverse().map((d) => ({ entry: d.entry }));
    }
    throw new Error(`fake-db: unsupported SQL: ${sql}`);
  }

  return {
    _tables: { orders, events, idem, downloads },
    prepare(sql) {
      const stmt = {
        _params: [],
        bind(...params) {
          stmt._params = params;
          return stmt;
        },
        async first() {
          return runQuery(sql, stmt._params, 'first');
        },
        async all() {
          return { results: runQuery(sql, stmt._params, 'all') || [] };
        },
        async run() {
          runQuery(sql, stmt._params, 'run');
          return { success: true };
        },
      };
      return stmt;
    },
  };
}

/** In-memory R2 bucket seeded with dummy private PDFs. */
function makeFakeBucket() {
  const files = new Map();
  for (const name of [
    'online-seller-playbook-v1.pdf',
    'online-seller-costing-sheet.pdf',
    'online-seller-listing-templates.pdf',
    'online-seller-order-tracker.pdf',
    'online-seller-launch-checklist.pdf',
  ]) {
    files.set(`online-seller/${name}`, `%PDF-1.4 test fixture ${name}\n`);
  }
  return {
    async get(key) {
      if (!files.has(key)) return null;
      const bytes = new TextEncoder().encode(files.get(key));
      return { body: new Blob([bytes]).stream(), size: bytes.length };
    },
    async put(key, value) {
      files.set(key, String(value));
    },
  };
}

function boot() {
  const config = {
    siteBaseUrl: 'https://algermakiputin.com',
    provider: 'fake',
    testMode: true,
    paymongoSecretKey: '',
    paymongoWebhookSecret: 'whsec_test_123',
    xenditSecretKey: '',
    xenditCallbackToken: 'xendit_callback_test_123',
    signingSecret: 'signing_test_secret_1234567890',
    adminToken: 'admin_test_token_1234567890',
    emailDriver: 'console',
    emailFrom: 'orders@example.com',
    brevoApiKey: '',
    resendApiKey: '',
    downloadTtlHours: 72,
    downloadMaxUses: 10,
    rateLimitSessionPerHour: 1000,
    rateLimitRecoverPerHour: 1000,
  };
  const db = makeFakeDb();
  const bucket = makeFakeBucket();
  const store = new Store(db);
  const app = createApp({
    config,
    store,
    provider: getProvider(config),
    storage: getStorage(bucket),
    mailer: getMailer(config),
  });
  return { config, store, db, bucket, app };
}

/** Drive app.handle with real Requests. Returns { status, headers, text, json }. */
async function call(app, { method = 'GET', url = '/', headers = {}, body = null, ip = '10.0.0.1' }) {
  const res = await app.handle(
    new Request(`${ORIGIN}${url}`, {
      method,
      headers: { 'cf-connecting-ip': ip, ...headers },
      body,
    })
  );
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

function postJson(app, url, body, headers = {}) {
  return call(app, {
    method: 'POST',
    url,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

/** Convert an absolute Worker URL into a router path. */
function workerPath(fullUrl) {
  const u = new URL(fullUrl);
  return `${u.pathname}${u.search}`;
}

test('health reports sandbox mode', async () => {
  const { app } = boot();
  const res = await call(app, { url: '/v1/health' });
  assert.equal(res.status, 200);
  assert.equal(res.json.ok, true);
  assert.equal(res.json.provider, 'fake');
  assert.equal(res.json.testMode, true);
});

test('full sandbox flow: session -> pay -> paid -> download -> logged', async () => {
  const { app, store } = boot();

  // 1. Create session. A tampered client price MUST be ignored.
  const created = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'buyer@example.com',
    amount: 100, // attacker-supplied; server must ignore
    price: 1,
  });
  assert.equal(created.status, 200);
  assert.equal(created.json.testMode, true);
  assert.equal(created.json.amount, 49900); // server catalog price, not 100
  assert.equal(created.json.returnsToSite, true); // sandbox imitates a redirect flow
  assert.match(created.json.checkoutUrl, /\/v1\/sandbox\/pay\//);

  // 2. Before payment: order is pending and carries NO downloads.
  const pending = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(pending.status, 200);
  assert.equal(pending.json.status, 'pending');
  assert.equal(pending.json.downloads, undefined);

  // 3. Sandbox hosted page renders with a sandbox banner.
  const page = await call(app, { url: workerPath(created.json.checkoutUrl) });
  assert.equal(page.status, 200);
  assert.match(page.text, /SANDBOX/);

  // 4. Simulate provider payment (POST like the sandbox form).
  const pay = await call(app, {
    method: 'POST',
    url: workerPath(created.json.checkoutUrl),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'action=pay',
  });
  assert.equal(pay.status, 302);
  assert.match(pay.headers.get('location'), /checkout\/success\/\?order=/);

  // 5. After payment processing: paid + signed downloads.
  const paid = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(paid.status, 200);
  assert.equal(paid.json.status, 'paid');
  assert.equal(paid.json.downloads.length, 5);
  assert.ok(paid.json.downloads[0].url.includes('/v1/download/'));

  // 6. Download the first file through the signed link.
  const dl = await call(app, { url: workerPath(paid.json.downloads[0].url) });
  assert.equal(dl.status, 200);
  assert.match(dl.text, /test fixture/);

  // 7. Download was logged.
  const logs = await store.readDownloadLog();
  assert.equal(logs.filter((l) => l.ok && l.orderId === created.json.orderId).length, 1);

  // 8. Replaying the sandbox pay is idempotent (still exactly one paid order).
  await call(app, {
    method: 'POST',
    url: workerPath(created.json.checkoutUrl),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'action=pay',
  });
  const orders = (await store.listOrders()).filter((o) => o.id === created.json.orderId);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].status, 'paid');
});

test('cancel path never grants access', async () => {
  const { app } = boot();
  const created = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'cancel@example.com',
  });
  const cancel = await call(app, {
    method: 'POST',
    url: workerPath(created.json.checkoutUrl),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'action=cancel',
  });
  assert.equal(cancel.status, 302);
  assert.match(cancel.headers.get('location'), /checkout\/cancel\//);
  const order = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(order.json.status, 'pending');
  assert.equal(order.json.downloads, undefined);
});

test('order access requires the token; links expire and verify', async () => {
  const { app, config } = boot();
  const created = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'locked@example.com',
  });
  // No token / wrong token -> uniform 404 (no probing).
  assert.equal((await call(app, { url: `/v1/orders/${created.json.orderId}` })).status, 404);
  assert.equal((await call(app, { url: `/v1/orders/${created.json.orderId}?token=wrong` })).status, 404);
  assert.equal((await call(app, { url: `/v1/orders/ord_nope?token=${created.json.token}` })).status, 404);

  // Pay, then tamper with the download signature.
  await call(app, {
    method: 'POST',
    url: workerPath(created.json.checkoutUrl),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'action=pay',
  });
  const paid = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  const good = new URL(paid.json.downloads[0].url);
  assert.equal(good.origin, ORIGIN); // links point at the Worker that minted them
  const tampered = new URL(paid.json.downloads[0].url);
  tampered.searchParams.set('sig', '0'.repeat(64));
  assert.equal((await call(app, { url: workerPath(tampered.toString()) })).status, 403);

  // Expired link is rejected.
  const expired = new URL(paid.json.downloads[0].url);
  const pastExp = String(Math.floor(Date.now() / 1000) - 10);
  expired.searchParams.set('exp', pastExp);
  expired.searchParams.set('sig', await hmacHex(config.signingSecret, `${created.json.orderId}.0.${pastExp}`));
  assert.equal((await call(app, { url: workerPath(expired.toString()) })).status, 403);
  assert.equal((await call(app, { url: workerPath(good.toString()) })).status, 200);
});

test('create-session is idempotent on Idempotency-Key', async () => {
  const { app } = boot();
  const payload = { productId: 'playbook-online-seller', email: 'idem@example.com' };
  const first = await postJson(app, '/v1/checkout/sessions', payload, { 'Idempotency-Key': 'key-123' });
  const second = await postJson(app, '/v1/checkout/sessions', payload, { 'Idempotency-Key': 'key-123' });
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(second.json.orderId, first.json.orderId);
  assert.equal(second.json.idempotentReplay, true);
});

test('paymongo webhook: bad signature rejected, good marks paid once', async () => {
  const { app, config } = boot();
  const created = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'pm@example.com',
  });
  // link.payment.paid shape per PayMongo docs; metadata lookup path.
  const event = {
    data: {
      id: 'evt_test_001',
      attributes: {
        type: 'link.payment.paid',
        data: {
          id: 'link_test_1',
          attributes: {
            amount: 49900,
            currency: 'PHP',
            status: 'paid',
            reference_number: 'abc123',
            metadata: { order_id: created.json.orderId },
            payments: [{ id: 'pay_test_1', attributes: { amount: 49900, status: 'paid' } }],
          },
        },
      },
    },
  };
  const raw = JSON.stringify(event);
  const ts = '1720000000';
  const goodSig = await hmacHex(config.paymongoWebhookSecret, `${ts}.${raw}`);

  const bad = await call(app, {
    method: 'POST',
    url: '/v1/webhooks/paymongo',
    headers: { 'Content-Type': 'application/json', 'Paymongo-Signature': `t=${ts},test=deadbeef,live=deadbeef` },
    body: raw,
  });
  assert.equal(bad.status, 401);

  const goodHeaders = {
    'Content-Type': 'application/json',
    'Paymongo-Signature': `t=${ts},test=${goodSig},live=${goodSig}`,
  };
  const first = await call(app, { method: 'POST', url: '/v1/webhooks/paymongo', headers: goodHeaders, body: raw });
  assert.equal(first.status, 200);
  const replay = await call(app, { method: 'POST', url: '/v1/webhooks/paymongo', headers: goodHeaders, body: raw });
  assert.equal(replay.json.duplicate, true);

  const order = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(order.json.status, 'paid');
});

test('paymongo webhook: link id matches providerRef; amount mismatch stays pending', async () => {
  const { app, config, store } = boot();
  const created = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'pmlink@example.com',
  });
  // Simulate a real PayMongo order: link id stored as providerRef.
  await store.updateOrder(created.json.orderId, { provider: 'paymongo', providerRef: 'link_test_9' });

  const signedPost = async (event) => {
    const raw = JSON.stringify(event);
    const ts = '1720000000';
    const sig = await hmacHex(config.paymongoWebhookSecret, `${ts}.${raw}`);
    return call(app, {
      method: 'POST',
      url: '/v1/webhooks/paymongo',
      headers: { 'Content-Type': 'application/json', 'Paymongo-Signature': `t=${ts},test=${sig},live=${sig}` },
      body: raw,
    });
  };
  const linkEvent = (id, amount) => ({
    data: {
      id,
      attributes: {
        type: 'link.payment.paid',
        data: { id: 'link_test_9', attributes: { amount, currency: 'PHP', status: 'paid' } },
      },
    },
  });

  // Wrong amount on the link must NOT mark paid (logged, acked).
  const short = await signedPost(linkEvent('evt_test_short', 100));
  assert.equal(short.status, 200);
  const stillPending = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(stillPending.json.status, 'pending');

  // Correct amount via providerRef lookup (no metadata) marks paid.
  const good = await signedPost(linkEvent('evt_test_good', 49900));
  assert.equal(good.status, 200);
  const paid = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(paid.json.status, 'paid');
});

test('xendit webhook: token verified, amount guarded, duplicates dropped', async () => {
  const { app, config } = boot();
  const created = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'xendit@example.com',
  });
  const callback = {
    id: 'inv_test_1',
    external_id: created.json.orderId,
    status: 'PAID',
    amount: 499,
    paid_amount: 499,
    paid_at: '2026-01-01T00:00:00Z',
  };
  const wrong = await postJson(app, '/v1/webhooks/xendit', callback, { 'x-callback-token': 'nope' });
  assert.equal(wrong.status, 401);

  const ok = await postJson(app, '/v1/webhooks/xendit', callback, {
    'x-callback-token': config.xenditCallbackToken,
  });
  assert.equal(ok.status, 200);
  const dup = await postJson(app, '/v1/webhooks/xendit', callback, {
    'x-callback-token': config.xenditCallbackToken,
  });
  assert.equal(dup.json.duplicate, true);
  const order = await call(app, {
    url: `/v1/orders/${created.json.orderId}?token=${created.json.token}`,
  });
  assert.equal(order.json.status, 'paid');

  // Amount mismatch must NOT mark paid.
  const created2 = await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'xendit2@example.com',
  });
  const short = { ...callback, id: 'inv_test_2', external_id: created2.json.orderId, paid_amount: 1 };
  await postJson(app, '/v1/webhooks/xendit', short, { 'x-callback-token': config.xenditCallbackToken });
  const order2 = await call(app, {
    url: `/v1/orders/${created2.json.orderId}?token=${created2.json.token}`,
  });
  assert.equal(order2.json.status, 'pending');
});

test('recovery is enumeration-safe; reconcile needs admin token', async () => {
  const { app, config } = boot();
  const nobody = await postJson(app, '/v1/recover', { email: 'ghost@example.com' });
  assert.equal(nobody.status, 200);
  assert.equal(nobody.json.ok, true);

  await postJson(app, '/v1/checkout/sessions', {
    productId: 'playbook-online-seller',
    email: 'rec@example.com',
  });
  // Unpaid order: same generic response.
  const unpaid = await postJson(app, '/v1/recover', { email: 'rec@example.com' });
  assert.deepEqual(unpaid.json, nobody.json);

  assert.equal((await call(app, { url: '/v1/admin/reconcile' })).status, 401);
  const report = await call(app, {
    url: '/v1/admin/reconcile?verify=false',
    headers: { Authorization: `Bearer ${config.adminToken}` },
  });
  assert.equal(report.status, 200);
  assert.equal(report.json.total, 1);
  assert.deepEqual(report.json.counts, { pending: 1 });
});

test('server catalog charges the MDX-matching price', () => {
  const product = getProduct('playbook-online-seller');
  assert.ok(product);
  assert.equal(getPrice(product), 49900);
  assert.equal(product.currency, 'PHP');
});

test('config: secrets required, fake provider refuses production mode', () => {
  assert.throws(() => loadConfig({}), /SIGNING_SECRET/);
  assert.throws(
    () =>
      loadConfig({
        CHECKOUT_PROVIDER: 'fake',
        CHECKOUT_TEST_MODE: 'false',
        SIGNING_SECRET: 'x',
        ADMIN_TOKEN: 'y',
      }),
    /requires CHECKOUT_TEST_MODE=true/
  );
  const config = loadConfig({ SIGNING_SECRET: 'x', ADMIN_TOKEN: 'y' });
  assert.equal(config.provider, 'paymongo');
  assert.equal(config.testMode, true);
});

test('paymongo provider: mints single-use payment links (stubbed fetch)', async () => {
  const realFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return {
      ok: true,
      status: 201,
      text: async () =>
        JSON.stringify({
          data: {
            id: 'link_new_1',
            url: 'https://pm.link/test/abc123',
            amount: 49900,
            currency: 'PHP',
            reference_number: 'abc123',
          },
        }),
    };
  };
  try {
    const provider = getProvider({ provider: 'paymongo' });
    assert.equal(provider.returnsToSite, false); // links never redirect back
    const product = getProduct('playbook-online-seller');
    const created = await provider.createSession({
      config: { paymongoSecretKey: 'sk_test_stub' },
      order: { id: 'ord_20260101_abcd', email: 'buyer@example.com' },
      product,
    });
    assert.equal(created.providerRef, 'link_new_1');
    assert.equal(created.checkoutUrl, 'https://pm.link/test/abc123');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.paymongo.com/v1/payment_links');
    assert.equal(calls[0].init.method, 'POST');
    const sent = JSON.parse(calls[0].init.body);
    assert.equal(sent.amount, 49900);
    assert.equal(sent.currency, 'PHP');
    assert.equal(sent.metadata.order_id, 'ord_20260101_abcd');
    assert.equal(sent.restriction.completed_sessions.limit, 1);
    assert.equal(calls[0].init.headers.Authorization, `Basic ${Buffer.from('sk_test_stub:').toString('base64')}`);
  } finally {
    global.fetch = realFetch;
  }
});

test('paymongo provider: retrieve reports paid only with a paid payment', async () => {
  const realFetch = global.fetch;
  let payments = [];
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: payments }) };
  };
  try {
    const provider = getProvider({ provider: 'paymongo' });
    const args = { config: { paymongoSecretKey: 'sk_test_stub' }, providerRef: 'link_x' };
    assert.equal((await provider.retrieve(args)).status, 'pending');
    payments = [{ payment_id: 'pay_1', amount: 49900, currency: 'PHP', status: 'paid' }];
    assert.equal((await provider.retrieve(args)).status, 'paid');
    assert.equal(calls[0], 'https://api.paymongo.com/v1/payment_links/link_x/payments?status=paid');
  } finally {
    global.fetch = realFetch;
  }
});

test('r2 storage blocks traversal; missing keys return null', async () => {
  const { bucket } = boot();
  const storage = getStorage(bucket);
  await assert.rejects(() => storage.resolve('../../etc/passwd'), /Invalid file key/);
  await assert.rejects(() => storage.resolve('/absolute/key.pdf'), /Invalid file key/);
  assert.equal(await storage.resolve('online-seller/does-not-exist.pdf'), null);
  const hit = await storage.resolve('online-seller/online-seller-playbook-v1.pdf');
  assert.equal(hit.kind, 'stream');
  assert.equal(hit.filename, 'online-seller-playbook-v1.pdf');
});
