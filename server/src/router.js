import { getProduct, getPrice } from './catalog.js';
import {
  randomToken,
  signDownload,
  verifyDownload,
  verifyPaymongoSignature,
  verifyXenditCallback,
  timingSafeEqualHex,
} from './signing.js';
import { confirmationMail, recoveryMail } from './email.js';

/**
 * Checkout + delivery router for the Cloudflare Worker (fetch-handler style:
 * every handler takes a Request and returns a Response).
 *
 * Flow: static site -> POST /v1/checkout/sessions -> buyer redirected to
 * provider hosted page (or given a PayMongo payment link) -> provider
 * webhook -> order marked paid -> signed download links -> confirmation
 * email. The static success page NEVER grants access on redirect alone; it
 * must call GET /v1/orders/:id with the order token and only renders links
 * when status == "paid".
 *
 * No card data ever touches this Worker (hosted checkout only) and nothing
 * card-related is stored. All secrets stay in env bindings. The public base
 * URL is derived from each incoming request's origin, so signed download
 * links always point at the Worker that minted them.
 */

const MAX_BODY_BYTES = 1024 * 1024;

function jsonResponse(status, value, extraHeaders = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders },
  });
}

function htmlResponse(status, html) {
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{2,}$/.test(email.trim());
}

function clientIp(request) {
  const cf = request.headers.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const forwarded = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return forwarded || 'unknown';
}

/**
 * Fixed-window rate limiter. Module-scoped so it is shared across requests
 * served by the same isolate — but Workers run many isolates, so this is
 * best-effort abuse dampening, not a hard global cap. For strict global
 * limits, add Cloudflare rate-limiting rules in front of the Worker.
 */
const rateBuckets = new Map();
function allowRate(key, maxPerHour) {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return { allowed: bucket.count <= maxPerHour, remaining: Math.max(0, maxPerHour - bucket.count) };
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function createApp({ config, store, provider, storage, mailer }) {
  const siteBase = config.siteBaseUrl.replace(/\/$/, '');

  function corsHeaders(request) {
    const origin = request.headers.get('origin') || '';
    let allowed = '';
    try {
      const siteOrigin = new URL(siteBase).origin;
      if (origin === siteOrigin) allowed = origin;
    } catch {
      // Ignore malformed SITE_BASE_URL; same-origin-less clients still work.
    }
    if (!allowed && config.testMode && /^https?:\/\/localhost(:\d+)?$/.test(origin)) allowed = origin;
    if (!allowed && config.testMode && /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) allowed = origin;
    return allowed
      ? { 'Access-Control-Allow-Origin': allowed, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type,Idempotency-Key' }
      : {};
  }

  function orderUrls(order) {
    const q = `order=${encodeURIComponent(order.id)}&token=${encodeURIComponent(order.token)}`;
    return {
      successUrl: `${siteBase}/playbooks/checkout/success/?${q}`,
      cancelUrl: `${siteBase}/playbooks/checkout/cancel/?${q}`,
    };
  }

  /** Mint expiring signed download links for a paid order. */
  async function mintDownloads(order, product, publicBase) {
    const ttlSeconds = config.downloadTtlHours * 3600;
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    return Promise.all(
      product.files.map(async (file, index) => {
        const id = String(index);
        const sig = await signDownload({ secret: config.signingSecret, orderId: order.id, fileKey: id, expiresAt: String(exp) });
        const url =
          `${publicBase}/v1/download/${encodeURIComponent(order.id)}/${id}` +
          `?token=${encodeURIComponent(order.token)}&exp=${exp}&sig=${sig}`;
        return { label: file.label, format: file.format, url, expiresAt: new Date(exp * 1000).toISOString() };
      })
    );
  }

  async function publicOrder(order, product, publicBase) {
    const base = {
      orderId: order.id,
      productId: order.productId,
      status: order.status,
      amount: order.amount,
      currency: order.currency,
      email: maskEmail(order.email),
      testMode: order.testMode,
      createdAt: order.createdAt,
    };
    if (order.status === 'paid' && product) {
      return { ...base, productTitle: product.title, downloads: await mintDownloads(order, product, publicBase) };
    }
    return base;
  }

  function maskEmail(email) {
    const [user, domain] = String(email).split('@');
    if (!domain) return '***';
    return `${String(user).slice(0, 2)}***@${domain}`;
  }

  async function sendConfirmation(order, product, publicBase) {
    const downloads = await mintDownloads(order, product, publicBase);
    const mail = confirmationMail({ siteBaseUrl: siteBase, product, order, downloads, testMode: order.testMode });
    return mailer.send({ to: order.email, ...mail });
  }

  /** Mark an order paid exactly once; sends the confirmation email. */
  async function markPaid(order, { providerRef, eventId, raw, publicBase }) {
    if (order.status === 'paid') return { already: true };
    const product = getProduct(order.productId);
    await store.updateOrder(order.id, {
      status: 'paid',
      paidAt: new Date().toISOString(),
      providerRef: providerRef || order.providerRef,
      lastEventId: eventId,
    });
    const updated = await store.getOrder(order.id);
    let emailResult = { delivered: false, driver: mailer.driver };
    if (product) {
      try {
        emailResult = await sendConfirmation(updated, product, publicBase);
      } catch (err) {
        // Payment stays confirmed; email failure is recorded for resend.
        console.error(`[email] confirmation failed for ${order.id}: ${err.message}`);
        await store.updateOrder(order.id, { emailError: String(err.message).slice(0, 300) });
      }
    }
    await store.recordEvent(eventId, { orderId: order.id, outcome: 'paid', provider: order.provider, raw: raw ? '[stored]' : null });
    return { already: false, email: emailResult };
  }

  async function markFailed(order, { status, eventId }) {
    if (order.status === 'paid') return;
    await store.updateOrder(order.id, { status, lastEventId: eventId });
    await store.recordEvent(eventId, { orderId: order.id, outcome: status, provider: order.provider });
  }

  // ── Route handlers ────────────────────────────────────────
  async function handleCreateSession(request) {
    const ip = clientIp(request);
    const publicBase = new URL(request.url).origin;
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: 'Body too large.' });
    }
    let body;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON body.' });
    }
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

    const product = getProduct(productId);
    if (!product) return jsonResponse(404, { error: 'Unknown product.' });
    if (!isValidEmail(email)) return jsonResponse(400, { error: 'A valid email is required.' });
    // NOTE: any client-supplied price/amount is ignored by design — the
    // chargeable amount always comes from the server catalog.

    const rl = allowRate(`session:${ip}`, config.rateLimitSessionPerHour);
    if (!rl.allowed) return jsonResponse(429, { error: 'Too many checkout attempts. Try again later.' });

    // Idempotent retries: same key returns the original response.
    const idemKey = (request.headers.get('idempotency-key') || '').trim();
    if (idemKey) {
      const prior = await store.getIdempotent(`session:${idemKey}`);
      if (prior) return jsonResponse(200, { ...prior.response, idempotentReplay: true });
    }

    const now = new Date();
    const order = {
      id: `ord_${now.toISOString().slice(0, 10).replace(/-/g, '')}_${randomToken(8)}`,
      token: randomToken(32),
      productId: product.id,
      email,
      amount: getPrice(product, now),
      currency: product.currency,
      status: 'pending',
      provider: provider.name,
      providerRef: null,
      testMode: config.testMode,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    const { successUrl, cancelUrl } = orderUrls(order);
    let created;
    try {
      created = await provider.createSession({ config, order, product, successUrl, cancelUrl, publicBase });
    } catch (err) {
      console.error(`[provider] create failed: ${err.message}`);
      return jsonResponse(err.status || 502, { error: 'Payment provider is unavailable. Try again shortly.' });
    }
    order.providerRef = created.providerRef;
    await store.createOrder(order);
    const response = {
      orderId: order.id,
      token: order.token,
      checkoutUrl: created.checkoutUrl,
      amount: order.amount,
      currency: order.currency,
      testMode: order.testMode,
      provider: provider.name,
      // False for PayMongo Payment Links: the buyer pays on PayMongo and is
      // NOT redirected back, so the storefront must explain email delivery
      // instead of expecting a success-page visit.
      returnsToSite: provider.returnsToSite !== false,
    };
    if (idemKey) await store.putIdempotent(`session:${idemKey}`, { response });
    return jsonResponse(200, response);
  }

  async function handleGetOrder(request, url, orderId) {
    const order = await store.getOrder(orderId);
    const token = url.searchParams.get('token') || '';
    // Uniform 404 so order ids can't be probed without the token.
    if (!order || !timingSafeEqualHex(token, order.token)) {
      return jsonResponse(404, { error: 'Order not found.' });
    }
    const publicBase = new URL(request.url).origin;
    return jsonResponse(200, await publicOrder(order, getProduct(order.productId), publicBase));
  }

  async function handleDownload(request, url, orderId, fileIndex) {
    const order = await store.getOrder(orderId);
    const token = url.searchParams.get('token') || '';
    const exp = url.searchParams.get('exp') || '';
    const sig = url.searchParams.get('sig') || '';
    if (!order || !timingSafeEqualHex(token, order.token)) {
      await store.logDownload({ orderId, fileIndex, ok: false, reason: 'bad-token', ip: clientIp(request) });
      return jsonResponse(404, { error: 'Not found.' });
    }
    if (order.status !== 'paid') {
      await store.logDownload({ orderId, fileIndex, ok: false, reason: `unpaid:${order.status}`, ip: clientIp(request) });
      return jsonResponse(403, { error: 'This order is not paid.' });
    }
    if (!(await verifyDownload({ secret: config.signingSecret, orderId, fileKey: fileIndex, expiresAt: exp, sig }))) {
      await store.logDownload({ orderId, fileIndex, ok: false, reason: 'bad-or-expired-signature', ip: clientIp(request) });
      return jsonResponse(403, { error: 'This download link is invalid or expired. Re-request it from your email.' });
    }
    const product = getProduct(order.productId);
    const index = Number(fileIndex);
    const file = product && Number.isInteger(index) ? product.files[index] : null;
    if (!file) {
      await store.logDownload({ orderId, fileIndex, ok: false, reason: 'unknown-file', ip: clientIp(request) });
      return jsonResponse(404, { error: 'Not found.' });
    }
    // Abuse prevention: cap successful downloads per file per order.
    const uses = (await store.readDownloadLog(5000)).filter((e) => e.orderId === orderId && e.fileIndex === fileIndex && e.ok).length;
    if (uses >= config.downloadMaxUses) {
      await store.logDownload({ orderId, fileIndex, ok: false, reason: 'quota-exceeded', ip: clientIp(request) });
      return jsonResponse(429, { error: 'Download limit reached for this file. Reply to your confirmation email for help.' });
    }
    let resolved;
    try {
      resolved = await storage.resolve(file.key);
    } catch (err) {
      console.error(`[storage] resolve failed: ${err.message}`);
      return jsonResponse(502, { error: 'File storage is unavailable. Try again shortly.' });
    }
    if (!resolved) {
      await store.logDownload({ orderId, fileIndex, ok: false, reason: 'missing-in-storage', ip: clientIp(request) });
      return jsonResponse(404, { error: 'File is not available yet. Contact support with your order id.' });
    }
    await store.logDownload({ orderId, fileIndex, file: file.key, ok: true, ip: clientIp(request) });
    return new Response(resolved.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(resolved.size),
        'Content-Disposition': `attachment; filename="${encodeURIComponent(resolved.filename)}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  }

  async function handleRecover(request) {
    const ip = clientIp(request);
    const publicBase = new URL(request.url).origin;
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return jsonResponse(413, { error: 'Body too large.' });
    }
    let body;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON body.' });
    }
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(email)) return jsonResponse(400, { error: 'A valid email is required.' });
    const rl = allowRate(`recover:${ip}:${email}`, config.rateLimitRecoverPerHour);
    if (!rl.allowed) return jsonResponse(429, { error: 'Too many recovery attempts. Try again later.' });
    // Always respond identically so addresses can't be enumerated.
    const paid = await store.findPaidByEmail(email);
    if (paid.length > 0) {
      const downloadsByOrder = {};
      for (const order of paid) {
        const product = getProduct(order.productId);
        if (product) {
          downloadsByOrder[order.id] = await mintDownloads(order, product, publicBase);
          order.productTitle = product.title;
        }
      }
      try {
        const mail = recoveryMail({ siteBaseUrl: siteBase, orders: paid, downloadsByOrder, testMode: config.testMode });
        await mailer.send({ to: email, ...mail });
      } catch (err) {
        console.error(`[email] recovery failed for ${email}: ${err.message}`);
      }
    }
    return jsonResponse(200, { ok: true, message: 'If that email has any paid orders, fresh download links are on the way.' });
  }

  // ── Webhooks (verify -> dedupe -> apply) ──────────────────
  async function handlePaymongoWebhook(request) {
    const publicBase = new URL(request.url).origin;
    const raw = await request.text();
    const ok = await verifyPaymongoSignature({
      rawBody: raw,
      header: request.headers.get('paymongo-signature') || '',
      liveSecret: config.paymongoWebhookSecret,
      testSecret: config.paymongoWebhookSecret,
      testMode: config.testMode,
    });
    if (!ok) return jsonResponse(401, { error: 'Invalid signature.' });
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON.' });
    }
    const eventId = event?.data?.id;
    if (!eventId) return jsonResponse(400, { error: 'Missing event id.' });
    if (await store.hasEvent(eventId)) return jsonResponse(200, { ok: true, duplicate: true });

    const attrs = event?.data?.attributes || {};
    const type = String(attrs.type || '');
    const inner = attrs.data?.attributes || {};
    // Primary lookup: the paid link's id is stored as the order's
    // providerRef. Fallback: the order_id we stamped in link metadata.
    const providerRef = attrs.data?.id || null;
    const orderId = inner?.metadata?.order_id || null;
    const order = (providerRef && (await store.findByProviderRef('paymongo', providerRef))) || (orderId && (await store.getOrder(orderId)));
    if (!order) {
      await store.recordEvent(eventId, { orderId: null, outcome: 'unknown-order', provider: 'paymongo' });
      return jsonResponse(200, { ok: true });
    }
    const paid =
      type === 'link.payment.paid' ||
      (Array.isArray(inner?.payments) && inner.payments.some((p) => p?.status === 'paid' || p?.attributes?.status === 'paid'));
    if (paid) {
      // Amount guard: each link is minted for one exact order total.
      if (typeof inner?.amount === 'number' && inner.amount !== order.amount) {
        await store.recordEvent(eventId, { orderId: order.id, outcome: 'amount-mismatch', provider: 'paymongo' });
        console.error(`[webhook] amount mismatch for ${order.id}: expected ${order.amount}, got ${inner.amount}`);
        return jsonResponse(200, { ok: true });
      }
      await markPaid(order, { providerRef: providerRef || order.providerRef, eventId, publicBase });
    } else {
      await store.recordEvent(eventId, { orderId: order.id, outcome: `ignored:${type}`, provider: 'paymongo' });
    }
    return jsonResponse(200, { ok: true });
  }

  async function handleXenditWebhook(request) {
    const publicBase = new URL(request.url).origin;
    const raw = await request.text();
    if (!verifyXenditCallback({ headerToken: request.headers.get('x-callback-token'), callbackToken: config.xenditCallbackToken })) {
      return jsonResponse(401, { error: 'Invalid callback token.' });
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON.' });
    }
    const eventId = `${body?.id || 'unknown'}:${body?.status || 'unknown'}:${body?.paid_at || body?.updated || ''}`;
    if (await store.hasEvent(eventId)) return jsonResponse(200, { ok: true, duplicate: true });
    const order =
      (body?.external_id && (await store.getOrder(body.external_id))) ||
      (body?.id && (await store.findByProviderRef('xendit', body.id)));
    if (!order) {
      await store.recordEvent(eventId, { orderId: null, outcome: 'unknown-order', provider: 'xendit' });
      return jsonResponse(200, { ok: true });
    }
    const status = String(body?.status || '').toUpperCase();
    if (status === 'PAID' || status === 'SETTLED') {
      // Amount guard: ignore callbacks whose paid amount doesn't match.
      const paidAmount = Math.round(Number(body?.paid_amount ?? body?.amount ?? 0) * 100);
      if (paidAmount !== order.amount) {
        await store.recordEvent(eventId, { orderId: order.id, outcome: 'amount-mismatch', provider: 'xendit' });
        console.error(`[webhook] amount mismatch for ${order.id}: expected ${order.amount}, got ${paidAmount}`);
        return jsonResponse(200, { ok: true });
      }
      await markPaid(order, { providerRef: body.id, eventId, publicBase });
    } else if (status === 'EXPIRED') {
      await markFailed(order, { status: 'expired', eventId });
    } else {
      await store.recordEvent(eventId, { orderId: order.id, outcome: `ignored:${status}`, provider: 'xendit' });
    }
    return jsonResponse(200, { ok: true });
  }

  // ── Sandbox hosted page (fake provider, test mode only) ───
  async function handleSandboxPay(request, url, orderId) {
    if (provider.name !== 'fake' || !config.testMode) {
      return jsonResponse(404, { error: 'Not found.' });
    }
    const order = await store.getOrder(orderId);
    const token = url.searchParams.get('token') || '';
    if (!order || !timingSafeEqualHex(token, order.token)) {
      return htmlResponse(404, '<h1>Order not found</h1>');
    }
    if (request.method === 'GET') {
      const product = getProduct(order.productId);
      const amount = `₱${(order.amount / 100).toLocaleString('en-PH')}`;
      return htmlResponse(200, [
        '<!doctype html><html lang="en"><head><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1">',
        '<title>Sandbox checkout</title></head>',
        '<body style="font-family:system-ui;max-width:560px;margin:48px auto;padding:0 16px">',
        '<p style="background:#fff3cd;border:1px solid #e0a800;padding:12px;border-radius:8px"><strong>SANDBOX — no real payment.</strong> This page only exists with CHECKOUT_PROVIDER=fake and CHECKOUT_TEST_MODE=true.</p>',
        `<h1>Test checkout — ${escapeHtml(product?.title || order.productId)}</h1>`,
        `<p>Order ${escapeHtml(order.id)} · ${escapeHtml(amount)} ${escapeHtml(order.currency)} · ${escapeHtml(order.email)}</p>`,
        `<form method="post" action="/v1/sandbox/pay/${escapeHtml(order.id)}?token=${escapeHtml(token)}">`,
        '<button name="action" value="pay" type="submit" style="padding:12px 24px;font-size:16px">Simulate successful payment</button> ',
        '<button name="action" value="cancel" type="submit" style="padding:12px 24px;font-size:16px">Cancel</button>',
        '</form></body></html>',
      ].join(''));
    }
    // POST: read form, apply outcome, redirect like a real provider would.
    const raw = await request.text();
    const params = new URLSearchParams(raw);
    const { successUrl, cancelUrl } = orderUrls(order);
    if (params.get('action') === 'pay') {
      const eventId = `fake_${order.id}_paid`;
      if (!(await store.hasEvent(eventId))) {
        await markPaid(order, { providerRef: order.providerRef, eventId, publicBase: new URL(request.url).origin });
      }
      return Response.redirect(successUrl, 302);
    }
    return Response.redirect(cancelUrl, 302);
  }

  // ── Admin (Bearer token) ──────────────────────────────────
  function isAdmin(request) {
    const header = request.headers.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    return token !== '' && timingSafeEqualHex(token, config.adminToken);
  }

  async function handleReconcile(request, url) {
    if (!isAdmin(request)) return jsonResponse(401, { error: 'Unauthorized.' });
    const verify = url.searchParams.get('verify') !== 'false';
    const orders = await store.listOrders();
    const counts = {};
    for (const o of orders) counts[o.status] = (counts[o.status] || 0) + 1;
    const downloads = await store.readDownloadLog(5000);
    const report = {
      generatedAt: new Date().toISOString(),
      provider: provider.name,
      testMode: config.testMode,
      counts,
      total: orders.length,
      orders: orders.map((o) => ({
        id: o.id, productId: o.productId, email: maskEmail(o.email), amount: o.amount,
        currency: o.currency, status: o.status, providerRef: o.providerRef,
        createdAt: o.createdAt, paidAt: o.paidAt || null, lastEventId: o.lastEventId || null,
        emailError: o.emailError || null,
      })),
      downloads: { total: downloads.length, ok: downloads.filter((d) => d.ok).length },
      verified: [],
      mismatches: [],
      verifyErrors: [],
    };
    if (verify) {
      for (const o of orders.filter((x) => x.status === 'pending')) {
        try {
          const remote = await provider.retrieve({ config, providerRef: o.providerRef });
          report.verified.push({ id: o.id, local: o.status, remote: remote.status });
          if (remote.status === 'paid') report.mismatches.push({ id: o.id, note: 'Provider shows paid but no webhook arrived — investigate before fulfilling manually.' });
        } catch (err) {
          report.verifyErrors.push({ id: o.id, error: err.message });
        }
      }
    }
    return jsonResponse(200, report);
  }

  async function handleAdminResend(request) {
    if (!isAdmin(request)) return jsonResponse(401, { error: 'Unauthorized.' });
    const publicBase = new URL(request.url).origin;
    const raw = await request.text();
    let body;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON body.' });
    }
    const order = body?.orderId ? await store.getOrder(body.orderId) : null;
    if (!order) return jsonResponse(404, { error: 'Order not found.' });
    if (order.status !== 'paid') return jsonResponse(409, { error: `Order is ${order.status}, not paid.` });
    const product = getProduct(order.productId);
    if (!product) return jsonResponse(500, { error: 'Product missing from catalog.' });
    try {
      const result = await sendConfirmation(order, product, publicBase);
      await store.updateOrder(order.id, { emailError: null });
      return jsonResponse(200, { ok: true, email: result });
    } catch (err) {
      return jsonResponse(502, { error: `Email send failed: ${err.message}` });
    }
  }

  async function handle(request) {
    const headers = corsHeaders(request);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    // Attach CORS headers to browser-facing JSON responses.
    const withCors = (res) => {
      if (Object.keys(headers).length === 0) return res;
      const merged = new Headers(res.headers);
      for (const [k, v] of Object.entries(headers)) merged.set(k, v);
      return new Response(res.body, { status: res.status, headers: merged });
    };
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/$/, '') || '/';

    try {
      if (request.method === 'GET' && pathname === '/v1/health') {
        return withCors(jsonResponse(200, { ok: true, provider: provider.name, testMode: config.testMode, time: new Date().toISOString() }));
      }
      if (request.method === 'POST' && pathname === '/v1/checkout/sessions') {
        return withCors(await handleCreateSession(request));
      }
      let m = pathname.match(/^\/v1\/orders\/([^/]+)$/);
      if (request.method === 'GET' && m) {
        return withCors(await handleGetOrder(request, url, decodeURIComponent(m[1])));
      }
      m = pathname.match(/^\/v1\/download\/([^/]+)\/([^/]+)$/);
      if (request.method === 'GET' && m) {
        return handleDownload(request, url, decodeURIComponent(m[1]), decodeURIComponent(m[2]));
      }
      if (request.method === 'POST' && pathname === '/v1/recover') {
        return withCors(await handleRecover(request));
      }
      if (request.method === 'POST' && pathname === '/v1/webhooks/paymongo') return handlePaymongoWebhook(request);
      if (request.method === 'POST' && pathname === '/v1/webhooks/xendit') return handleXenditWebhook(request);
      m = pathname.match(/^\/v1\/sandbox\/pay\/([^/]+)$/);
      if ((request.method === 'GET' || request.method === 'POST') && m) {
        return handleSandboxPay(request, url, decodeURIComponent(m[1]));
      }
      if (request.method === 'GET' && pathname === '/v1/admin/reconcile') return handleReconcile(request, url);
      if (request.method === 'POST' && pathname === '/v1/admin/resend') return handleAdminResend(request);
      return withCors(jsonResponse(404, { error: 'Not found.' }));
    } catch (err) {
      console.error(`[server] ${request.method} ${pathname}: ${err.stack || err.message}`);
      return withCors(jsonResponse(err.status || 500, { error: 'Internal error.' }));
    }
  }

  return { handle };
}

export { createApp };
