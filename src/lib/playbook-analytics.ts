/**
 * Playbook analytics events (GA4 via the gtag snippet in src/app/layout.tsx).
 *
 * Event playbook (all params are non-PII: product ids, currency, amounts,
 * source tags, and UTM values only — never email, name, or order contents):
 * - playbook_viewed   product page seen            { product_id }
 * - preview_opened    gallery modal opened         { product_id, preview_index, preview_total }
 * - sample_requested  lead-gen signup succeeded   { product_id, source }
 * - cta_clicked       purchase CTA tapped          { product_id, cta, value?, currency? }
 * - begin_checkout    checkout session started     { product_id, value, currency }
 * - purchase          verified payment only        { transaction_id, product_id, value, currency }
 * - downloaded        file download started        { product_id, file, label? }
 *
 * UTM support: utm_* query params are captured once per page view and
 * attached to every playbook event. Purchase is deduped per transaction id
 * and must only fire after the external backend confirms payment (the
 * commerce agent calls trackPurchase from the success page) — never on
 * client navigation alone.
 */

export type PlaybookEventName =
  | "playbook_viewed"
  | "preview_opened"
  | "sample_requested"
  | "cta_clicked"
  | "begin_checkout"
  | "purchase"
  | "downloaded";

export type PlaybookEventParams = Record<string, string | number | boolean>;

type Gtag = (...args: unknown[]) => void;

function getGtag(): Gtag | null {
  if (typeof window === "undefined") return null;
  const gtag = (window as unknown as { gtag?: unknown }).gtag;
  return typeof gtag === "function" ? (gtag as Gtag) : null;
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

let cachedUtm: Record<string, string> | null = null;

/** Capture utm_* params once per page view (bounded length, no PII). */
function getUtm(): Record<string, string> {
  if (cachedUtm) return cachedUtm;
  cachedUtm = {};
  if (typeof window === "undefined") return cachedUtm;
  try {
    const query = new URLSearchParams(window.location.search);
    for (const key of UTM_KEYS) {
      const value = query.get(key);
      if (value) cachedUtm[key] = value.slice(0, 128);
    }
  } catch {
    // URL parsing never blocks analytics.
  }
  return cachedUtm;
}

function emit(name: PlaybookEventName, params: PlaybookEventParams = {}): void {
  getGtag()?.("event", name, { ...getUtm(), ...params });
}

export function trackPlaybookViewed(productId: string): void {
  emit("playbook_viewed", { product_id: productId });
}

export function trackPreviewOpened(productId: string, index: number, total: number): void {
  emit("preview_opened", { product_id: productId, preview_index: index, preview_total: total });
}

export function trackSampleRequested(productId: string, source: string): void {
  emit("sample_requested", { product_id: productId, source });
}

export function trackCtaClicked(
  productId: string,
  cta: string,
  value?: number,
  currency?: string
): void {
  emit("cta_clicked", {
    product_id: productId,
    cta,
    ...(typeof value === "number" ? { value } : {}),
    ...(currency ? { currency } : {}),
  });
}

export function trackBeginCheckout(productId: string, value: number, currency: string): void {
  emit("begin_checkout", { product_id: productId, value, currency });
}

/** Transaction ids already reported this page lifetime (purchase dedupe). */
const firedPurchases = new Set<string>();

/**
 * Fire a GA4 purchase event. Call ONLY after the external backend confirms
 * the payment (success-page verification), never on navigation. Returns false
 * when the transaction was already reported (dedupe).
 */
export function trackPurchase(
  transactionId: string,
  productId: string,
  value: number,
  currency: string
): boolean {
  if (transactionId === "" || firedPurchases.has(transactionId)) return false;
  firedPurchases.add(transactionId);
  emit("purchase", { transaction_id: transactionId, product_id: productId, value, currency });
  return true;
}

export function trackDownloaded(
  productId: string,
  file: "sample" | "resource" | "full",
  label?: string
): void {
  emit("downloaded", {
    product_id: productId,
    file,
    ...(label ? { label: label.slice(0, 128) } : {}),
  });
}
