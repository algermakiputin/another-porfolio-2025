# Playbook product files (R2 setup)

Paid files live in the **private** `playbook-files` R2 bucket — never in the
site's `public/`. The Worker streams them only after order + signature
checks. Until the files below exist, confirmation emails carry valid signed
links that answer 404.

## Required files

Keys come from `server/src/catalog.js` (the `files` array per product).
Every key listed there must exist in R2, or buyers of that product get a
"not available yet" download. Current list for `playbook-online-seller`:

| R2 key | Label buyers see |
|---|---|
| `online-seller/online-seller-playbook-v1.pdf` | The Online Seller Playbook (PDF) |
| `online-seller/online-seller-costing-sheet.pdf` | Product costing worksheet |
| `online-seller/online-seller-listing-templates.pdf` | Listing copy templates |
| `online-seller/online-seller-order-tracker.pdf` | Weekly order & inventory tracker |
| `online-seller/online-seller-launch-checklist.pdf` | 30-day launch checklist |

## Upload (from `server/`)

```bash
npx wrangler r2 object put playbook-files/online-seller/online-seller-playbook-v1.pdf \
  --file=./online-seller-playbook-v1.pdf
# repeat per key above, then verify:
npx wrangler r2 object list playbook-files --prefix online-seller/
```

PDFs only; keep each under ~25 MB (Workers streams the file, but large
downloads are slow on mobile data). No secrets inside the files — buyers
receive them directly.

## Verify delivery

1. Re-send the confirmation for a paid test order (no new payment needed):
   ```bash
   curl -X POST https://pay.algermakiputin.com/v1/admin/resend \
     -H "Authorization: Bearer $ADMIN_TOKEN" \
     -H 'Content-Type: application/json' \
     -d '{"orderId":"ord_..."}'
   ```
2. Open each emailed link: expect HTTP 200 + the correct PDF (check the
   label matches the content, not just that *a* PDF downloads).
3. Tamper one `sig` param: expect 403. Drop the `token`: expect 404.

The recovery page (`/playbooks/checkout/recover/`) mints fresh links for
the same files — spot-check it too; it serves paid orders only.

## Updating files later

Every purchase promises lifetime PDF updates:

- **Same content, fixes/typos:** overwrite the same R2 key with
  `r2 object put`. Old emailed links keep working until they expire
  (72 h TTL, 10 uses per file per order).
- **New edition / renamed file:** upload the new key, update `catalog.js`
  `files` (+ the MDX `assets`/`inclusions` text if labels change), run
  `npm run check:prices` and `npm test` from `server/`, redeploy.
- **Notify past buyers:** there is no auto-notify; email them manually
  (order emails live in D1 — see `docs/checkout-backend.md` reconciliation).

## Don't

- Never copy paid PDFs into `public/` (they'd be free to the world).
- Never rename an R2 key without updating `catalog.js` — the Worker looks
  up the exact key and 404s on mismatch.
- Never test with the live bucket: prove the flow on test orders first;
  R2 has no per-mode split, so upload final files only when ready to sell.
