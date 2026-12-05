/**
 * Hosted-checkout provider abstraction. Buyers always pay on the provider's
 * hosted page (GCash / Maya / cards handled there) — card data never
 * touches our servers and nothing card-related is stored.
 *
 * Providers:
 * - paymongo: PayMongo Payment Links API (/v1/payment_links; live or test
 *             key selects mode). One single-use link per order. Links have
 *             NO success/cancel redirect back to the site, so fulfillment is
 *             email-only: link.payment.paid -> confirmation email with
 *             download links (plus the self-serve recovery page).
 * - xendit:   Xendit Invoices (redirects back to success/cancel pages)
 * - fake:     SANDBOX ONLY. Local hosted page imitation used for offline
 *             development and CI. Refused unless CHECKOUT_TEST_MODE=true,
 *             and every response/order is stamped testMode:true.
 *
 * `returnsToSite` tells the storefront whether the buyer comes back to the
 * success page after paying (redirect providers) or not (payment links).
 */

import { getPrice } from './catalog.js';

class ProviderError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
  }
}

async function readJsonSafe(res) {
  const text = await res.text().catch(() => '');
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return { _raw: text.slice(0, 500) };
  }
}

function basicAuth(secretKey) {
  // btoa (not Node's Buffer) — the Workers runtime has no Buffer.
  // Secret keys are ASCII, so btoa is safe here.
  return `Basic ${btoa(`${secretKey}:`)}`;
}

// ── PayMongo (Payment Links API) ──────────────────────────────
// One single-use link per order. The API body is flat (no data/attributes
// wrapper). Payment Links accept no success/cancel URLs — the buyer pays on
// PayMongo and fulfillment happens via the link.payment.paid webhook.
async function paymongoCreateSession({ config, order, product }) {
  const amount = getPrice(product);
  const res = await fetch('https://api.paymongo.com/v1/payment_links', {
    method: 'POST',
    headers: {
      Authorization: basicAuth(config.paymongoSecretKey),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: product.currency,
      description: `${product.title} — order ${order.id}`,
      remarks: `Order ${order.id} (${order.email})`,
      metadata: { order_id: order.id, product_id: product.id },
      restriction: { completed_sessions: { limit: 1 } },
    }),
  });
  const body = await readJsonSafe(res);
  if (!res.ok || !body?.data?.url || !body?.data?.id) {
    throw new ProviderError(
      `PayMongo payment link failed (${res.status}): ${JSON.stringify(body).slice(0, 300)}`
    );
  }
  return {
    providerRef: body.data.id,
    checkoutUrl: body.data.url,
  };
}

async function paymongoRetrieve({ config, providerRef }) {
  const res = await fetch(
    `https://api.paymongo.com/v1/payment_links/${encodeURIComponent(providerRef)}/payments?status=paid`,
    { headers: { Authorization: basicAuth(config.paymongoSecretKey) } }
  );
  const body = await readJsonSafe(res);
  if (!res.ok) throw new ProviderError(`PayMongo retrieve failed (${res.status})`);
  const payments = Array.isArray(body?.data) ? body.data : [];
  const paid = payments.some((p) => p?.status === 'paid');
  return { status: paid ? 'paid' : 'pending', raw: { payments: payments.length } };
}

// ── Xendit ──────────────────────────────────────────────────
async function xenditCreateSession({ config, order, product, successUrl, cancelUrl }) {
  const amount = getPrice(product) / 100; // Xendit invoices use major units.
  const res = await fetch('https://api.xendit.co/v2/invoices', {
    method: 'POST',
    headers: {
      Authorization: basicAuth(config.xenditSecretKey),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      external_id: order.id,
      amount,
      currency: product.currency,
      description: product.title,
      payer_email: order.email,
      success_redirect_url: successUrl,
      failure_redirect_url: cancelUrl,
      payment_methods: ['GCASH', 'PAYMAYA', 'CREDIT_CARD', 'DEBIT_CARD'],
      metadata: { order_id: order.id, product_id: product.id },
    }),
  });
  const body = await readJsonSafe(res);
  if (!res.ok || !body?.invoice_url) {
    throw new ProviderError(
      `Xendit invoice failed (${res.status}): ${JSON.stringify(body).slice(0, 300)}`
    );
  }
  return { providerRef: body.id, checkoutUrl: body.invoice_url };
}

async function xenditRetrieve({ config, providerRef }) {
  const res = await fetch(`https://api.xendit.co/v2/invoices/${providerRef}`, {
    headers: { Authorization: basicAuth(config.xenditSecretKey) },
  });
  const body = await readJsonSafe(res);
  if (!res.ok) throw new ProviderError(`Xendit retrieve failed (${res.status})`);
  const status = String(body?.status || '').toUpperCase();
  return {
    status: status === 'PAID' || status === 'SETTLED' ? 'paid' : status === 'EXPIRED' ? 'expired' : 'pending',
    raw: body,
  };
}

// ── Fake (sandbox only) ─────────────────────────────────────
function fakeCreateSession({ config, order, publicBase }) {
  if (!config.testMode) {
    throw new ProviderError('Sandbox provider is disabled outside test mode.', 500);
  }
  const base = String(publicBase || 'http://localhost:8787').replace(/\/$/, '');
  return Promise.resolve({
    providerRef: `fake_${order.id}`,
    checkoutUrl: `${base}/v1/sandbox/pay/${order.id}?token=${order.token}`,
  });
}

function fakeRetrieve() {
  return Promise.resolve({ status: 'pending', raw: { sandbox: true } });
}

function getProvider(config) {
  switch (config.provider) {
    case 'paymongo':
      return { name: 'paymongo', returnsToSite: false, createSession: paymongoCreateSession, retrieve: paymongoRetrieve };
    case 'xendit':
      return { name: 'xendit', returnsToSite: true, createSession: xenditCreateSession, retrieve: xenditRetrieve };
    case 'fake':
      return { name: 'fake', returnsToSite: true, createSession: fakeCreateSession, retrieve: fakeRetrieve };
    default:
      throw new ProviderError(`Unknown provider ${config.provider}`, 500);
  }
}

export { getProvider, ProviderError };
