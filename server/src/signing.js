/**
 * HMAC helpers: download-link signatures, webhook signature validation.
 * Web Crypto (async) so this runs unchanged on Workers and Node 19+.
 * All comparisons are timing-safe-ish (length-checked, full-scan XOR).
 * Webhook verification must run over the RAW request body — never over
 * re-serialized JSON.
 */

const encoder = new TextEncoder();

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return bytesToHex(new Uint8Array(sig));
}

function timingSafeEqualHex(a, b) {
  const sa = String(a);
  const sb = String(b);
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i += 1) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function randomToken(bytes = 32) {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

// ── Download links ──────────────────────────────────────────
function signDownload({ secret, orderId, fileKey, expiresAt }) {
  return hmacHex(secret, `${orderId}.${fileKey}.${expiresAt}`);
}

async function verifyDownload({ secret, orderId, fileKey, expiresAt, sig, nowMs = Date.now() }) {
  if (!sig || !expiresAt) return false;
  const exp = Number(expiresAt);
  if (!Number.isFinite(exp) || exp * 1000 <= nowMs) return false;
  const expected = await signDownload({ secret, orderId, fileKey, expiresAt: String(expiresAt) });
  return timingSafeEqualHex(expected, sig);
}

// ── PayMongo webhooks ───────────────────────────────────────
// Header: Paymongo-Signature: t=<ts>,te=<test-sig>,li=<live-sig>
// (short attribute names per PayMongo docs — NOT test=/live=).
// Signature input: "<timestamp>.<raw-body>", key = webhook secret for the
// matching mode. We verify against the live secret in production and the
// test secret in test mode; either way a mismatch fails closed.
async function verifyPaymongoSignature({ rawBody, header, liveSecret, testSecret, testMode }) {
  if (!header) return false;
  const parts = Object.fromEntries(
    String(header)
      .split(',')
      .map((p) => p.split('='))
      .filter((kv) => kv.length === 2)
      .map(([k, v]) => [k.trim(), v.trim()])
  );
  const ts = parts.t;
  const sig = testMode ? parts.te : parts.li;
  const secret = testMode ? testSecret || liveSecret : liveSecret;
  if (!ts || !sig || !secret) return false;
  const expected = await hmacHex(secret, `${ts}.${rawBody}`);
  return timingSafeEqualHex(expected, sig);
}

// ── Xendit invoice callbacks ────────────────────────────────
// Xendit sends x-callback-token which must equal the dashboard callback
// verification token. Compared timing-safely; missing token fails closed.
function verifyXenditCallback({ headerToken, callbackToken }) {
  if (!headerToken || !callbackToken) return false;
  return timingSafeEqualHex(headerToken, callbackToken);
}

export {
  hmacHex,
  timingSafeEqualHex,
  randomToken,
  signDownload,
  verifyDownload,
  verifyPaymongoSignature,
  verifyXenditCallback,
};
