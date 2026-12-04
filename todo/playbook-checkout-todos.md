# Playbook Checkout Todos

Pickup-later checklist for taking playbook payments live. The Worker code,
tests, and full guide are done — what remains is accounts, secrets, and
deploy. Details: `docs/checkout-backend.md` (Going live checklist).

Already done: Worker + D1/R2 backend, PayMongo Payment Links flow, 14/14
tests green, storefront checkout UI, docs.

---

## Secrets to gather

- [ ] Generate `SIGNING_SECRET` (`openssl rand -hex 32`)
- [ ] Generate `ADMIN_TOKEN` (different value, same command)
- [ ] PayMongo `sk_test_*` secret key (dashboard → Developers → API keys)
- [ ] PayMongo webhook secret (`whsk_*`, webhook subscribed to `link.payment.paid`)
- [ ] Email key: `BREVO_API_KEY` or `RESEND_API_KEY` (required — PayMongo delivery is email-only)

## Cloudflare one-time setup (from `server/`, after `wrangler login`)

- [ ] `wrangler d1 create playbook-checkout` → paste `database_id` into `wrangler.toml`
- [ ] `wrangler d1 execute playbook-checkout --file=schema.sql`
- [ ] `wrangler r2 bucket create playbook-files`
- [ ] Upload the 5 real PDFs to R2 under the `online-seller/` catalog keys

## Deploy + verify

- [ ] `wrangler secret put` each secret; set `EMAIL_DRIVER` in `wrangler.toml`
- [ ] `npm run deploy`, attach `pay.algermakiputin.com` to the Worker
- [ ] Register `POST pay.algermakiputin.com/v1/webhooks/paymongo` in PayMongo
- [ ] Test purchase on test keys → confirm webhook lands (`/v1/admin/reconcile`)
- [ ] Flip to live keys + `CHECKOUT_TEST_MODE = "false"`, re-verify webhook
- [ ] Set `CHECKOUT_API_BASE` in `src/lib/checkout/config.ts`, rebuild site
- [ ] Confirm pricing section shows the email checkout form on the live playbook
- [ ] Set a D1 backup routine (`wrangler d1 export`)
