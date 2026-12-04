# Playbook checkout worker

Secure checkout + delivery backend for playbook sales, running as a
**Cloudflare Worker** with D1 (orders) + R2 (private product files).
Deploys **separately** from the static storefront. The Worker bundle has
zero dependencies; `wrangler` is a dev-only tool.

```bash
npm install                  # wrangler (dev only)
cp .dev.vars.example .dev.vars   # SIGNING_SECRET + ADMIN_TOKEN (openssl rand -hex 32)
npm test                     # hermetic suite, no wrangler needed (14 tests)
npm run check:prices         # MDX display prices == Worker charge prices
npm run dev                  # local Worker on http://localhost:8787
```

First-time Cloudflare setup (one account, one Worker):

```bash
npx wrangler login
npx wrangler d1 create playbook-checkout        # paste database_id into wrangler.toml
npx wrangler d1 execute playbook-checkout --file=schema.sql
npx wrangler r2 bucket create playbook-files
npx wrangler secret put SIGNING_SECRET         # repeat for each secret below
npm run deploy
```

Secrets (production, via `wrangler secret put`; local, via `.dev.vars`):
`SIGNING_SECRET`, `ADMIN_TOKEN`, `PAYMONGO_SECRET_KEY`,
`PAYMONGO_WEBHOOK_SECRET`, plus `XENDIT_*` or `BREVO_API_KEY`/`RESEND_API_KEY`
only if you use those. Non-secret config lives in `wrangler.toml [vars]`.

Full documentation (vars, sandbox walk-through, go-live checklist,
reconciliation, R2 uploads): [docs/checkout-backend.md](../docs/checkout-backend.md).

Paid product files go in the private `playbook-files` R2 bucket — never in
the site's `public/`. Order records live in D1 (back up with
`wrangler d1 export` in production).
