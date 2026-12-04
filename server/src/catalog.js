/**
 * Server-side product catalog — the ONLY source of truth for prices.
 *
 * The browser never sends a price; POST /v1/checkout/sessions only sends
 * { productId, email } and the amount is looked up here. Keep this in sync
 * with content/playbooks/*.mdx frontmatter (run `npm run check:prices`
 * from server/ to verify; amounts are in centavos).
 *
 * `files` are keys into the private R2 bucket bound as FILES. They are
 * NEVER public URLs and must never be copied into the static site's
 * public/ directory.
 */

const CATALOG = {
  'playbook-online-seller': {
    id: 'playbook-online-seller',
    slug: 'online-seller',
    title: 'The Online Seller Playbook',
    currency: 'PHP',
    // Mirrors pricing.regular in content/playbooks/online-seller.mdx.
    regular: 49900,
    // Mirrors pricing.launch; honored only while promoActive is true here
    // AND (no promoEndsAt or now < promoEndsAt).
    launch: 29900,
    promoActive: false,
    promoEndsAt: null,
    files: [
      { key: 'online-seller/online-seller-playbook-v1.pdf', label: 'The Online Seller Playbook (PDF)', format: 'PDF' },
      { key: 'online-seller/online-seller-costing-sheet.pdf', label: 'Product costing worksheet', format: 'PDF' },
      { key: 'online-seller/online-seller-listing-templates.pdf', label: 'Listing copy templates', format: 'PDF' },
      { key: 'online-seller/online-seller-order-tracker.pdf', label: 'Weekly order & inventory tracker', format: 'PDF' },
      { key: 'online-seller/online-seller-launch-checklist.pdf', label: '30-day launch checklist', format: 'PDF' },
    ],
  },
};

function getProduct(productId) {
  return CATALOG[productId] || null;
}

/** Resolve the chargeable amount in centavos (promo-aware). */
function getPrice(product, now = new Date()) {
  if (
    product.promoActive &&
    typeof product.launch === 'number' &&
    product.launch > 0 &&
    (!product.promoEndsAt || now < new Date(product.promoEndsAt))
  ) {
    return product.launch;
  }
  return product.regular;
}

function listProducts() {
  return Object.values(CATALOG).map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    currency: p.currency,
    price: getPrice(p),
  }));
}

export { CATALOG, getProduct, getPrice, listProducts };
