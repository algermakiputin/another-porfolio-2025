# Playbook checkout + delivery backend

Secure checkout for playbook sales: hosted payments (PayMongo Payment Links
/ Xendit — GCash, Maya, cards), webhook-verified fulfillment, signed
expiring download links, and email recovery. No accounts, no card data
stored, no secrets in the browser.

The storefront is a fully static export (`output: "export"` on GitHub
Pages), so **all trusted commerce logic lives in `server/`**, which deploys
as a **Cloudflare Worker** (D1 for order records, R2 for private product
files). The static site only holds the public Worker URL plus `fetch`
calls.

## Architecture

PayMongo is the default provider. The Worker mints one single-use
**Payment Link** per order via `POST /v1/payment_links`:

```
buyer → product page ──POST /v1/checkout/sessions──▶ Worker ──▶ PayMongo payment link
  (email only,                                                     (GCash/Maya/cards,
   never a price)                                                   no redirect back)
PayMongo link.payment.paid webhook ──▶ Worker verifies signature ──▶ order paid (D1)
buyer ◀── confirmation email ──▶ signed download links (72 h, capped uses, R2 streams)
buyer ◀── recovery page (email) ──▶ fresh links anytime
```

Redirect providers (Xendit, sandbox `fake`) additionally send the buyer
back to the success page, which polls `GET /v1/orders/:id` for paid
status. Payment Links never redirect back, so PayMongo fulfillment is
**email-only**; the success page is unreachable in that flow and the
checkout form says so before the buyer pays (`returnsToSite: false` in the
session response).

Key contracts:

- **Server-side price verification.** The browser sends `{ productId, email }`
  only. The chargeable amount comes from `server/src/catalog.js`. Any
  client-supplied price is ignored (covered by test). Run
  `npm run check:prices` from `server/` to prove the MDX display prices
  match the charge prices.
- **Success/cancel pages never grant access on redirect alone.**
  `OrderStatus` renders downloads only when `GET /v1/orders/:id?token=…`
  answers `status == "paid"`. `purchase` analytics fires only on that
  verified transition (deduped per transaction id). (With PayMongo Payment
  Links there is no redirect at all — delivery is email-only.)
- **Webhooks:** PayMongo HMAC signature over the raw body
  (`link.payment.paid`), Xendit `x-callback-token` (timing-safe); every
  event id is recorded in D1 and replays return `{ duplicate: true }`.
  PayMongo and Xendit callbacks are amount-guarded.
- **Idempotency:** `Idempotency-Key` header on session creation replays the
  original response (D1-backed); sandbox pay replays don't duplicate orders.
- **Private storage:** paid PDFs live in the private R2 bucket bound as
  `FILES` — **never in `public/`**. Downloads stream through the Worker
  after order/signature checks.
- **Abuse prevention:** per-IP/email rate limits (best-effort per-isolate;
  add Cloudflare rate-limiting rules for strict global caps), expiring
  HMAC-signed download links, per-file download caps, enumeration-safe
  recovery.

## Environment variables

Non-secret config lives in `server/wrangler.toml [vars]`; secrets are set
with `wrangler secret put <NAME>` in production and in `server/.dev.vars`
for `wrangler dev` (see `server/.dev.vars.example`). The browser learns
exactly one value: the Worker base URL in
`src/lib/checkout/config.ts` (`CHECKOUT_API_BASE`). Signed download links
are derived from each request's origin, so no public-base config exists.

| Variable | Where | Purpose |
|---|---|---|
| `SITE_BASE_URL` | var | Storefront URL for provider redirects (default algermakiputin.com) |
| `CHECKOUT_PROVIDER` | var (`paymongo`) | `paymongo` \| `xendit` \| `fake` (sandbox only) |
| `CHECKOUT_TEST_MODE` | var (`true`) | `true` = test keys, `[TEST]` subjects, localhost CORS |
| `PAYMONGO_SECRET_KEY` | secret | `sk_test_*` in test mode, live key in prod |
| `PAYMONGO_WEBHOOK_SECRET` | secret | Webhook signing secret (Developers → Webhooks) |
| `XENDIT_SECRET_KEY` | secret | Test/live secret key |
| `XENDIT_CALLBACK_TOKEN` | secret | Callback verification token |
| `SIGNING_SECRET` | secret | HMAC secret for download links (`openssl rand -hex 32`) |
| `ADMIN_TOKEN` | secret | Bearer token for `/v1/admin/*` |
| `EMAIL_DRIVER` | var (`console`) | `console` (log only) \| `brevo` \| `resend` |
| `EMAIL_FROM` | var | Sender address, e.g. `orders@algermakiputin.com` |
| `BREVO_API_KEY` / `RESEND_API_KEY` | secret | Transactional email key |
| `DOWNLOAD_LINK_TTL_HOURS` | var (72) | Signed-link lifetime |
| `DOWNLOAD_MAX_USES` | var (10) | Successful downloads per file per order |
| `RATE_LIMIT_SESSION_PER_HOUR` | var (10) | Session creates per IP/hour (per-isolate) |
| `RATE_LIMIT_RECOVER_PER_HOUR` | var (5) | Recovery requests per IP+email/hour (per-isolate) |

Generate secrets with `openssl rand -hex 32`. Never commit `server/.dev.vars`.

## Sandbox test steps (no provider account needed)

The `fake` provider serves a local imitation hosted page so the whole flow
is testable offline. It refuses to boot unless `CHECKOUT_TEST_MODE=true`,
stamps every order/email `[TEST]`, and must never be used in production.

```bash
cd server
npm install                    # wrangler (dev only; tests don't need it)
cp .dev.vars.example .dev.vars # then set SIGNING_SECRET + ADMIN_TOKEN
npm test                       # 14 hermetic tests: full flow, links API, webhooks, idempotency
npm run check:prices           # MDX display prices == Worker charge prices
npm run dev                    # local Worker on http://localhost:8787
```

Manual browser walk-through (Worker running, `CHECKOUT_API_BASE` pointed
at it in a dev build, or drive the API with curl):

1. `POST /v1/checkout/sessions` `{ productId: "playbook-online-seller", email: "you@test.com" }`
   → note `orderId`, `token`, `checkoutUrl` (a `/v1/sandbox/pay/…` URL).
   The sandbox provider imitates a redirect flow; real PayMongo Payment
   Links do NOT redirect back (email-only delivery).
2. Open `checkoutUrl`, click **Simulate successful payment** → redirected to
   `/playbooks/checkout/success/?order=…&token=…` which verifies with the
   backend and shows downloads. (Local `wrangler dev` has an empty R2, so
   seed it first — see step 3 of the go-live checklist against the local
   bucket — or expect a "not available yet" 404 for the file itself.)
3. Replay step 2 (re-POST pay): still one paid order (idempotent).
4. Tamper a download `sig` or wait past `exp`: `403`. Drop the token from
   the order URL: `404`. Visit success with no params: "No order to
   confirm" + recovery form — never downloads.
5. Cancel path: create another session, click **Cancel** → cancel page
   confirms unpaid via the backend; order has no downloads.
6. `POST /v1/recover` `{ email }` → generic message either way (run with a
   stranger address to confirm identical responses).
7. `GET /v1/admin/reconcile` with `Authorization: Bearer $ADMIN_TOKEN` →
   order counts, pending cross-checks, download stats, email failures.

## Going live checklist

1. One-time Cloudflare setup (from `server/`, after `npx wrangler login`):
   ```bash
   npx wrangler d1 create playbook-checkout        # paste database_id into wrangler.toml
   npx wrangler d1 execute playbook-checkout --file=schema.sql
   npx wrangler r2 bucket create playbook-files
   ```
2. Pick a provider; create **live** API + webhook credentials. Set every
   secret: `npx wrangler secret put SIGNING_SECRET` (repeat for
   `ADMIN_TOKEN`, `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, and the
   email key). Set `CHECKOUT_TEST_MODE = "false"` and `EMAIL_DRIVER` in
   `wrangler.toml [vars]`, then `npm run deploy`.
3. Upload the real PDFs to the private R2 bucket (keys from
   `server/src/catalog.js`); verify none exist under the site's `public/`:
   ```bash
   npx wrangler r2 object put playbook-files/online-seller/online-seller-playbook-v1.pdf \
     --file=./online-seller-playbook-v1.pdf   # repeat per catalog key
   ```
4. Attach a custom domain (e.g. `pay.algermakiputin.com`) to the Worker and
   register the webhook URL in the provider dashboard:
   - PayMongo (subscribe to `link.payment.paid`) →
     `POST https://pay.algermakiputin.com/v1/webhooks/paymongo`
   - Xendit invoice callbacks →
     `POST https://pay.algermakiputin.com/v1/webhooks/xendit`
5. Run one **live-mode test purchase** with a real e-wallet sandbox first
   (provider test keys + `CHECKOUT_TEST_MODE=true`), then flip to live keys
   and re-verify the webhook lands (check `/v1/admin/reconcile`).
6. Set `CHECKOUT_API_BASE` in `src/lib/checkout/config.ts` to the Worker
   URL, rebuild the static site, and confirm the pricing section shows the
   email checkout form on published playbooks.
7. Back up D1 in prod (`npx wrangler d1 export playbook-checkout`).

## Reconciliation

- `GET /v1/admin/reconcile?verify=true` (Bearer) lists every order with
  masked emails, per-status counts, pending-order cross-checks against the
  provider API, download totals, and confirmation-email failures.
  `verify=false` skips provider calls.
- `node scripts/reconcile.js` prints the same report for humans
  (`ADMIN_TOKEN=… RECONCILE_URL=… node scripts/reconcile.js`).
- A `paid`-at-provider / `pending`-local mismatch means a lost webhook:
  investigate the provider dashboard before fulfilling manually (never mark
  paid from the client).
- `POST /v1/admin/resend` `{ orderId }` (Bearer) re-sends the confirmation
  email for a paid order (repairs email failures flagged in the report).

## Failed-payment handling

Xendit `EXPIRED` callbacks move the order to `expired`; the success page
shows a retry path and the cancel page confirms no charge. PayMongo
Payment Links send no failure event mappable to an order, so unpaid link
orders simply stay `pending` (visible in reconciliation) and never receive
downloads. Recovery only serves paid orders.

## Files

- Worker: `server/src/{worker,router,catalog,config,signing,providers,storage,email,store}.js`,
  `server/{wrangler.toml,schema.sql,.dev.vars.example}`,
  `server/test/checkout.test.js`, `server/scripts/{check-prices,reconcile}.js`.
- Storefront: `src/lib/checkout/{config,client}.ts`,
  `src/components/playbooks/{CheckoutForm,OrderStatus,CancelStatus,RecoveryForm}.tsx`,
  `src/app/playbooks/checkout/{success,cancel,recover}/page.tsx`,
  pricing wiring in `src/views/playbooks/PlaybookPage.tsx`.

## Honest limitations (do not claim otherwise)

- Without provider credentials configured, **no real payment works** — the
  sandbox provider only imitates a hosted page for local testing.
- Rate limits are per-isolate. Strict global caps need Cloudflare
  rate-limiting rules in front of the Worker.
- Email `console` driver logs instead of sending until Brevo/Resend is set.
- The committed tests fake D1/R2 in memory (same binding surface, zero
  dependencies); they don't prove the Cloudflare account wiring — the first
  `wrangler deploy` + sandbox purchase does that.
